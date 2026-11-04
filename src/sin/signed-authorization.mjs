import { createHash, createPublicKey, verify as verifySignature } from 'node:crypto';
import { canonicalize } from './evidence-integrity.mjs';

const verifiedApprovalSets=new WeakSet();
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const digest=key=>createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');

/** Only this module's cryptographic verifier can mint approval-set provenance. */
export function isVerifiedApprovalSet(value){return Array.isArray(value)&&verifiedApprovalSets.has(value);}

/**
 * Verifies a one-use, short-lived approval against independent identity and key
 * sources. nonceStore.consume must atomically reject previously consumed nonces.
 * No caller-supplied "verified" boolean is trusted.
 */
export async function verifySignedApproval({attestation,expectedAction,expectedResourceId,requiredRole,requiredScope,expectedManifestId,expectedBackupId,expectedArtifactSha256,expectedTenantId,expectedAudience,at,keyDirectory,identityProvider,acceptanceCoordinator}={}) {
  if(!attestation||!attestation.payload||!attestation.signature||!['getKey'].every(m=>typeof keyDirectory?.[m]==='function')||
    typeof identityProvider?.getPrincipal!=='function'||typeof acceptanceCoordinator?.acceptApproval!=='function')return{valid:false,reason:'APPROVAL_TRUST_ADAPTERS_REQUIRED'};
  const p=attestation.payload, s=attestation.signature;
  if(![p.approverId,p.tenantId,p.subjectId,p.audience,p.action,p.resourceId,p.role,p.scope,p.nonce,p.issuedAt,p.expiresAt,s.keyId,s.algorithm,s.value].every(v=>typeof v==='string'&&v.length>0)||s.algorithm!=='Ed25519'||!iso(at)||!iso(p.issuedAt)||!iso(p.expiresAt))return{valid:false,reason:'INVALID_APPROVAL_ATTESTATION'};
  if(p.action!==expectedAction||p.resourceId!==expectedResourceId||p.role!==requiredRole||p.scope!==requiredScope||
    (expectedTenantId!==undefined&&p.tenantId!==expectedTenantId)||
    (expectedAudience!==undefined&&p.audience!==expectedAudience)||
    (expectedManifestId!==undefined&&p.manifestId!==expectedManifestId)||
    (expectedBackupId!==undefined&&p.backupId!==expectedBackupId)||
    (expectedArtifactSha256!==undefined&&p.artifactSha256!==expectedArtifactSha256))return{valid:false,reason:'APPROVAL_CLAIM_MISMATCH'};
  const issued=Date.parse(p.issuedAt),expires=Date.parse(p.expiresAt),now=Date.parse(at);
  if(issued>now||expires<=now||expires<=issued||expires-issued>10*60*1000)return{valid:false,reason:'APPROVAL_OUTSIDE_ALLOWED_TIME_WINDOW'};
  try {
    const key=await keyDirectory.getKey(s.keyId);
    if(!key||key.keyId!==s.keyId||key.status!=='ACTIVE'||key.algorithm!=='Ed25519')return{valid:false,reason:'APPROVAL_KEY_NOT_ACTIVE'};
    if(!iso(key.validFrom)||!iso(key.validUntil)||now<Date.parse(key.validFrom)||now>=Date.parse(key.validUntil))return{valid:false,reason:'APPROVAL_KEY_OUTSIDE_VALIDITY'};
    const principal=await identityProvider.getPrincipal(p.approverId);
    if(!principal||principal.subjectId!==p.approverId||p.subjectId!==principal.subjectId||principal.tenantId!==p.tenantId||!Array.isArray(principal.audiences)||!principal.audiences.includes(p.audience)||principal.status!=='ACTIVE'||!Array.isArray(principal.roles)||!principal.roles.includes(requiredRole)||!Array.isArray(principal.scopes)||!principal.scopes.includes(requiredScope))return{valid:false,reason:'APPROVER_IDENTITY_OR_SCOPE_INVALID'};
    if(key.subjectId!==p.approverId)return{valid:false,reason:'APPROVER_KEY_SUBJECT_MISMATCH'};
    const publicKey=createPublicKey(key.publicKeyPem);
    if(publicKey.asymmetricKeyType!=='ed25519'||digest(publicKey)!==key.fingerprint)return{valid:false,reason:'APPROVAL_KEY_FINGERPRINT_INVALID'};
    const sig=Buffer.from(s.value,'base64');
    if(sig.length!==64||sig.toString('base64')!==s.value||!verifySignature(null,Buffer.from(canonicalize({keyId:s.keyId,algorithm:s.algorithm,payload:p}),'utf8'),publicKey,sig))return{valid:false,reason:'APPROVAL_SIGNATURE_INVALID'};
    const attestationSha256=createHash('sha256').update(canonicalize(attestation)).digest('hex');
    const acceptance=await acceptanceCoordinator.acceptApproval({authenticatedIssuerId:principal.subjectId,tenantId:p.tenantId,subjectId:p.subjectId,action:p.action,resourceId:p.resourceId,audience:p.audience,nonce:p.nonce,issuedAt:p.issuedAt,expiresAt:p.expiresAt,attestationDigest:attestationSha256});
    if(!acceptance||acceptance.valid!==true||acceptance.accepted!==true||acceptance.retentionVerified!==true||acceptance.ledgerCommitted!==true||typeof acceptance.acceptanceId!=='string'||typeof acceptance.objectVersionId!=='string')return{valid:false,reason:'APPROVAL_ACCEPTANCE_LEDGER_NOT_FINAL'};
    return{valid:true,approverId:p.approverId,role:p.role,scope:p.scope,action:p.action,resourceId:p.resourceId,keyId:s.keyId,manifestId:p.manifestId,backupId:p.backupId,artifactSha256:p.artifactSha256,attestationSha256,acceptanceId:acceptance.acceptanceId,acceptanceObjectVersionId:acceptance.objectVersionId};
  } catch { return {valid:false,reason:'APPROVAL_TRUST_PROVIDER_FAILURE'}; }
}

export async function verifyDistinctApprovalSet({attestations,minimum=2,requesterId,expectedAction,expectedResourceId,requiredRole,requiredScope,expectedManifestId,expectedBackupId,expectedArtifactSha256,expectedTenantId,expectedAudience,at,keyDirectory,identityProvider,acceptanceCoordinator,trustedClock}={}) {
  if(!Array.isArray(attestations)||!Number.isSafeInteger(minimum)||minimum<1)return{valid:false,reason:'INVALID_APPROVAL_SET'};
  if(attestations.length<minimum)return{valid:false,reason:'INSUFFICIENT_DISTINCT_APPROVALS'};
  const declaredIds=attestations.map(a=>a?.payload?.approverId);
  if(declaredIds.some(id=>typeof id!=='string'||!id))return{valid:false,reason:'INVALID_APPROVAL_SET'};
  if(declaredIds.includes(requesterId))return{valid:false,reason:'REQUESTER_CANNOT_APPROVE'};
  if(new Set(declaredIds).size!==declaredIds.length)return{valid:false,reason:'DUPLICATE_APPROVER'};
  let trustedAt;
  try { trustedAt=await trustedClock?.now?.(); } catch { return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE'}; }
  if(!iso(trustedAt))return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE'};
  const results=[];
  for(const attestation of attestations){
    const result=await verifySignedApproval({attestation,expectedAction,expectedResourceId,requiredRole,requiredScope,expectedManifestId,expectedBackupId,expectedArtifactSha256,expectedTenantId,expectedAudience,at:trustedAt,keyDirectory,identityProvider,acceptanceCoordinator});
    if(!result.valid)return{valid:false,reason:result.reason};
    if(result.approverId===requesterId)return{valid:false,reason:'REQUESTER_CANNOT_APPROVE'};
    if(results.some(r=>r.approverId===result.approverId))return{valid:false,reason:'DUPLICATE_APPROVER'};
    results.push(Object.freeze({...result,verified:true}));
  }
  if(results.length<minimum)return{valid:false,reason:'INSUFFICIENT_DISTINCT_APPROVALS'};
  const approvals=Object.freeze(results);
  verifiedApprovalSets.add(approvals);
  return{valid:true,approvals};
}

import { recoverKey, emergencyRevokeKey } from './key-recovery.mjs';
import { verifySignedRecoveryManifest } from './recovery-manifest.mjs';

/** Signed-attestation gate for the v1.7 recovery state machine. */
export async function recoverKeyWithSignedApprovals({attestations,requesterId:callerRequesterId,keyId,at:untrustedCallerTime,trust,recoveryManifestEnvelope,backupBytes,recoveryManifestTrust,recoveryProvider,keyDirectory}={}) {
  const authenticatedActorId=trust?.authenticatedPrincipal?.subjectId;
  if(typeof authenticatedActorId!=='string'||!authenticatedActorId)
    return{valid:false,reason:'AUTHENTICATED_ACTOR_REQUIRED',stage:'TRUST_BOUNDARY'};
  if(callerRequesterId!==undefined&&callerRequesterId!==authenticatedActorId)
    return{valid:false,reason:'ACTOR_CONTEXT_MISMATCH',stage:'TRUST_BOUNDARY'};
  let trustedAt;
  try { trustedAt=await trust?.trustedClock?.now?.(); } catch { return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE',stage:'TRUST_BOUNDARY'}; }
  if(!iso(trustedAt))return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE',stage:'TRUST_BOUNDARY'};
  let activeActor;
  try { activeActor=await trust?.identityProvider?.getPrincipal?.(authenticatedActorId); } catch { return{valid:false,reason:'AUTHENTICATED_ACTOR_LOOKUP_FAILED',stage:'TRUST_BOUNDARY'}; }
  if(!activeActor||activeActor.subjectId!==authenticatedActorId||activeActor.status!=='ACTIVE')
    return{valid:false,reason:'AUTHENTICATED_ACTOR_NOT_ACTIVE',stage:'TRUST_BOUNDARY'};
  const manifest=await verifySignedRecoveryManifest({...recoveryManifestTrust,envelope:recoveryManifestEnvelope,backupBytes,at:trustedAt});
  if(!manifest.valid||manifest.manifest.keyId!==keyId)return{valid:false,reason:manifest.reason||'RECOVERY_MANIFEST_KEY_MISMATCH',stage:'MANIFEST_VERIFICATION'};
  const issuerId=manifest.manifest.issuerId;
  if(issuerId===authenticatedActorId)
    return{valid:false,reason:'MANIFEST_ISSUER_MUST_BE_INDEPENDENT_OF_REQUESTER',stage:'MANIFEST_VERIFICATION'};
  let targetKey;
  try { targetKey=await trust?.keyDirectory?.getKey?.(keyId); } catch { return{valid:false,reason:'RECOVERY_TARGET_KEY_LOOKUP_FAILED',stage:'TRUST_BOUNDARY'}; }
  const expectedTenantId=targetKey?.tenantId;
  const expectedAudience=trust?.approvalAudience;
  if(typeof expectedTenantId!=='string'||!expectedTenantId||activeActor.tenantId!==expectedTenantId||typeof expectedAudience!=='string'||!expectedAudience)
    return{valid:false,reason:'RECOVERY_TENANT_OR_AUDIENCE_CONTEXT_REQUIRED',stage:'TRUST_BOUNDARY'};
  if(!targetKey||!Array.isArray(targetKey.backupCustodianIds)||!targetKey.backupCustodianIds.includes(issuerId))
    return{valid:false,reason:'MANIFEST_ISSUER_NOT_AUTHORIZED_FOR_TARGET_KEY',stage:'MANIFEST_VERIFICATION'};
  const authorization=await verifyDistinctApprovalSet({attestations,minimum:2,requesterId:authenticatedActorId,expectedAction:'RECOVER_KEY',expectedResourceId:keyId,requiredRole:'RECOVERY_APPROVER',requiredScope:'SIN:KEY_RECOVERY',expectedManifestId:manifest.manifest.manifestId,expectedBackupId:manifest.manifest.backupId,expectedArtifactSha256:manifest.manifest.artifactSha256,expectedTenantId,expectedAudience,at:trustedAt,keyDirectory:trust?.keyDirectory,identityProvider:trust?.identityProvider,acceptanceCoordinator:trust?.acceptanceCoordinator,trustedClock:{now:async()=>trustedAt}});
  if(!authorization.valid)return{valid:false,reason:authorization.reason,stage:'AUTHORIZATION'};
  if(authorization.approvals.some(a=>a.approverId===issuerId))
    return{valid:false,reason:'MANIFEST_ISSUER_CANNOT_APPROVE',stage:'AUTHORIZATION'};
  return recoverKey({keyId,recoveryManifest:manifest.manifest,approvals:authorization.approvals,requesterId:authenticatedActorId,at:trustedAt,recoveryProvider,keyDirectory});
}

/** Signed-attestation gate for emergency revocation.
 * The actor is taken from server-authenticated trust context, never from actorId.
 * The application boundary must populate authenticatedPrincipal from its
 * authenticated session/token middleware and must not copy it from request data.
 */
export async function emergencyRevokeWithSignedApproval({attestation,actorId,keyId,incidentId,at:untrustedCallerTime,trust,keyDirectory,auditSink}={}) {
  const authenticatedPrincipal=trust?.authenticatedPrincipal;
  const authenticatedActorId=authenticatedPrincipal?.subjectId;
  if(typeof authenticatedActorId!=='string'||!authenticatedActorId)
    return{valid:false,reason:'AUTHENTICATED_ACTOR_REQUIRED',stage:'TRUST_BOUNDARY'};
  if(actorId!==undefined&&actorId!==authenticatedActorId)
    return{valid:false,reason:'ACTOR_CONTEXT_MISMATCH',stage:'TRUST_BOUNDARY'};
  let trustedAt;
  try { trustedAt=await trust?.trustedClock?.now?.(); } catch { return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE',stage:'TRUST_BOUNDARY'}; }
  if(!iso(trustedAt))return{valid:false,reason:'TRUSTED_CLOCK_UNAVAILABLE',stage:'TRUST_BOUNDARY'};
  let currentActor;
  try { currentActor=await trust?.identityProvider?.getPrincipal?.(authenticatedActorId); } catch { return{valid:false,reason:'AUTHENTICATED_ACTOR_LOOKUP_FAILED',stage:'TRUST_BOUNDARY'}; }
  if(!currentActor||currentActor.subjectId!==authenticatedActorId||currentActor.status!=='ACTIVE')
    return{valid:false,reason:'AUTHENTICATED_ACTOR_NOT_ACTIVE',stage:'TRUST_BOUNDARY'};
  let targetKey;
  try { targetKey=await trust?.keyDirectory?.getKey?.(keyId); } catch { return{valid:false,reason:'REVOCATION_TARGET_KEY_LOOKUP_FAILED',stage:'TRUST_BOUNDARY'}; }
  const expectedTenantId=targetKey?.tenantId;
  const expectedAudience=trust?.approvalAudience;
  if(typeof expectedTenantId!=='string'||!expectedTenantId||currentActor.tenantId!==expectedTenantId||typeof expectedAudience!=='string'||!expectedAudience)
    return{valid:false,reason:'REVOCATION_TENANT_OR_AUDIENCE_CONTEXT_REQUIRED',stage:'TRUST_BOUNDARY'};
  const authorization=await verifyDistinctApprovalSet({attestations:[attestation],minimum:1,requesterId:authenticatedActorId,expectedTenantId,expectedAudience,expectedAction:'EMERGENCY_REVOKE',expectedResourceId:keyId,requiredRole:'INCIDENT_COMMANDER',requiredScope:'SIN:KEY_REVOCATION',at:trustedAt,keyDirectory:trust?.keyDirectory,identityProvider:trust?.identityProvider,acceptanceCoordinator:trust?.acceptanceCoordinator,trustedClock:{now:async()=>trustedAt}});
  if(!authorization.valid)return{valid:false,reason:authorization.reason,stage:'AUTHORIZATION'};
  return emergencyRevokeKey({keyId,incidentId,actorId:authenticatedActorId,at:trustedAt,approvals:authorization.approvals,keyDirectory,auditSink});
}
