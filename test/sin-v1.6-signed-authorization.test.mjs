import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {canonicalize} from '../src/sin/evidence-integrity.mjs';
import {verifySignedApproval,verifyDistinctApprovalSet,recoverKeyWithSignedApprovals,emergencyRevokeWithSignedApproval} from '../src/sin/signed-authorization.mjs';

const at='2026-11-04T10:00:00.000Z';
const pair=generateKeyPairSync('ed25519');
const publicKeyPem=pair.publicKey.export({type:'spki',format:'pem'});
const fingerprint=createHash('sha256').update(pair.publicKey.export({type:'spki',format:'der'})).digest('hex');
const principals=['reviewer-a','reviewer-b','reviewer-c','operator'].map(subjectId=>({subjectId,status:'ACTIVE',tenantId:'tenant-1',audiences:['sin-approval'],roles:['RECOVERY_APPROVER','INCIDENT_COMMANDER','BACKUP_CUSTODIAN'],scopes:['SIN:KEY_RECOVERY','SIN:KEY_REVOCATION','SIN:BACKUP_MANIFEST']}));
function fixture(overrides={}) {
 const used=new Set();
 const keyDirectory={getKey:async keyId=>({keyId,subjectId:keyId.replace('key-',''),tenantId:'tenant-1',status:'ACTIVE',backupCustodianIds:['reviewer-c'],algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint})};
 const identityProvider={getPrincipal:async id=>principals.find(p=>p.subjectId===id)};
 const nonceStore={consume:async({nonce})=>{if(used.has(nonce))return{accepted:false};used.add(nonce);return{accepted:true};}};
 const acceptanceCoordinator={acceptApproval:async record=>{if(!record||!record.authenticatedIssuerId||!record.tenantId||!record.subjectId||!record.audience||!/^[a-f0-9]{64}$/.test(record.attestationDigest)||used.has(record.nonce))return{valid:false,accepted:false};used.add(record.nonce);return{valid:true,accepted:true,retentionVerified:true,ledgerCommitted:true,acceptanceId:'accept-'+record.nonce,objectVersionId:'worm-'+record.nonce};}};
 return {...{keyDirectory,identityProvider,nonceStore,acceptanceCoordinator,trustedClock:{now:async()=>at},approvalAudience:'sin-approval',authenticatedPrincipal:{subjectId:'operator',tenantId:'tenant-1'}},...overrides};
}
function signedManifest(backupBytes='backup-data',issuerId='reviewer-c') {
 const signingKeyId='key-'+issuerId;
 const payload={contract:'SIN-RECOVERY-MANIFEST-v1',manifestId:'manifest-42',keyId:'key-42',backupId:'backup-1',artifactSha256:createHash('sha256').update(backupBytes).digest('hex'),issuerId,signingKeyId,issuedAt:'2026-11-04T09:00:00.000Z',expiresAt:'2026-11-04T11:00:00.000Z'};
 const keyId=signingKeyId,algorithm='Ed25519';
 const value=sign(null,Buffer.from(canonicalize({keyId,algorithm,payload})),pair.privateKey).toString('base64');
 return {payload,signature:{keyId,algorithm,value}};
}
function attestation(approverId,nonce,claims={}) {
 const payload={approverId,tenantId:'tenant-1',subjectId:approverId,audience:'sin-approval',writerEpoch:1,action:'RECOVER_KEY',resourceId:'key-42',role:'RECOVERY_APPROVER',scope:'SIN:KEY_RECOVERY',manifestId:'manifest-42',backupId:'backup-1',artifactSha256:createHash('sha256').update('backup-data').digest('hex'),nonce,issuedAt:'2026-11-04T09:59:00.000Z',expiresAt:'2026-11-04T10:05:00.000Z',...claims};
 const keyId='key-'+approverId,algorithm='Ed25519';
 const value=sign(null,Buffer.from(canonicalize({keyId,algorithm,payload})),pair.privateKey).toString('base64');
 return {payload,signature:{keyId,algorithm,value}};
}
test('accepts valid signed attestation from independently active identity and key sources',async()=>{
 const result=await verifySignedApproval({attestation:attestation('reviewer-a','nonce-1'),expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()});
 assert.equal(result.valid,true);assert.equal(result.approverId,'reviewer-a');
});
test('rejects signature tampering and altered action/resource/scope claims',async()=>{
 const good=attestation('reviewer-a','nonce-2');
 const tampered={...good,payload:{...good.payload,resourceId:'key-other'}};
 const args={expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 assert.equal((await verifySignedApproval({...args,attestation:tampered})).valid,false);
 assert.equal((await verifySignedApproval({...args,attestation:attestation('reviewer-a','nonce-3',{scope:'SIN:KEY_REVOCATION'})})).reason,'APPROVAL_CLAIM_MISMATCH');
});
test('rejects expired, future-issued and overlong attestations',async()=>{
 const args={expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 assert.equal((await verifySignedApproval({...args,attestation:attestation('reviewer-a','n4',{expiresAt:'2026-11-04T09:59:59.000Z'})})).reason,'APPROVAL_OUTSIDE_ALLOWED_TIME_WINDOW');
 assert.equal((await verifySignedApproval({...args,attestation:attestation('reviewer-a','n5',{issuedAt:'2026-11-04T10:01:00.000Z'})})).reason,'APPROVAL_OUTSIDE_ALLOWED_TIME_WINDOW');
 assert.equal((await verifySignedApproval({...args,attestation:attestation('reviewer-a','n6',{expiresAt:'2026-11-04T10:20:00.000Z'})})).reason,'APPROVAL_OUTSIDE_ALLOWED_TIME_WINDOW');
});
test('rejects nonce replay and fails closed if replay store is unavailable',async()=>{
 const args={expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 const a=attestation('reviewer-a','replay');
 assert.equal((await verifySignedApproval({...args,attestation:a})).valid,true);
 assert.equal((await verifySignedApproval({...args,attestation:a})).reason,'APPROVAL_ACCEPTANCE_LEDGER_NOT_FINAL');
 assert.equal((await verifySignedApproval({...args,acceptanceCoordinator:undefined,attestation:attestation('reviewer-a','n7')})).valid,false);
});
test('rejects identity disablement, key mismatch and fingerprint drift',async()=>{
 const args={expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 assert.equal((await verifySignedApproval({...args,identityProvider:{getPrincipal:async()=>({subjectId:'reviewer-a',status:'DISABLED',roles:['RECOVERY_APPROVER'],scopes:['SIN:KEY_RECOVERY']})},attestation:attestation('reviewer-a','n8')})).reason,'APPROVER_IDENTITY_OR_SCOPE_INVALID');
 assert.equal((await verifySignedApproval({...args,keyDirectory:{getKey:async id=>({keyId:id,subjectId:'reviewer-b',status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint})},attestation:attestation('reviewer-a','n9')})).reason,'APPROVER_KEY_SUBJECT_MISMATCH');
 assert.equal((await verifySignedApproval({...args,keyDirectory:{getKey:async id=>({keyId:id,subjectId:'reviewer-a',status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint:'0'.repeat(64)})},attestation:attestation('reviewer-a','n10')})).reason,'APPROVAL_KEY_FINGERPRINT_INVALID');
});
test('requires distinct non-requester approvals for two-person recovery',async()=>{
 const args={attestations:[attestation('reviewer-a','n11'),attestation('reviewer-b','n12')],minimum:2,requesterId:'operator',expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 assert.equal((await verifyDistinctApprovalSet(args)).valid,true);
 assert.equal((await verifyDistinctApprovalSet({...args,requesterId:'reviewer-a',attestations:[attestation('reviewer-a','n13'),attestation('reviewer-b','n14')]})).reason,'REQUESTER_CANNOT_APPROVE');
 assert.equal((await verifyDistinctApprovalSet({...args,attestations:[attestation('reviewer-a','n15'),attestation('reviewer-a','n16')]})).reason,'DUPLICATE_APPROVER');
 assert.equal((await verifyDistinctApprovalSet({...args,trustedClock:undefined})).reason,'TRUSTED_CLOCK_UNAVAILABLE');
});

function recoveryArgs(overrides={}) {
 const base=fixture();
 const keyDirectory={getKey:async id=>id==='key-42'?{keyId:id,tenantId:'tenant-1',status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z',backupCustodianIds:['reviewer-c']}:base.keyDirectory.getKey(id),setKeyStatus:async()=>({accepted:true})};
 return {attestations:[attestation('reviewer-a','helper-a'),attestation('reviewer-b','helper-b')],requesterId:'operator',keyId:'key-42',at,trust:base,recoveryManifestEnvelope:signedManifest(),backupBytes:'backup-data',recoveryManifestTrust:{keyDirectory:base.keyDirectory,identityProvider:base.identityProvider},recoveryProvider:{restoreKeyReference:async({expectedArtifactSha256})=>({keyId:'key-42',status:'STAGED',referenceId:'opaque-ref',objectVersionId:'backup-version-9',artifactSha256:expectedArtifactSha256,immutable:true,privateMaterialReturned:false})},keyDirectory,...overrides};
}
test('recovery state machine is gated by two cryptographically verified approvals',async()=>{
 const base=fixture();let transitionMetadata;
 const keyDirectory={getKey:async id=>id==='key-42'?{keyId:id,tenantId:'tenant-1',status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z',backupCustodianIds:['reviewer-c']}:base.keyDirectory.getKey(id),setKeyStatus:async(_id,_status,metadata)=>{transitionMetadata=metadata;return{accepted:true};}};
 const args={attestations:[attestation('reviewer-a','wrap-r1'),attestation('reviewer-b','wrap-r2')],requesterId:'operator',keyId:'key-42',at,trust:{keyDirectory,identityProvider:base.identityProvider,nonceStore:base.nonceStore,acceptanceCoordinator:base.acceptanceCoordinator,trustedClock:base.trustedClock,approvalAudience:base.approvalAudience,authenticatedPrincipal:base.authenticatedPrincipal},recoveryManifestEnvelope:signedManifest(),backupBytes:'backup-data',recoveryManifestTrust:{keyDirectory:base.keyDirectory,identityProvider:base.identityProvider},recoveryProvider:{restoreKeyReference:async({expectedArtifactSha256})=>({keyId:'key-42',status:'STAGED',referenceId:'opaque-ref',objectVersionId:'backup-version-9',artifactSha256:expectedArtifactSha256,immutable:true,privateMaterialReturned:false})},keyDirectory};
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.status,'PENDING_REVALIDATION',JSON.stringify(result));assert.equal(result.productionUse,false);assert.equal(transitionMetadata.actorId,'operator');assert.equal(transitionMetadata.manifestId,'manifest-42');assert.equal(transitionMetadata.artifactSha256,createHash('sha256').update('backup-data').digest('hex'));
 const denied=await recoverKeyWithSignedApprovals({...args,attestations:[attestation('reviewer-a','wrap-r3')]});
 assert.equal(denied.stage,'AUTHORIZATION');
 const noClock=await emergencyRevokeWithSignedApproval({attestation:attestation('reviewer-a','wrap-e3',{action:'EMERGENCY_REVOKE',role:'INCIDENT_COMMANDER',scope:'SIN:KEY_REVOCATION'}),actorId:'operator',keyId:'key-42',incidentId:'incident-7',at:'2026-11-04T08:00:00.000Z',trust:{...base,trustedClock:undefined},keyDirectory:{setKeyStatus:async()=>({accepted:true})},auditSink:{append:async()=>({accepted:true,recordId:'audit-receipt'})}});
 assert.equal(noClock.reason,'TRUSTED_CLOCK_UNAVAILABLE');
});


test('recovery requires a server-authenticated requester',async()=>{
 const args=recoveryArgs({trust:{...fixture(),authenticatedPrincipal:undefined}});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'AUTHENTICATED_ACTOR_REQUIRED');
});
test('recovery rejects a caller-supplied requester that differs from authenticated identity',async()=>{
 const args=recoveryArgs({requesterId:'reviewer-a'});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'ACTOR_CONTEXT_MISMATCH');
});
test('recovery revalidates the authenticated requester as active',async()=>{
 const base=fixture({identityProvider:{getPrincipal:async id=>id==='operator'?{subjectId:id,status:'DISABLED',roles:[],scopes:[]}:principals.find(p=>p.subjectId===id)}});
 const args=recoveryArgs({trust:base});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'AUTHENTICATED_ACTOR_NOT_ACTIVE');
});
test('recovery rejects a manifest issuer who is also the requester',async()=>{
 const args=recoveryArgs({recoveryManifestEnvelope:signedManifest('backup-data','operator')});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'MANIFEST_ISSUER_MUST_BE_INDEPENDENT_OF_REQUESTER');
});
test('recovery rejects a manifest issuer who also appears among approvers',async()=>{
 const args=recoveryArgs({attestations:[attestation('reviewer-c','issuer-approval'),attestation('reviewer-b','issuer-peer')]});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'MANIFEST_ISSUER_CANNOT_APPROVE');
});
test('recovery approvals must bind the exact manifest, backup and digest',async()=>{
 const args=recoveryArgs({attestations:[attestation('reviewer-a','wrong-backup',{artifactSha256:'0'.repeat(64)}),attestation('reviewer-b','right-backup')]});
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'APPROVAL_CLAIM_MISMATCH');
 assert.equal(result.stage,'AUTHORIZATION');
});
test('recovery rejects a custodian not authorized for the target key',async()=>{
 const base=fixture({keyDirectory:{getKey:async id=>id==='key-42'?{keyId:id,tenantId:'tenant-1',status:'ACTIVE',backupCustodianIds:[]}: {keyId:id,subjectId:id.replace('key-',''),status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint}}});
 const args=recoveryArgs({trust:base});
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'MANIFEST_ISSUER_NOT_AUTHORIZED_FOR_TARGET_KEY');
});

test('recovery fails closed without a trusted clock and ignores caller-backdated time',async()=>{
 const base=fixture();
 const args={attestations:[attestation('reviewer-a','clock-r1'),attestation('reviewer-b','clock-r2')],requesterId:'operator',keyId:'key-42',at:'2026-11-04T08:00:00.000Z',trust:{...base,trustedClock:undefined},recoveryManifestEnvelope:signedManifest(),backupBytes:'backup-data',recoveryManifestTrust:{keyDirectory:base.keyDirectory,identityProvider:base.identityProvider},recoveryProvider:{restoreKeyReference:async()=>({})},keyDirectory:{getKey:async()=>({status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z'}),setKeyStatus:async()=>({accepted:true})}};
 assert.equal((await recoverKeyWithSignedApprovals(args)).reason,'TRUSTED_CLOCK_UNAVAILABLE');
});
test('recovery rejects a restore provider that does not bind an immutable object version to the verified digest',async()=>{
 const base=fixture();
 const keyDirectory={getKey:async id=>id==='key-42'?{keyId:id,status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z',backupCustodianIds:['reviewer-c']}:base.keyDirectory.getKey(id),setKeyStatus:async()=>({accepted:true})};
 const args={attestations:[attestation('reviewer-a','bind-r1'),attestation('reviewer-b','bind-r2')],requesterId:'operator',keyId:'key-42',at,trust:base,recoveryManifestEnvelope:signedManifest(),backupBytes:'backup-data',recoveryManifestTrust:{keyDirectory:base.keyDirectory,identityProvider:base.identityProvider},recoveryProvider:{restoreKeyReference:async()=>({keyId:'key-42',status:'STAGED',referenceId:'opaque-ref',objectVersionId:'version-1',artifactSha256:'0'.repeat(64),immutable:false,privateMaterialReturned:false})},keyDirectory};
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'RECOVERY_PROVIDER_RETURNED_UNBOUND_OR_MUTABLE_BACKUP');
});

test('emergency revocation requires server-authenticated actor context',async()=>{
 const base=fixture();let changed=false;
 const result=await emergencyRevokeWithSignedApproval({attestation:attestation('reviewer-a','auth-actor-1',{action:'EMERGENCY_REVOKE',role:'INCIDENT_COMMANDER',scope:'SIN:KEY_REVOCATION'}),actorId:'operator',keyId:'key-42',incidentId:'incident-auth',at,trust:{...base,authenticatedPrincipal:undefined},keyDirectory:{setKeyStatus:async()=>{changed=true;return{accepted:true};}},auditSink:{append:async()=>({accepted:true,recordId:'audit'})}});
 assert.equal(result.reason,'AUTHENTICATED_ACTOR_REQUIRED');
 assert.equal(changed,false);
});
test('emergency revocation rejects a caller actor ID that differs from authenticated context',async()=>{
 const base=fixture();let changed=false;
 const result=await emergencyRevokeWithSignedApproval({attestation:attestation('reviewer-a','auth-actor-2',{action:'EMERGENCY_REVOKE',role:'INCIDENT_COMMANDER',scope:'SIN:KEY_REVOCATION'}),actorId:'reviewer-b',keyId:'key-42',incidentId:'incident-auth',at,trust:base,keyDirectory:{setKeyStatus:async()=>{changed=true;return{accepted:true};}},auditSink:{append:async()=>({accepted:true,recordId:'audit'})}});
 assert.equal(result.reason,'ACTOR_CONTEXT_MISMATCH');
 assert.equal(changed,false);
});
test('emergency revocation records the authenticated actor in its audit event',async()=>{
 const base=fixture();let recorded;
 const result=await emergencyRevokeWithSignedApproval({attestation:attestation('reviewer-a','auth-actor-3',{action:'EMERGENCY_REVOKE',role:'INCIDENT_COMMANDER',scope:'SIN:KEY_REVOCATION'}),actorId:'operator',keyId:'key-42',incidentId:'incident-auth',at,trust:base,keyDirectory:{setKeyStatus:async(_id,_status,metadata)=>{assert.equal(metadata.actorId,'operator');return{accepted:true};}},auditSink:{append:async(record)=>{recorded=record;return{accepted:true,recordId:'audit'}}}});
 assert.equal(result.status,'REVOKED');
 assert.equal(recorded.actorId,'operator');
});
test('emergency revocation requires signed incident commander attestation and audit receipt',async()=>{
 const base=fixture();
 const att=attestation('reviewer-a','wrap-e1',{action:'EMERGENCY_REVOKE',role:'INCIDENT_COMMANDER',scope:'SIN:KEY_REVOCATION'});
 const result=await emergencyRevokeWithSignedApproval({attestation:att,actorId:'operator',keyId:'key-42',incidentId:'incident-7',at,trust:base,keyDirectory:{setKeyStatus:async()=>({accepted:true})},auditSink:{append:async()=>({accepted:true,recordId:'audit-receipt'})}});
 assert.equal(result.status,'REVOKED');
 const denied=await emergencyRevokeWithSignedApproval({attestation:attestation('reviewer-a','wrap-e2'),actorId:'operator',keyId:'key-42',incidentId:'incident-7',at,trust:fixture(),keyDirectory:{setKeyStatus:async()=>({accepted:true})},auditSink:{append:async()=>({accepted:true,recordId:'audit-receipt'})}});
 assert.equal(denied.stage,'AUTHORIZATION');
});

test('rejects incomplete approval sets before consuming one-use nonces',async()=>{
 const consumed=[];
 const trust=fixture({acceptanceCoordinator:{acceptApproval:async record=>{consumed.push(record.nonce);return{valid:true,accepted:true,retentionVerified:true,ledgerCommitted:true,acceptanceId:'a-'+record.nonce,objectVersionId:'v-'+record.nonce};}}});
 const result=await verifyDistinctApprovalSet({attestations:[attestation('reviewer-a','incomplete-set')],minimum:2,requesterId:'operator',expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...trust});
 assert.equal(result.reason,'INSUFFICIENT_DISTINCT_APPROVALS');
 const duplicate=await verifyDistinctApprovalSet({attestations:[attestation('reviewer-a','dup-set-1'),attestation('reviewer-a','dup-set-2')],minimum:2,requesterId:'operator',expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...trust});
 assert.equal(duplicate.reason,'DUPLICATE_APPROVER');
 const requester=await verifyDistinctApprovalSet({attestations:[attestation('operator','requester-1'),attestation('reviewer-b','requester-2')],minimum:2,requesterId:'operator',expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...trust});
 assert.equal(requester.reason,'REQUESTER_CANNOT_APPROVE');
 assert.deepEqual(consumed,[]);
});

test('recovery rejects a missing immutable restore reference before status transition',async()=>{
 const base=fixture();let changed=false;
 const keyDirectory={getKey:async id=>id==='key-42'?{keyId:id,status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z',backupCustodianIds:['reviewer-c']}:base.keyDirectory.getKey(id),setKeyStatus:async()=>{changed=true;return{accepted:true};}};
 const args={attestations:[attestation('reviewer-a','missing-ref-a'),attestation('reviewer-b','missing-ref-b')],requesterId:'operator',keyId:'key-42',at,trust:base,recoveryManifestEnvelope:signedManifest(),backupBytes:'backup-data',recoveryManifestTrust:{keyDirectory:base.keyDirectory,identityProvider:base.identityProvider},recoveryProvider:{restoreKeyReference:async({expectedArtifactSha256})=>({keyId:'key-42',status:'STAGED',objectVersionId:'version-no-ref',artifactSha256:expectedArtifactSha256,immutable:true,privateMaterialReturned:false})},keyDirectory};
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'RECOVERY_PROVIDER_RETURNED_UNBOUND_OR_MUTABLE_BACKUP');
 assert.equal(changed,false);
});


test('canonicalization rejects symbol keys and accessor properties in arrays',()=>{
 const withSymbol=[1];
 withSymbol[Symbol('metadata')]='ignored';
 assert.throws(()=>canonicalize(withSymbol),/Symbol keys/);
 let accessorReads=0;
 const withAccessor=[];
 Object.defineProperty(withAccessor,'0',{enumerable:true,configurable:true,get(){accessorReads+=1;return 7;}});
 assert.throws(()=>canonicalize(withAccessor),/Accessor properties/);
 assert.equal(accessorReads,0);
});

test('verified approval snapshots cannot be mutated after verification',async()=>{
 const args={attestations:[attestation('reviewer-a','freeze-a'),attestation('reviewer-b','freeze-b')],minimum:2,requesterId:'operator',expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...fixture()};
 const result=await verifyDistinctApprovalSet(args);
 assert.equal(result.valid,true);
 assert.equal(Object.isFrozen(result.approvals),true);
 assert.equal(result.approvals.every(Object.isFrozen),true);
 assert.throws(()=>result.approvals.push({approverId:'forged'}),TypeError);
});


test('signed approval does not forward a caller-supplied writerEpoch claim to the acceptance coordinator', async () => {
 const base=fixture();
 let observed;
 const acceptanceCoordinator={acceptApproval:async record=>{observed=record;return base.acceptanceCoordinator.acceptApproval(record);}};
 const args={expectedAction:'RECOVER_KEY',expectedResourceId:'key-42',requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',at,...base,acceptanceCoordinator};
 const att=attestation('reviewer-a','server-epoch-test',{writerEpoch:999});
 assert.equal((await verifySignedApproval({...args,attestation:att})).valid,true);
 assert.equal(Object.hasOwn(observed,'writerEpoch'),false);
 assert.equal(observed.attestationDigest,createHash('sha256').update(canonicalize(att)).digest('hex'));
});


test('recovery rejects an authenticated requester from a different tenant than the target key', async () => {
 const base=fixture({identityProvider:{getPrincipal:async id=>id==='operator'
   ?{subjectId:'operator',status:'ACTIVE',tenantId:'tenant-2'}
   :principals.find(p=>p.subjectId===id)}});
 const result=await recoverKeyWithSignedApprovals(recoveryArgs({trust:base}));
 assert.equal(result.reason,'RECOVERY_TENANT_OR_AUDIENCE_CONTEXT_REQUIRED');
 assert.equal(result.stage,'TRUST_BOUNDARY');
});

test('recovery pins audience even when approver identity is allowed multiple audiences', async () => {
 const base=fixture({identityProvider:{getPrincipal:async id=>{
   const principal=principals.find(p=>p.subjectId===id);
   return principal?{...principal,audiences:['sin-approval','another-service']}:undefined;
 }}});
 const args=recoveryArgs({trust:base,attestations:[
   attestation('reviewer-a','multi-aud-a',{audience:'another-service'}),
   attestation('reviewer-b','multi-aud-b')
 ]});
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'APPROVAL_CLAIM_MISMATCH');
 assert.equal(result.stage,'AUTHORIZATION');
});

test('recovery rejects approval from a different tenant than the authoritative target key', async () => {
 const base=fixture();
 const args=recoveryArgs({attestations:[attestation('reviewer-a','tenant-mismatch-a',{tenantId:'tenant-2'}),attestation('reviewer-b','tenant-mismatch-b')]});
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'APPROVAL_CLAIM_MISMATCH');
 assert.equal(result.stage,'AUTHORIZATION');
});

test('recovery rejects an approval audience not configured for this relying-party flow', async () => {
 const args=recoveryArgs({attestations:[attestation('reviewer-a','audience-mismatch-a',{audience:'another-service'}),attestation('reviewer-b','audience-mismatch-b')]});
 const result=await recoverKeyWithSignedApprovals(args);
 assert.equal(result.reason,'APPROVAL_CLAIM_MISMATCH');
 assert.equal(result.stage,'AUTHORIZATION');
});

test('recovery fails closed when target tenant or trusted audience configuration is absent', async () => {
 const noTenant=fixture({keyDirectory:{getKey:async id=>({keyId:id,backupCustodianIds:['reviewer-c']})}});
 const tenantResult=await recoverKeyWithSignedApprovals(recoveryArgs({trust:noTenant}));
 assert.equal(tenantResult.reason,'RECOVERY_TENANT_OR_AUDIENCE_CONTEXT_REQUIRED');
 const noAudience=fixture({approvalAudience:undefined});
 const audienceResult=await recoverKeyWithSignedApprovals(recoveryArgs({trust:noAudience}));
 assert.equal(audienceResult.reason,'RECOVERY_TENANT_OR_AUDIENCE_CONTEXT_REQUIRED');
});
