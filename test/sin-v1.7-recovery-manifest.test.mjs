import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {canonicalize} from '../src/sin/evidence-integrity.mjs';
import {verifySignedRecoveryManifest} from '../src/sin/recovery-manifest.mjs';

const at='2026-11-04T10:00:00.000Z';
const pair=generateKeyPairSync('ed25519');
const publicKeyPem=pair.publicKey.export({type:'spki',format:'pem'});
const fingerprint=createHash('sha256').update(pair.publicKey.export({type:'spki',format:'der'})).digest('hex');
const backupBytes=Buffer.from('recovery-backup-fixture');
const payload={contract:'SIN-RECOVERY-MANIFEST-v1',manifestId:'manifest-1',keyId:'key-target',backupId:'backup-1',artifactSha256:createHash('sha256').update(backupBytes).digest('hex'),issuerId:'custodian-1',signingKeyId:'custodian-key-1',issuedAt:'2026-11-04T09:00:00.000Z',expiresAt:'2026-11-04T11:00:00.000Z'};
function envelope(claims={}) {
 const p={...payload,...claims},keyId='custodian-key-1',algorithm='Ed25519';
 return {payload:p,signature:{keyId,algorithm,value:sign(null,Buffer.from(canonicalize({keyId,algorithm,payload:p})),pair.privateKey).toString('base64')}};
}
const keyDirectory={getKey:async keyId=>({keyId,subjectId:'custodian-1',status:'ACTIVE',algorithm:'Ed25519',validFrom:'2026-01-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',publicKeyPem,fingerprint})};
const identityProvider={getPrincipal:async subjectId=>({subjectId,status:'ACTIVE',roles:['BACKUP_CUSTODIAN'],scopes:['SIN:BACKUP_MANIFEST']})};
const args={envelope:envelope(),backupBytes,keyDirectory,identityProvider,at};

test('accepts signed manifest only when independent issuer, active key and backup digest agree',async()=>{
 const result=await verifySignedRecoveryManifest(args);
 assert.equal(result.valid,true);
 assert.equal(result.manifest.keyId,'key-target');
 assert.equal(result.manifest.integrityVerified,true);
});
test('rejects altered manifest claims and backup bytes',async()=>{
 const changed=envelope(); changed.payload.backupId='attacker-backup';
 assert.equal((await verifySignedRecoveryManifest({...args,envelope:changed})).reason,'RECOVERY_MANIFEST_SIGNATURE_INVALID');
 assert.equal((await verifySignedRecoveryManifest({...args,backupBytes:Buffer.from('different-backup')})).reason,'DIGEST_MISMATCH');
});
test('rejects inactive/untrusted issuer identity and key',async()=>{
 assert.equal((await verifySignedRecoveryManifest({...args,identityProvider:{getPrincipal:async()=>({subjectId:'custodian-1',status:'DISABLED',roles:['BACKUP_CUSTODIAN'],scopes:['SIN:BACKUP_MANIFEST']})}})).reason,'RECOVERY_MANIFEST_ISSUER_NOT_AUTHORIZED');
 assert.equal((await verifySignedRecoveryManifest({...args,keyDirectory:{getKey:async()=>{const key=await keyDirectory.getKey('custodian-key-1');return{...key,status:'REVOKED'};}}})).reason,'RECOVERY_MANIFEST_SIGNING_KEY_NOT_TRUSTED');
});
test('rejects malformed non-array issuer roles and scopes',async()=>{
 assert.equal((await verifySignedRecoveryManifest({...args,identityProvider:{getPrincipal:async()=>({subjectId:'custodian-1',status:'ACTIVE',roles:'BACKUP_CUSTODIAN',scopes:['SIN:BACKUP_MANIFEST']})}})).reason,'RECOVERY_MANIFEST_ISSUER_NOT_AUTHORIZED');
 assert.equal((await verifySignedRecoveryManifest({...args,identityProvider:{getPrincipal:async()=>({subjectId:'custodian-1',status:'ACTIVE',roles:['BACKUP_CUSTODIAN'],scopes:'SIN:BACKUP_MANIFEST'})}})).reason,'RECOVERY_MANIFEST_ISSUER_NOT_AUTHORIZED');
});
test('rejects expired, future-issued and overlong manifests',async()=>{
 assert.equal((await verifySignedRecoveryManifest({...args,envelope:envelope({expiresAt:'2026-11-04T09:59:59.000Z'})})).reason,'RECOVERY_MANIFEST_OUTSIDE_VALIDITY');
 assert.equal((await verifySignedRecoveryManifest({...args,envelope:envelope({issuedAt:'2026-11-04T10:01:00.000Z'})})).reason,'RECOVERY_MANIFEST_OUTSIDE_VALIDITY');
 assert.equal((await verifySignedRecoveryManifest({...args,envelope:envelope({expiresAt:'2026-11-05T10:00:01.000Z'})})).reason,'RECOVERY_MANIFEST_OUTSIDE_VALIDITY');
});
test('rejects a signature whose key identifier differs from the signed payload',async()=>{
 const bad=envelope(); bad.signature.keyId='different-key';
 assert.equal((await verifySignedRecoveryManifest({...args,envelope:bad} )).reason,'INVALID_RECOVERY_MANIFEST');
});
test('fails closed when independent trust sources are absent',async()=>{
 assert.equal((await verifySignedRecoveryManifest({...args,keyDirectory:undefined})).reason,'RECOVERY_MANIFEST_TRUST_ADAPTERS_REQUIRED');
});
