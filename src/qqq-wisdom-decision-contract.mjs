const SETS = {
  impact: new Set(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  disposition: new Set(['NEEDS_EVIDENCE', 'REVISE', 'PAUSE', 'REJECT', 'READY_FOR_HUMAN_REVIEW']),
  epistemic: new Set(['FACT', 'ATTRIBUTED', 'INFERENCE', 'HYPOTHESIS', 'UNKNOWN']),
  optionKind: new Set(['PROPOSED_ACTION', 'MAINTAIN_CURRENT_STATE', 'DEFER', 'OTHER']),
  reversibility: new Set(['HIGH', 'MEDIUM', 'LOW', 'UNKNOWN']),
  gateOutcome: new Set(['PASS', 'FAIL', 'UNKNOWN', 'NOT_APPLICABLE']),
  review: new Set(['PENDING', 'PASS', 'FAIL', 'NOT_REQUIRED']),
  consultation: new Set(['CONSULTED', 'NOT_CONSULTED', 'NOT_APPLICABLE']),
};
export const REQUIRED_GATE_CATEGORIES = Object.freeze([
  'LEGAL', 'SAFETY', 'HUMAN_DIGNITY', 'RIGHTS_PRIVACY', 'FAIRNESS',
  'AUTHORIZATION', 'ACCOUNTABILITY', 'SUSTAINABILITY', 'PROPORTIONALITY', 'REVERSIBILITY',
]);
const REQUIRED_GATE_CATEGORY_SET = new Set(REQUIRED_GATE_CATEGORIES);
const NON_COMPENSABLE = new Set([
  'LEGAL', 'SAFETY', 'HUMAN_DIGNITY', 'RIGHTS_PRIVACY', 'FAIRNESS', 'AUTHORIZATION', 'ACCOUNTABILITY',
]);
const KEYS = {
  root: ['schema_version','decision_id','created_at','decision_question','impact_class','owner_role','evidence','assumptions','stakeholders','options','hard_gates','review','recommendation'],
  evidence: ['evidence_id','epistemic_class','summary','source_ref','observed_at','retrieved_at'],
  assumption: ['assumption_id','statement','impact_if_wrong'],
  stakeholder: ['stakeholder_group','impact_summary','consultation_status','rationale'],
  option: ['option_id','title','option_kind','description','benefits','harms','reversibility','dependencies','evidence_refs'],
  gate: ['gate_id','category','outcome','rationale','evidence_refs'],
  review: ['independent_review_status','reviewer_role','review_reference'],
  recommendation: ['disposition','selected_option_id','rationale','confidence_statement'],
};
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
function keys(v, allowed, path, errors) {
  if (!isObject(v)) { errors.push(path + ' must be an object'); return false; }
  for (const k of Object.keys(v)) if (!allowed.includes(k)) errors.push(path + '.' + k + ' is not allowed');
  return true;
}
function str(v, path, errors, max=2000) {
  if (typeof v !== 'string' || !v.trim() || v.length > max) errors.push(path + ' must be a non-empty string (max ' + max + ')');
  else if (v !== v.trim()) errors.push(path + ' must not have surrounding whitespace');
}
function en(v, set, path, errors) { if (!set.has(v)) errors.push(path + ' has an unsupported value'); }
function arr(v, path, errors, min=0, max=50) {
  if (!Array.isArray(v) || v.length < min || v.length > max) { errors.push(path + ' must be an array with ' + min + '..' + max + ' items'); return false; }
  v.forEach((x,i)=>str(x,path+'['+i+']',errors,1000)); return true;
}
function unique(items, field, path, errors) {
  const seen = new Set();
  items.forEach((x,i)=> { const v=x?.[field]; if (typeof v==='string') { if(seen.has(v)) errors.push(path+'['+i+'].'+field+' duplicates '+v); seen.add(v); } });
}
function refs(list, known, path, errors) {
  if (!Array.isArray(list)) { errors.push(path+' must be an array'); return; }
  const seen=new Set();
  list.forEach((v,i)=> { str(v,path+'['+i+']',errors,128); if(seen.has(v)) errors.push(path+'['+i+'] duplicates '+v); seen.add(v); if(!known.has(v)) errors.push(path+'['+i+'] references unknown evidence '+v); });
}
function iso(v,path,errors) {
  const pattern = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/;
  const match = typeof v === 'string' ? pattern.exec(v) : null;
  const parsed = match ? Date.parse(v) : Number.NaN;
  const date = Number.isFinite(parsed) ? new Date(parsed) : null;
  const calendarMatches = date && date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]);
  if (!calendarMatches) errors.push(path+' must be a valid UTC ISO-8601 timestamp ending in Z');
}
export function validateWisdomDecisionRecord(record) {
  const errors=[];
  if(!keys(record,KEYS.root,'record',errors)) return {valid:false,blocked:true,canPresentForHumanReview:false,errors};
  for(const k of KEYS.root) if(!(k in record)) errors.push('record.'+k+' is required');
  if(record.schema_version!=='1.0') errors.push('record.schema_version must equal 1.0');
  str(record.decision_id,'record.decision_id',errors,80); iso(record.created_at,'record.created_at',errors);
  str(record.decision_question,'record.decision_question',errors,1000);
  en(record.impact_class,SETS.impact,'record.impact_class',errors);
  str(record.owner_role,'record.owner_role',errors,120);
  for(const f of ['evidence','assumptions','stakeholders','options','hard_gates']) if(!Array.isArray(record[f])) errors.push('record.'+f+' must be an array');
  const evidence=Array.isArray(record.evidence)?record.evidence:[];
  const assumptions=Array.isArray(record.assumptions)?record.assumptions:[];
  const stakeholders=Array.isArray(record.stakeholders)?record.stakeholders:[];
  const options=Array.isArray(record.options)?record.options:[];
  const gates=Array.isArray(record.hard_gates)?record.hard_gates:[];
  if(!evidence.length) errors.push('record.evidence must contain at least one record');
  evidence.forEach((x,i)=>{
    const p='record.evidence['+i+']'; if(!keys(x,KEYS.evidence,p,errors)) return;
    for(const k of ['evidence_id','epistemic_class','summary','source_ref']) if(!(k in x)) errors.push(p+'.'+k+' is required');
    str(x.evidence_id,p+'.evidence_id',errors,128); en(x.epistemic_class,SETS.epistemic,p+'.epistemic_class',errors);
    str(x.summary,p+'.summary',errors,1000); str(x.source_ref,p+'.source_ref',errors,2048);
    if('observed_at' in x) iso(x.observed_at,p+'.observed_at',errors);
    if('retrieved_at' in x) iso(x.retrieved_at,p+'.retrieved_at',errors);
  });
  unique(evidence,'evidence_id','record.evidence',errors);
  const eids=new Set(evidence.map(x=>x?.evidence_id).filter(x=>typeof x==='string'));
  assumptions.forEach((x,i)=>{
    const p='record.assumptions['+i+']'; if(!keys(x,KEYS.assumption,p,errors)) return;
    for(const k of KEYS.assumption){if(!(k in x)) errors.push(p+'.'+k+' is required'); str(x[k],p+'.'+k,errors,1000);}
  });
  unique(assumptions,'assumption_id','record.assumptions',errors);
  stakeholders.forEach((x,i)=>{
    const p='record.stakeholders['+i+']'; if(!keys(x,KEYS.stakeholder,p,errors)) return;
    for(const k of ['stakeholder_group','impact_summary','consultation_status']) if(!(k in x)) errors.push(p+'.'+k+' is required');
    str(x.stakeholder_group,p+'.stakeholder_group',errors,160); str(x.impact_summary,p+'.impact_summary',errors,1000);
    en(x.consultation_status,SETS.consultation,p+'.consultation_status',errors);
    if(x.consultation_status==='NOT_APPLICABLE') str(x.rationale,p+'.rationale',errors,1000);
  });
  if(options.length<2) errors.push('record.options must contain at least two alternatives');
  options.forEach((x,i)=>{
    const p='record.options['+i+']'; if(!keys(x,KEYS.option,p,errors)) return;
    for(const k of KEYS.option) if(!(k in x)) errors.push(p+'.'+k+' is required');
    str(x.option_id,p+'.option_id',errors,128); str(x.title,p+'.title',errors,200);
    en(x.option_kind,SETS.optionKind,p+'.option_kind',errors); str(x.description,p+'.description',errors,1500);
    arr(x.benefits,p+'.benefits',errors,1); arr(x.harms,p+'.harms',errors);
    en(x.reversibility,SETS.reversibility,p+'.reversibility',errors);
    arr(x.dependencies,p+'.dependencies',errors); refs(x.evidence_refs,eids,p+'.evidence_refs',errors);
  });
  unique(options,'option_id','record.options',errors);
  if(options.length && !options.some(x=>['MAINTAIN_CURRENT_STATE','DEFER'].includes(x?.option_kind))) errors.push('record.options must include MAINTAIN_CURRENT_STATE or DEFER as a baseline alternative');
  gates.forEach((x,i)=>{
    const p='record.hard_gates['+i+']'; if(!keys(x,KEYS.gate,p,errors)) return;
    for(const k of ['gate_id','category','outcome','evidence_refs']) if(!(k in x)) errors.push(p+'.'+k+' is required');
    str(x.gate_id,p+'.gate_id',errors,128); en(x.category,REQUIRED_GATE_CATEGORY_SET,p+'.category',errors);
    en(x.outcome,SETS.gateOutcome,p+'.outcome',errors); refs(x.evidence_refs,eids,p+'.evidence_refs',errors);
    if(x.outcome==='NOT_APPLICABLE') str(x.rationale,p+'.rationale',errors,1000);
  });
  unique(gates,'gate_id','record.hard_gates',errors); unique(gates,'category','record.hard_gates',errors);
  const byCategory=new Map(gates.map(g=>[g?.category,g]));
  for(const c of REQUIRED_GATE_CATEGORIES) if(!byCategory.has(c)) errors.push('record.hard_gates is missing required category '+c);
  if(!keys(record.review,KEYS.review,'record.review',errors)) { /* shape error already recorded */ }
  else {
    if(!('independent_review_status' in record.review)) errors.push('record.review.independent_review_status is required');
    en(record.review.independent_review_status,SETS.review,'record.review.independent_review_status',errors);
    if(record.review.independent_review_status==='PASS') {
      str(record.review.reviewer_role,'record.review.reviewer_role',errors,120);
      str(record.review.review_reference,'record.review.review_reference',errors,2048);
    }
  }
  if(!keys(record.recommendation,KEYS.recommendation,'record.recommendation',errors)) { /* shape error already recorded */ }
  else {
    for(const k of KEYS.recommendation) if(!(k in record.recommendation)) errors.push('record.recommendation.'+k+' is required');
    en(record.recommendation.disposition,SETS.disposition,'record.recommendation.disposition',errors);
    str(record.recommendation.rationale,'record.recommendation.rationale',errors,1500);
    str(record.recommendation.confidence_statement,'record.recommendation.confidence_statement',errors,1000);
    const selected=record.recommendation.selected_option_id;
    if(selected!==null && typeof selected!=='string') errors.push('record.recommendation.selected_option_id must be a string or null');
    if(typeof selected==='string' && !options.some(o=>o?.option_id===selected)) errors.push('record.recommendation.selected_option_id must reference an existing option');
    const ready=record.recommendation.disposition==='READY_FOR_HUMAN_REVIEW';
    const failed=[...NON_COMPENSABLE].some(c=>byCategory.get(c)?.outcome==='FAIL');
    const unknown=gates.some(g=>g?.outcome==='UNKNOWN');
    const high=record.impact_class==='HIGH'||record.impact_class==='CRITICAL';
    if(ready && selected===null) errors.push('READY_FOR_HUMAN_REVIEW requires a selected option');
    if(ready && failed) errors.push('a failed non-compensable gate blocks READY_FOR_HUMAN_REVIEW');
    if(ready && high && unknown) errors.push('HIGH/CRITICAL impact with any UNKNOWN gate cannot be READY_FOR_HUMAN_REVIEW');
    if(ready && high && record.review?.independent_review_status!=='PASS') errors.push('HIGH/CRITICAL impact requires a PASS independent review before READY_FOR_HUMAN_REVIEW');
  }
  const valid=errors.length===0;
  return {valid,blocked:!valid,canPresentForHumanReview:valid&&record.recommendation?.disposition==='READY_FOR_HUMAN_REVIEW',errors};
}
