import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,verify,createPublicKey,createHash} from 'node:crypto';
import {canonicalize} from '../src/sin/evidence-integrity.mjs';
import {resolveIndependentTrust,signWithExternalKms} from '../src/sin/trust-source-adapter.mjs';
import {publishSignedCheckpoint,verifySignedCheckpoint} from '../src/sin/signed-checkpoints.mjs';
import {recoverKey,emergencyRevokeKey} from '../src/sin/key-recovery.mjs';
import {validateEvidenceRecord,buildEvidenceDashboard} from '../src/sin/evidence-contract.mjs';
const at='2026-11-03T12:00:00.000Z';
const pair=generateKeyPairSync('ed25519');
const publicKeyPem=pair.publicKey.export({type:'spki',format:'pem'});
const fingerprint=createHash('sha256').update(pair.publicKey.export({type:'spki',format:'der'})).digest('hex');

test('Ed25519 signatures interoperate across PEM/DER and canonical property order',()=>{
 const a={alpha:1,beta:{x:true,y:'z'}},b={beta:{y:'z',x:true},alpha:1};
 assert.equal(canonicalize(a),canonicalize(b));
 const sig=sign(null,Buffer.from(canonicalize(a)),pair.privateKey);
 assert.equal(verify(null,Buffer.from(canonicalize(b)),createPublicKey({key:pair.publicKey.export({type:'spki',format:'der'}),type:'spki',format:'der'}),sig),true);
 assert.equal(verify(null,Buffer.from(canonicalize({...b,alpha:2})),pair.publicKey,sig),false);
});
test('cross-environment vectors reject changed payloads and malformed public keys',()=>{
 const msg=Buffer.from('portable-vector'),sig=sign(null,msg,pair.privateKey);
 assert.equal(verify(null,msg,pair.publicKey,sig),true);
 assert.equal(verify(null,Buffer.from('changed'),pair.publicKey,sig),false);
 assert.throws(()=>createPublicKey('not-a-key'));
});
test('independent trust resolution requires directory, identity and KMS agreement',async()=>{
 const adapters={
  keyDirectory:{getKey:async()=>({keyId:'k1',subjectId:'reviewer',status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint})},
  identityProvider:{getPrincipal:async()=>({subjectId:'reviewer',status:'ACTIVE',roles:['INDEPENDENT_REVIEWER'],scopes:['SIN']})},
  kms:{getKeyMetadata:async()=>({keyId:'k1',status:'ACTIVE',algorithm:'Ed25519',publicKeyFingerprint:fingerprint}),sign:async({message})=>sign(null,message,pair.privateKey),verify:async()=>true}
 };
 assert.equal((await resolveIndependentTrust({keyId:'k1',requiredRole:'INDEPENDENT_REVIEWER',scope:'SIN',at,...adapters})).valid,true);
 assert.equal((await resolveIndependentTrust({keyId:'k1',requiredRole:'INDEPENDENT_REVIEWER',scope:'PRODUCTION',at,...adapters})).reason,'IDENTITY_SCOPE_MISSING');
 assert.equal((await resolveIndependentTrust({keyId:'k1',requiredRole:'INDEPENDENT_REVIEWER',scope:'SIN',at,keyDirectory:adapters.keyDirectory,identityProvider:adapters.identityProvider})).valid,false);
});
test('KMS adapter returns signature only, never private key material',async()=>{
 const result=await signWithExternalKms({kms:{sign:async({message})=>sign(null,message,pair.privateKey)},keyId:'kms1',message:'test'});
 assert.equal(result.valid,true);assert.equal(result.privateKey,undefined);
});
test('signed checkpoint verifies and rejects tamper and bad previous link',async()=>{
 let stored;
 const signer={keyId:'checkpoint-key',sign:async(message)=>sign(null,message,pair.privateKey)};
 const externalStore={appendCheckpoint:async(cp,opts)=>{stored=cp;return{accepted:opts.mode==='APPEND_ONLY',recordId:'external-1'};}};
 const result=await publishSignedCheckpoint({events:[{eventHash:'a'.repeat(64)}],sequence:1,signer,externalStore,createdAt:at});
 assert.equal(result.valid,true);assert.equal(verifySignedCheckpoint({checkpoint:stored,publicKeyPem}).valid,true);
 assert.equal(verifySignedCheckpoint({checkpoint:stored,publicKeyPem,expectedPreviousHash:'b'.repeat(64)}).reason,'CHECKPOINT_LINK_MISMATCH');
 assert.equal(verifySignedCheckpoint({checkpoint:{...stored,ledgerHeadHash:'b'.repeat(64)},publicKeyPem}).reason,'CHECKPOINT_HASH_MISMATCH');
});
test('checkpoint fails closed when external store does not acknowledge append',async()=>{
 const result=await publishSignedCheckpoint({events:[],sequence:1,signer:{keyId:'k',sign:async m=>sign(null,m,pair.privateKey)},externalStore:{appendCheckpoint:async()=>({accepted:false})},createdAt:at});
 assert.equal(result.reason,'EXTERNAL_STORE_DID_NOT_CONFIRM_APPEND');
});
test('recovery needs two distinct approvals and leaves key staged for revalidation',async()=>{
 const deps={keyDirectory:{getKey:async()=>({status:'SUSPENDED',validUntil:'2027-01-01T00:00:00.000Z'}),setKeyStatus:async()=>({accepted:true})},recoveryProvider:{restoreKeyReference:async()=>({keyId:'k1',status:'STAGED',referenceId:'opaque-ref',privateMaterialReturned:false})}};
 const approvals=[{approverId:'a1',role:'RECOVERY_APPROVER',verified:true},{approverId:'a2',role:'RECOVERY_APPROVER',verified:true}];
 const manifest={keyId:'k1',backupId:'b1',integrityVerified:true};
 assert.equal((await recoverKey({keyId:'k1',recoveryManifest:manifest,approvals:approvals.slice(0,1),requesterId:'operator',at,...deps})).reason,'TWO_DISTINCT_INDEPENDENT_RECOVERY_APPROVALS_REQUIRED');
 const ok=await recoverKey({keyId:'k1',recoveryManifest:manifest,approvals,requesterId:'operator',at,...deps});
 assert.equal(ok.status,'PENDING_REVALIDATION');assert.equal(ok.productionUse,false);
});
test('emergency revoke requires independent commander and audit receipt',async()=>{
 const deps={keyDirectory:{setKeyStatus:async()=>({accepted:true})},auditSink:{append:async()=>({accepted:true,recordId:'audit-1'})}};
 assert.equal((await emergencyRevokeKey({keyId:'k1',incidentId:'i1',actorId:'operator',at,approvals:[{approverId:'operator',role:'INCIDENT_COMMANDER',verified:true}],...deps})).reason,'INDEPENDENT_INCIDENT_AUTHORIZATION_REQUIRED');
 assert.equal((await emergencyRevokeKey({keyId:'k1',incidentId:'i1',actorId:'operator',at,approvals:[{approverId:'commander',role:'INCIDENT_COMMANDER',verified:true}],...deps})).status,'REVOKED');
});
test('common evidence contract supports Q, Z, QZ, QQQ and SIN; verified needs review attribution',()=>{
 const base={evidenceId:'ev1',claimId:'c1',evidenceType:'CI_TEST',version:'1.5.0-draft',artifactUri:'artifact://sha256/x',artifactSha256:'a'.repeat(64),ownerId:'owner',status:'SUBMITTED',createdAt:at};
 for(const system of ['Q','Z','QZ','QQQ','SIN'])assert.equal(validateEvidenceRecord({...base,system}).valid,true);
 assert.equal(validateEvidenceRecord({...base,system:'SIN',status:'VERIFIED'}).reason,'VERIFIED_EVIDENCE_REQUIRES_REVIEW_ATTESTATION');
 assert.equal(validateEvidenceRecord({...base,system:'BAD'}).reason,'UNKNOWN_SYSTEM');
});
test('dashboard shows version owner reviewer status and preserves invalid records',()=>{
 const base={evidenceId:'ev2',system:'QZ',claimId:'c',evidenceType:'TEST',version:'1.5.0',artifactUri:'artifact://x',artifactSha256:'b'.repeat(64),ownerId:'owner',status:'VERIFIED',createdAt:at,reviewerId:'reviewer',reviewedAt:at,reviewDecisionId:'decision'};
 const result=buildEvidenceDashboard([base,{...base,evidenceId:'bad',reviewerId:'owner'}]);
 assert.equal(result.count,2);assert.equal(result.rows[0].reviewer,'reviewer');assert.equal(result.rows[1].status,'INVALID');assert.equal(result.valid,false);
});

test('RFC 8032 Ed25519 published test vector verifies independently',()=>{
 const raw=Buffer.from('d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a','hex');
 const der=Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),raw]);
 const publicKey=createPublicKey({key:der,format:'der',type:'spki'});
 const signature=Buffer.from('e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b','hex');
 assert.equal(verify(null,Buffer.alloc(0),publicKey,signature),true);
 assert.equal(verify(null,Buffer.from('x'),publicKey,signature),false);
});
