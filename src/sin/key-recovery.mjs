import { isVerifiedRecoveryManifest } from './recovery-manifest.mjs';
import { isVerifiedApprovalSet } from './signed-authorization.mjs';
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export async function recoverKey({keyId,recoveryManifest,approvals,requesterId,at,recoveryProvider,keyDirectory}={}) {
  if(typeof keyId!=='string'||!keyId||typeof requesterId!=='string'||!requesterId||!iso(at)||!recoveryManifest||!Array.isArray(approvals)||!recoveryProvider||typeof recoveryProvider.restoreKeyReference!=='function'||!keyDirectory||typeof keyDirectory.getKey!=='function'||typeof keyDirectory.setKeyStatus!=='function')return{valid:false,reason:'INVALID_RECOVERY_REQUEST'};
  const key=await keyDirectory.getKey(keyId).catch(()=>null);
  if(!key||!['SUSPENDED','LOST'].includes(key.status))return{valid:false,reason:'KEY_NOT_RECOVERABLE'};
  if(!isVerifiedRecoveryManifest(recoveryManifest)||recoveryManifest.keyId!==keyId||recoveryManifest.backupId==null||!/^[a-f0-9]{64}$/.test(recoveryManifest.artifactSha256))return{valid:false,reason:'RECOVERY_MANIFEST_NOT_VERIFIED'};
  if(typeof recoveryManifest.issuerId!=='string'||!recoveryManifest.issuerId||recoveryManifest.issuerId===requesterId||!Array.isArray(key.backupCustodianIds)||!key.backupCustodianIds.includes(recoveryManifest.issuerId))return{valid:false,reason:'MANIFEST_ISSUER_NOT_AUTHORIZED_OR_INDEPENDENT'};
  if(!isVerifiedApprovalSet(approvals))return{valid:false,reason:'SIGNED_RECOVERY_APPROVAL_SET_REQUIRED'};
  const ids=approvals.map(a=>a?.approverId);
  if(approvals.length<2||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length||ids.includes(requesterId)||ids.includes(recoveryManifest.issuerId)||approvals.some(a=>a.role!=='RECOVERY_APPROVER'||a.verified!==true||a.action!=='RECOVER_KEY'||a.resourceId!==keyId||a.scope!=='SIN:KEY_RECOVERY'||a.manifestId!==recoveryManifest.manifestId||a.backupId!==recoveryManifest.backupId||a.artifactSha256!==recoveryManifest.artifactSha256))return{valid:false,reason:'TWO_DISTINCT_INDEPENDENT_RECOVERY_APPROVALS_REQUIRED'};
  if(!iso(key.validUntil)||at>=key.validUntil)return{valid:false,reason:'KEY_EXPIRED_CANNOT_BE_RECOVERED'};
  try {
    const restored=await recoveryProvider.restoreKeyReference({keyId,backupId:recoveryManifest.backupId,expectedArtifactSha256:recoveryManifest.artifactSha256,requireImmutableVersion:true});
    if(!restored||restored.keyId!==keyId||restored.privateMaterialReturned===true||restored.status!=='STAGED'||typeof restored.referenceId!=='string'||!restored.referenceId||typeof restored.objectVersionId!=='string'||!restored.objectVersionId||restored.artifactSha256!==recoveryManifest.artifactSha256||restored.immutable!==true)return{valid:false,reason:'RECOVERY_PROVIDER_RETURNED_UNBOUND_OR_MUTABLE_BACKUP'};
    const update=await keyDirectory.setKeyStatus(keyId,'PENDING_REVALIDATION',{at,actorId:requesterId,requesterId,approvals:ids,manifestId:recoveryManifest.manifestId,backupId:recoveryManifest.backupId,recoveryReference:restored.referenceId,objectVersionId:restored.objectVersionId,artifactSha256:restored.artifactSha256});
    if(!update||update.accepted!==true)return{valid:false,reason:'RECOVERY_STATUS_UPDATE_NOT_CONFIRMED'};
    return{valid:true,status:'PENDING_REVALIDATION',referenceId:restored.referenceId,objectVersionId:restored.objectVersionId,artifactSha256:restored.artifactSha256,productionUse:false};
  } catch { return {valid:false,reason:'RECOVERY_PROVIDER_FAILED'}; }
}
export async function emergencyRevokeKey({keyId,incidentId,actorId,at,approvals,keyDirectory,auditSink}={}) {
  if(![keyId,incidentId,actorId].every(v=>typeof v==='string'&&v)||!iso(at)||!Array.isArray(approvals)||!keyDirectory||typeof keyDirectory.setKeyStatus!=='function'||!auditSink||typeof auditSink.append!=='function')return{valid:false,reason:'INVALID_EMERGENCY_REVOCATION_INPUT'};
  if(!isVerifiedApprovalSet(approvals)||approvals.length<1||!approvals.every(a=>a?.verified===true&&a.role==='INCIDENT_COMMANDER'&&a.action==='EMERGENCY_REVOKE'&&a.resourceId===keyId&&a.scope==='SIN:KEY_REVOCATION'&&a.approverId!==actorId))return{valid:false,reason:'SIGNED_INDEPENDENT_INCIDENT_AUTHORIZATION_REQUIRED'};
  try {
    const result=await keyDirectory.setKeyStatus(keyId,'REVOKED',{incidentId,actorId,at,emergency:true});
    if(!result||result.accepted!==true)return{valid:false,reason:'REVOCATION_NOT_CONFIRMED'};
    const audit=await auditSink.append({type:'EMERGENCY_KEY_REVOCATION',keyId,incidentId,actorId,at});
    if(!audit||audit.accepted!==true)return{valid:false,reason:'REVOCATION_AUDIT_NOT_CONFIRMED',statusChanged:true,escalationRequired:true};
    return{valid:true,status:'REVOKED',incidentId,auditReceipt:audit.recordId};
  } catch { return {valid:false,reason:'EMERGENCY_REVOCATION_PROVIDER_FAILED',escalationRequired:true}; }
}
