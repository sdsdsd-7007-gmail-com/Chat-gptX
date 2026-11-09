const IMPACT = new Set(['LOW','MEDIUM','HIGH','CRITICAL']);
const SCOPE = new Set(['CLAIM_ACCURACY','SOURCE_PROVENANCE','LOGIC_AND_ASSUMPTIONS','STAKEHOLDER_IMPACT','LEGAL_AND_RIGHTS','SAFETY','SECURITY','PRIVACY','IMPLEMENTATION','TEST_EVIDENCE']);
const OUTCOMES = new Set(['PASS','PASS_WITH_FINDINGS','REQUEST_CHANGES','FAIL','INCOMPLETE']);
const SEVERITY = new Set(['INFO','LOW','MEDIUM','HIGH','CRITICAL']);
const FINDING_STATUS = new Set(['OPEN','ADDRESSED','ACCEPTED_RISK','NOT_APPLICABLE']);
const IDENTITY = new Set(['VERIFIED','UNVERIFIED','UNKNOWN']);
const INDEPENDENCE = new Set(['PASS','FAIL','UNKNOWN']);
const CONFLICT = new Set(['NONE','DISCLOSED','UNRESOLVED']);
const ROOT_KEYS = ['schema_version','review_id','decision_id','artifact_ref','artifact_version','artifact_sha256','impact_class','reviewed_at','author_principal_id','reviewer_principal_id','reviewer_kind','reviewer_role','review_scope','identity_check','independence_check','conflict_of_interest','findings','outcome','attestation'];

function plain(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const p = Object.getPrototypeOf(value);
  return p === Object.prototype || p === null;
}
function fail(errors, message) { errors.push(message); }
function checkObject(value, allowed, path, errors) {
  if (!plain(value)) { fail(errors,path+' must be an object'); return false; }
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(errors,path+'.'+key+' is not allowed');
  return true;
}
function required(value, fields, path, errors) {
  for (const field of fields) if (!Object.prototype.hasOwnProperty.call(value,field)) fail(errors,path+'.'+field+' is required');
}
function text(value,path,errors,max=2000) {
  if (typeof value!=='string'||!value.trim()||value.length>max||value!==value.trim()) fail(errors,path+' must be a trimmed non-empty string (max '+max+')');
}
function enumValue(value,set,path,errors) { if(!set.has(value)) fail(errors,path+' has an unsupported value'); }
function iso(value,path,errors) {
  const pattern = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/;
  const match = typeof value === 'string' ? pattern.exec(value) : null;
  const parsed = match ? Date.parse(value) : Number.NaN;
  const date = Number.isFinite(parsed) ? new Date(parsed) : null;
  const calendarMatches = date && date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]);
  if (!calendarMatches) fail(errors,path+' must be a valid UTC ISO-8601 timestamp');
}
function unique(items,key,path,errors) {
  const seen=new Set();
  items.forEach((item,i)=>{const id=item?.[key];if(typeof id!=='string')return;if(seen.has(id))fail(errors,path+'['+i+'].'+key+' duplicates '+id);seen.add(id);});
}
export function validateIndependentReviewRecord(record,{expectedArtifactSha256,expectedDecisionId,knownEvidenceIds}={}) {
  const errors=[];
  if(!checkObject(record,ROOT_KEYS,'review',errors)) return {valid:false,blocked:true,canCountAsIndependentReview:false,errors};
  required(record,ROOT_KEYS,'review',errors);
  if(record.schema_version!=='1.0') fail(errors,'review.schema_version must equal 1.0');
  text(record.review_id,'review.review_id',errors,128);
  text(record.decision_id,'review.decision_id',errors,128);
  text(record.artifact_ref,'review.artifact_ref',errors,2048);
  text(record.artifact_version,'review.artifact_version',errors,128);
  if(typeof record.artifact_sha256!=='string'||! /^[a-f0-9]{64}$/.test(record.artifact_sha256)) fail(errors,'review.artifact_sha256 must be lowercase SHA-256 hex');
  if(expectedArtifactSha256!==undefined&&record.artifact_sha256!==expectedArtifactSha256) fail(errors,'review artifact digest does not match the expected artifact');
  if(expectedDecisionId!==undefined&&record.decision_id!==expectedDecisionId) fail(errors,'review decision_id does not match expected decision');
  enumValue(record.impact_class,IMPACT,'review.impact_class',errors);
  iso(record.reviewed_at,'review.reviewed_at',errors);
  text(record.author_principal_id,'review.author_principal_id',errors,200);
  text(record.reviewer_principal_id,'review.reviewer_principal_id',errors,200);
  if(record.author_principal_id===record.reviewer_principal_id) fail(errors,'author and reviewer principal identifiers must be different');
  if(record.reviewer_kind!=='HUMAN') fail(errors,'reviewer_kind must be HUMAN; AI output is not a human review');
  text(record.reviewer_role,'review.reviewer_role',errors,120);
  if(!Array.isArray(record.review_scope)||record.review_scope.length<1||record.review_scope.length>10) fail(errors,'review.review_scope must contain 1..10 scopes');
  else {
    const seen=new Set();
    record.review_scope.forEach((scope,i)=>{enumValue(scope,SCOPE,'review.review_scope['+i+']',errors);if(seen.has(scope))fail(errors,'review.review_scope contains a duplicate');seen.add(scope);});
  }
  if(checkObject(record.identity_check,['status','verification_ref'],'review.identity_check',errors)){
    required(record.identity_check,['status','verification_ref'],'review.identity_check',errors);
    enumValue(record.identity_check.status,IDENTITY,'review.identity_check.status',errors);
    text(record.identity_check.verification_ref,'review.identity_check.verification_ref',errors,2048);
  }
  if(checkObject(record.independence_check,['status','assessment_ref'],'review.independence_check',errors)){
    required(record.independence_check,['status','assessment_ref'],'review.independence_check',errors);
    enumValue(record.independence_check.status,INDEPENDENCE,'review.independence_check.status',errors);
    text(record.independence_check.assessment_ref,'review.independence_check.assessment_ref',errors,2048);
  }
  if(checkObject(record.conflict_of_interest,['status','details'],'review.conflict_of_interest',errors)){
    required(record.conflict_of_interest,['status'],'review.conflict_of_interest',errors);
    enumValue(record.conflict_of_interest.status,CONFLICT,'review.conflict_of_interest.status',errors);
    if(['DISCLOSED','UNRESOLVED'].includes(record.conflict_of_interest.status)) text(record.conflict_of_interest.details,'review.conflict_of_interest.details',errors,1500);
  }
  if(!Array.isArray(record.findings)||record.findings.length>500) fail(errors,'review.findings must be an array with at most 500 items');
  const findings=Array.isArray(record.findings)?record.findings:[];
  findings.forEach((finding,index)=>{
    const path='review.findings['+index+']';
    if(!checkObject(finding,['finding_id','severity','status','summary','evidence_refs','disposition_ref'],path,errors)) return;
    required(finding,['finding_id','severity','status','summary','evidence_refs'],path,errors);
    text(finding.finding_id,path+'.finding_id',errors,128);
    enumValue(finding.severity,SEVERITY,path+'.severity',errors);
    enumValue(finding.status,FINDING_STATUS,path+'.status',errors);
    text(finding.summary,path+'.summary',errors,2000);
    if(!Array.isArray(finding.evidence_refs)) fail(errors,path+'.evidence_refs must be an array');
    else {
      const seen=new Set();
      finding.evidence_refs.forEach((ref,i)=>{
        text(ref,path+'.evidence_refs['+i+']',errors,128);
        if(seen.has(ref)) fail(errors,path+'.evidence_refs has a duplicate');
        seen.add(ref);
        if(knownEvidenceIds && !knownEvidenceIds.has(ref)) fail(errors,path+'.evidence_refs references unknown evidence '+ref);
      });
    }
    if(['ACCEPTED_RISK','NOT_APPLICABLE'].includes(finding.status)) text(finding.disposition_ref,path+'.disposition_ref',errors,2048);
  });
  unique(findings,'finding_id','review.findings',errors);
  enumValue(record.outcome,OUTCOMES,'review.outcome',errors);
  text(record.attestation,'review.attestation',errors,3000);
  const hasOpenHigh = findings.some(f=>f?.status==='OPEN'&&['HIGH','CRITICAL'].includes(f?.severity));
  const approvalReadyOutcome = ['PASS','PASS_WITH_FINDINGS'].includes(record.outcome);
  if(approvalReadyOutcome){
    if(record.identity_check?.status!=='VERIFIED') fail(errors,'PASS outcomes require a VERIFIED identity-check declaration and reference');
    if(record.independence_check?.status!=='PASS') fail(errors,'PASS outcomes require a PASS independence assessment');
    if(record.conflict_of_interest?.status!=='NONE') fail(errors,'PASS outcomes require no unresolved or disclosed conflict');
    if(hasOpenHigh) fail(errors,'PASS outcomes cannot contain OPEN HIGH or CRITICAL findings');
  }
  const valid=errors.length===0;
  return {
    valid,
    blocked:!valid,
    canCountAsIndependentReview:valid&&record.outcome==='PASS'&&record.reviewer_kind==='HUMAN'&&record.reviewer_principal_id!==record.author_principal_id,
    errors,
    assuranceScope:'STRUCTURAL_DECLARATIONS_ONLY_IDENTITY_AND_INDEPENDENCE_REFERENCES_REQUIRE_EXTERNAL_VERIFICATION'
  };
}
