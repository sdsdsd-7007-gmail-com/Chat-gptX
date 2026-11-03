import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {canonicalize} from '../src/sin/evidence-integrity.mjs';
import {verifySignedApproval,verifyDistinctApprovalSet} from '../src/sin/signed-authorization.mjs';

const at='2026-11-04T10:00:00.000Z';
const pair=generateKeyPairSync('ed25519');
const publicKeyPem=pair.publicKey.export({type:'spki',format:'pem'});
const fingerprint=createHash('sha256').update(pair.publicKey.export({type:'spki',format:'der'})).digest('hex');
const principals=['reviewer-a','reviewer-b','operator'].map(subjectId=>({subjectId,status:'ACTIVE',roles:['RECOVERY_APPROVER','INCIDENT_COMMANDER'],scopes:['SIN:KEY_RECOVERY','SIN:KEY_REVOCATION']}));
function fixture(overrides={}) {
 const used=new Set();
 const keyDirectory={getKey:async keyId=>({keyId,subjectId:keyId.replace('key-',''),status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint})};
 const identityProvider={getPrincipal:async id=>principals.find(p=>p.subjectId===id)};
 const nonceStore={consume:async({nonce})=>{if(used.has(nonce))return{accepted:false};used.add(nonce);return{accepted:true};}};
 return {...{keyDirectory,identityProvider,nonceStore},...overrides};
}
function attestation(approverId,nonce,claims={}) {
 const payload={approverId,action:'RECOVER_KEY',resourceId:'key-42',role:'RECOVERY_APPROVER',scope:'SIN:KEY_RECOVERY',nonce,issuedAt:'2026-11-04T09:59:00.000Z',expiresAt:'2026-11-04T10:05:00.000Z',...claims};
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
 assert.equal((await verifySignedApproval({...args,attestation:a})).reason,'APPROVAL_NONCE_REPLAY_OR_STORE_FAILURE');
 assert.equal((await verifySignedApproval({...args,nonceStore:undefined,attestation:attestation('reviewer-a','n7')})).valid,false);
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
});
