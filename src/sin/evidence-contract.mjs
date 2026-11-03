export const EVIDENCE_SYSTEMS=Object.freeze(['Q','Z','QZ','QQQ','SIN']);
export const EVIDENCE_STATES=Object.freeze(['DRAFT','SUBMITTED','VERIFIED','REJECTED','EXPIRED','SUPERSEDED','BLOCKED']);
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const iso=v=>nonempty(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function validateEvidenceRecord(record) {
  if(!record||typeof record!=='object'||Array.isArray(record))return{valid:false,reason:'RECORD_MUST_BE_OBJECT'};
  for(const field of ['evidenceId','system','claimId','evidenceType','version','artifactUri','artifactSha256','ownerId','status','createdAt'])if(!nonempty(record[field]))return{valid:false,reason:'MISSING_'+field.toUpperCase()};
  if(!EVIDENCE_SYSTEMS.includes(record.system))return{valid:false,reason:'UNKNOWN_SYSTEM'};
  if(!/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.-]+)?$/.test(record.version))return{valid:false,reason:'INVALID_SEMVER'};
  if(!/^[a-f0-9]{64}$/.test(record.artifactSha256))return{valid:false,reason:'INVALID_ARTIFACT_DIGEST'};
  if(!EVIDENCE_STATES.includes(record.status))return{valid:false,reason:'INVALID_EVIDENCE_STATUS'};
  if(!iso(record.createdAt))return{valid:false,reason:'INVALID_CREATED_AT'};
  if(record.reviewedAt!==undefined&&!iso(record.reviewedAt))return{valid:false,reason:'INVALID_REVIEWED_AT'};
  if(record.reviewerId!==undefined&&(!nonempty(record.reviewerId)||record.reviewerId===record.ownerId))return{valid:false,reason:'INVALID_REVIEWER_SEPARATION'};
  if(record.status==='VERIFIED'&&(!nonempty(record.reviewerId)||!iso(record.reviewedAt)||!nonempty(record.reviewDecisionId)))return{valid:false,reason:'VERIFIED_EVIDENCE_REQUIRES_REVIEW_ATTESTATION'};
  return{valid:true,normalized:{...record,contract:'QZ-SIN-EVIDENCE-v1'}};
}
export function buildEvidenceDashboard(records) {
  if(!Array.isArray(records))return{valid:false,reason:'EVIDENCE_COLLECTION_MUST_BE_ARRAY'};
  const rows=records.map(record=>{
    const result=validateEvidenceRecord(record);
    return result.valid
      ?{evidenceId:record.evidenceId,system:record.system,version:record.version,owner:record.ownerId,reviewer:record.reviewerId??null,status:record.status,reviewedAt:record.reviewedAt??null,valid:true}
      :{evidenceId:record?.evidenceId??null,system:record?.system??null,version:record?.version??null,owner:record?.ownerId??null,reviewer:record?.reviewerId??null,status:'INVALID',valid:false,reason:result.reason};
  });
  return{valid:rows.every(r=>r.valid),contract:'QZ-SIN-EVIDENCE-v1',count:rows.length,rows};
}
