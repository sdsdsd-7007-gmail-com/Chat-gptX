import { createHash, createPublicKey } from 'node:crypto';
export function assertTrustAdapters({ keyDirectory, identityProvider, kms } = {}) {
  for (const [adapter, method] of [[keyDirectory,'getKey'],[identityProvider,'getPrincipal'],[kms,'sign'],[kms,'verify'],[kms,'getKeyMetadata']]) {
    if (!adapter || typeof adapter[method] !== 'function') return { valid:false, reason:'TRUST_ADAPTER_METHOD_REQUIRED:'+method };
  }
  return { valid:true };
}
export async function resolveIndependentTrust({ keyId, requiredRole, scope, at, keyDirectory, identityProvider, kms } = {}) {
  const contract=assertTrustAdapters({keyDirectory,identityProvider,kms});
  if(!contract.valid)return contract;
  if(![keyId,requiredRole,scope].every(v=>typeof v==='string'&&v.length)||typeof at!=='string'||!Number.isFinite(Date.parse(at)))return{valid:false,reason:'INVALID_TRUST_RESOLUTION_INPUT'};
  try {
    const [key,metadata]=await Promise.all([keyDirectory.getKey(keyId),kms.getKeyMetadata(keyId)]);
    if(!key||!metadata||key.keyId!==keyId||metadata.keyId!==keyId)return{valid:false,reason:'TRUST_KEY_NOT_FOUND'};
    if(key.status!=='ACTIVE'||metadata.status!=='ACTIVE')return{valid:false,reason:'TRUST_KEY_NOT_ACTIVE'};
    if(key.algorithm!=='Ed25519'||metadata.algorithm!=='Ed25519')return{valid:false,reason:'TRUST_ALGORITHM_MISMATCH'};
    if(Date.parse(at)<Date.parse(key.validFrom)||Date.parse(at)>=Date.parse(key.validUntil))return{valid:false,reason:'TRUST_KEY_OUTSIDE_VALIDITY'};
    const principal=await identityProvider.getPrincipal(key.subjectId);
    if(!principal||principal.status!=='ACTIVE'||principal.subjectId!==key.subjectId)return{valid:false,reason:'IDENTITY_NOT_ACTIVE'};
    if(!Array.isArray(principal.roles)||!principal.roles.includes(requiredRole))return{valid:false,reason:'IDENTITY_ROLE_MISSING'};
    if(!Array.isArray(principal.scopes)||!principal.scopes.includes(scope))return{valid:false,reason:'IDENTITY_SCOPE_MISSING'};
    const publicKey=createPublicKey(key.publicKeyPem);
    const fingerprint=createHash('sha256').update(publicKey.export({type:'spki',format:'der'})).digest('hex');
    if(fingerprint!==key.fingerprint||fingerprint!==metadata.publicKeyFingerprint)return{valid:false,reason:'TRUST_FINGERPRINT_MISMATCH'};
    return{valid:true,keyId,subjectId:key.subjectId,algorithm:'Ed25519',fingerprint,scope,trustSource:'INDEPENDENT_ADAPTERS'};
  } catch { return {valid:false,reason:'TRUST_PROVIDER_UNAVAILABLE_OR_INVALID_RESPONSE'}; }
}
export async function signWithExternalKms({kms,keyId,message}={}) {
  if(!kms||typeof kms.sign!=='function'||typeof keyId!=='string'||!(typeof message==='string'||Buffer.isBuffer(message)||message instanceof Uint8Array))return{valid:false,reason:'INVALID_KMS_SIGN_REQUEST'};
  try {
    const signature=await kms.sign({keyId,algorithm:'Ed25519',message});
    if(!(typeof signature==='string'||Buffer.isBuffer(signature)||signature instanceof Uint8Array))return{valid:false,reason:'KMS_RETURNED_INVALID_SIGNATURE'};
    return{valid:true,signature:Buffer.from(signature).toString('base64'),keyId,algorithm:'Ed25519'};
  } catch { return {valid:false,reason:'KMS_SIGN_FAILED'}; }
}
