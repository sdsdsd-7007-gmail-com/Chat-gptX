const manifests=new WeakSet();
const approvalSets=new WeakSet();
export function markVerifiedRecoveryManifest(value){if(value&&typeof value==='object')manifests.add(value);return value;}
export function isVerifiedRecoveryManifest(value){return !!value&&manifests.has(value);}
export function markVerifiedApprovalSet(value){if(Array.isArray(value))approvalSets.add(value);return value;}
export function isVerifiedApprovalSet(value){return Array.isArray(value)&&approvalSets.has(value);}
