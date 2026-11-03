import { createHash, createPublicKey, verify as verifySignature } from 'node:crypto';
import { canonicalize, verifyArtifactDigest } from './evidence-integrity.mjs';

const verifiedManifests=new WeakSet();
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const fingerprint=key=>createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');

/** Only this verifier can mint manifest provenance; callers can only inspect it. */
export function isVerifiedRecoveryManifest(value){return !!value&&verifiedManifests.has(value);}

/**
 * Verify a signed recovery manifest against independently retrieved identity/key
 * records and the actual backup bytes. No caller-supplied integrity boolean is used.
 */
export async function verifySignedRecoveryManifest({envelope,backupBytes,keyDirectory,identityProvider,at}={}) {
  if(!envelope?.payload||!envelope?.signature||typeof keyDirectory?.getKey!=='function'||typeof identityProvider?.getPrincipal!=='function'||!iso(at))
    return{valid:false,reason:'RECOVERY_MANIFEST_TRUST_ADAPTERS_REQUIRED'};
  const p=envelope.payload,s=envelope.signature;
  if(p.contract!=='SIN-RECOVERY-MANIFEST-v1'||![p.manifestId,p.keyId,p.backupId,p.artifactSha256,p.issuerId,p.signingKeyId,p.issuedAt,p.expiresAt,s.keyId,s.algorithm,s.value].every(v=>typeof v==='string'&&v.length>0)||s.algorithm!=='Ed25519'||s.keyId!==p.signingKeyId||!/^[a-f0-9]{64}$/.test(p.artifactSha256)||!iso(p.issuedAt)||!iso(p.expiresAt))
    return{valid:false,reason:'INVALID_RECOVERY_MANIFEST'};
  const now=Date.parse(at),issued=Date.parse(p.issuedAt),expires=Date.parse(p.expiresAt);
  if(issued>now||expires<=now||expires<=issued||expires-issued>24*60*60*1000)return{valid:false,reason:'RECOVERY_MANIFEST_OUTSIDE_VALIDITY'};
  try {
    const [key,principal]=await Promise.all([keyDirectory.getKey(s.keyId),identityProvider.getPrincipal(p.issuerId)]);
    if(!key||key.keyId!==s.keyId||key.status!=='ACTIVE'||key.algorithm!=='Ed25519'||key.subjectId!==p.issuerId||!iso(key.validFrom)||!iso(key.validUntil)||now<Date.parse(key.validFrom)||now>=Date.parse(key.validUntil))
      return{valid:false,reason:'RECOVERY_MANIFEST_SIGNING_KEY_NOT_TRUSTED'};
    if(!principal||principal.subjectId!==p.issuerId||principal.status!=='ACTIVE'||!Array.isArray(principal.roles)||!principal.roles.includes('BACKUP_CUSTODIAN')||!Array.isArray(principal.scopes)||!principal.scopes.includes('SIN:BACKUP_MANIFEST'))
      return{valid:false,reason:'RECOVERY_MANIFEST_ISSUER_NOT_AUTHORIZED'};
    const publicKey=createPublicKey(key.publicKeyPem);
    if(publicKey.asymmetricKeyType!=='ed25519'||fingerprint(publicKey)!==key.fingerprint)return{valid:false,reason:'RECOVERY_MANIFEST_KEY_FINGERPRINT_INVALID'};
    const sig=Buffer.from(s.value,'base64');
    if(sig.length!==64||sig.toString('base64')!==s.value||!verifySignature(null,Buffer.from(canonicalize({keyId:s.keyId,algorithm:s.algorithm,payload:p}),'utf8'),publicKey,sig))
      return{valid:false,reason:'RECOVERY_MANIFEST_SIGNATURE_INVALID'};
    const digest=verifyArtifactDigest(backupBytes,p.artifactSha256);
    if(!digest.valid)return{valid:false,reason:digest.reason};
    const manifest=Object.freeze({keyId:p.keyId,backupId:p.backupId,manifestId:p.manifestId,issuerId:p.issuerId,artifactSha256:digest.actualDigest,integrityVerified:true,verifiedAt:at,verification:'SIGNED_MANIFEST_AND_BACKUP_DIGEST_VERIFIED'});
    verifiedManifests.add(manifest);
    return{valid:true,manifest};
  } catch { return{valid:false,reason:'RECOVERY_MANIFEST_TRUST_OR_BACKUP_FAILURE'}; }
}
