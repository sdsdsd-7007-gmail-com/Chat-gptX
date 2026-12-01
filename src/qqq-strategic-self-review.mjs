const ID=/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const LAYERS=["STRATEGIC","CONCEPTUAL","TACTICAL","EXECUTION"];
const SCORE={CRITICAL:5,HIGH:4,MEDIUM:3,LOW:2,INFO:1};
const fail=(code,message)=>Object.assign(new Error(message),{code});
const id=(v,f)=>{if(typeof v!=="string"||!ID.test(v))throw fail("INVALID_IDENTIFIER",f+" must be a safe identifier.");return v;};
const text=(v,f,max=1500)=>{if(typeof v!=="string"||!v.trim()||v.length>max)throw fail("INVALID_TEXT",f+" must be bounded non-empty text.");return v.trim();};
const refs=(v,f)=>{if(!Array.isArray(v))throw fail("INVALID_EVIDENCE",f+" must be an array.");const a=v.map(x=>text(x,f,240));if(new Set(a).size!==a.length)throw fail("DUPLICATE_EVIDENCE",f+" contains duplicate references.");return a;};

/** Evidence-led review across strategic, conceptual, tactical and execution layers. Proposal-only. */
export function reviewStrategicArchitecture(input){
 if(!input||typeof input!=="object")throw fail("INVALID_INPUT","Review input is required.");
 const reviewId=id(input.reviewId,"reviewId"),sourceVersion=text(input.sourceVersion,"sourceVersion",160),objective=text(input.objective,"objective",1200);
 const registry=new Map((Array.isArray(input.evidenceRegistry)?input.evidenceRegistry:[]).filter(x=>x&&typeof x.ref==="string").map(x=>[x.ref,x]));
 const registeredEvidence=(ref)=>{const item=registry.get(ref);return !!item&&item.status==="VERIFIED"&&item.sourceVersion===sourceVersion;};
 const rawLayers=input.layers||{};
 const layerReviews=LAYERS.map(layer=>{
  const raw=rawLayers[layer.toLowerCase()]||rawLayers[layer]||{},declared=String(raw.status||"UNKNOWN").toUpperCase();
  const status=["PASS","PARTIAL","FAIL","HOLD","UNKNOWN"].includes(declared)?declared:"UNKNOWN";
  const evidenceRefs=Array.isArray(raw.evidenceRefs)?raw.evidenceRefs:[],missingEvidenceRefs=evidenceRefs.filter(x=>!registeredEvidence(x));
  const evidenceValid=evidenceRefs.length>0&&missingEvidenceRefs.length===0;
  const finalStatus=status==="PASS"&&!evidenceValid?"HOLD":status;
  return {layer,status:finalStatus,declaredStatus:status,evidenceRefs,missingEvidenceRefs,evidenceValid,
   reviewNote:finalStatus==="PASS"?"Registered evidence supports declared layer status.":finalStatus==="PARTIAL"?"Partial coverage; define closure criteria.":finalStatus==="FAIL"?"Failure requires corrective action.":"Insufficient verified evidence; hold claims for this layer."};
 });
 const actions=[],findings=Array.isArray(input.findings)?input.findings:[];
 findings.forEach((f,i)=>{
  const severity=String(f.severity||"MEDIUM").toUpperCase(),layer=LAYERS.includes(String(f.layer||"").toUpperCase())?String(f.layer).toUpperCase():"CONCEPTUAL";
  const evidenceRefs=refs(f.evidenceRefs||[],"finding.evidenceRefs"),missingEvidenceRefs=evidenceRefs.filter(x=>!registeredEvidence(x)),critical=["CRITICAL","HIGH"].includes(severity);
  actions.push({actionId:"finding-"+String(i+1).padStart(3,"0"),priority:SCORE[severity]||3,severity:SCORE[severity]?severity:"MEDIUM",layer,
   title:text(f.title||"Review finding","finding.title",240),rationale:text(f.rationale||"Finding requires documented disposition.","finding.rationale",1000),
   evidenceRefs,missingEvidenceRefs,evidenceStatus:evidenceRefs.length&&!missingEvidenceRefs.length?"VERIFIED":"MISSING_OR_UNVERIFIED",disposition:critical||!evidenceRefs.length||missingEvidenceRefs.length?"HOLD_FOR_EVIDENCE_OR_REVIEW":"PROPOSED",
   requiredEvidence:evidenceRefs.length?["Independent confirmation","Resolution or accepted-risk record"]:["Source evidence","Owner and independent reviewer","Resolution or accepted-risk record"],
   ownerId:typeof f.ownerId==="string"&&ID.test(f.ownerId)?f.ownerId:null,executionAuthorized:false});
 });
 for(const layer of layerReviews.filter(x=>x.status!=="PASS")){
  actions.push({actionId:"layer-gap-"+layer.layer.toLowerCase(),priority:layer.status==="FAIL"?5:4,severity:layer.status==="FAIL"?"HIGH":"MEDIUM",layer:layer.layer,
   title:"Close "+layer.layer.toLowerCase()+" review gap",rationale:layer.reviewNote,evidenceRefs:layer.evidenceRefs,evidenceStatus:layer.evidenceValid?"REFERENCED":"MISSING",
   disposition:"HOLD_FOR_EVIDENCE_OR_REVIEW",requiredEvidence:["Layer owner assessment","Evidence tied to exact source version","Independent review","Acceptance criteria"],ownerId:null,executionAuthorized:false});
 }
 const objectiveGaps=[],seenObjectiveIds=new Set();
 for(const k of (Array.isArray(input.objectives)?input.objectives:[])){
  const objectiveId=id(k.id,"objective.id");if(seenObjectiveIds.has(objectiveId))throw fail("DUPLICATE_OBJECTIVE","Objective identifiers must be unique.");seenObjectiveIds.add(objectiveId);
  const metric=text(k.metric,"objective.metric",200),evidenceRefs=refs(k.evidenceRefs||[],"objective.evidenceRefs");
  const missingEvidenceRefs=evidenceRefs.filter(x=>!registeredEvidence(x)),valid=Number.isFinite(k.baseline)&&Number.isFinite(k.target)&&Number.isFinite(k.current)&&evidenceRefs.length>0&&!missingEvidenceRefs.length;
  if(!valid)objectiveGaps.push({objectiveId,metric,missingBaseline:!Number.isFinite(k.baseline),missingTarget:!Number.isFinite(k.target),missingCurrent:!Number.isFinite(k.current),missingEvidenceRefs});
 }
 for(const gap of objectiveGaps)actions.push({actionId:"kpi-gap-"+gap.objectiveId,priority:4,severity:"MEDIUM",layer:"TACTICAL",title:"Complete KPI evidence for "+gap.metric,
  rationale:"A KPI cannot demonstrate improvement without baseline, target, current value and registered evidence.",evidenceRefs:[],evidenceStatus:"MISSING",disposition:"HOLD_FOR_EVIDENCE_OR_REVIEW",
  requiredEvidence:["Metric definition and denominator","Baseline","Target","Current observation","Source evidence"],ownerId:null,executionAuthorized:false});
 const dependencyGaps=(Array.isArray(input.dependencies)?input.dependencies:[]).filter(d=>!d||d.status!=="VERIFIED"||d.versionVerified!==true||!d.evidenceRef||!registeredEvidence(d.evidenceRef))
  .map((d,i)=>({dependencyId:d&&ID.test(d.id||"")?d.id:"dependency-"+i,status:d&&d.status||"UNKNOWN",versionVerified:!!(d&&d.versionVerified)}));
 for(const gap of dependencyGaps)actions.push({actionId:"dependency-gap-"+gap.dependencyId,priority:5,severity:"HIGH",layer:"EXECUTION",title:"Verify dependency "+gap.dependencyId,
  rationale:"Dependency status, exact version or evidence is incomplete; dependent work remains blocked.",evidenceRefs:[],evidenceStatus:"MISSING",disposition:"HOLD_FOR_EVIDENCE_OR_REVIEW",
  requiredEvidence:["Exact dependency version","Fresh verified status","Evidence reference","Owner"],ownerId:null,executionAuthorized:false});
 actions.sort((a,b)=>b.priority-a.priority||a.actionId.localeCompare(b.actionId));
 const highFinding=findings.some(f=>["CRITICAL","HIGH"].includes(String(f.severity||"").toUpperCase()));
 const status=highFinding||dependencyGaps.length||layerReviews.some(x=>["FAIL","HOLD","UNKNOWN"].includes(x.status))?"HOLD":
  layerReviews.some(x=>x.status!=="PASS")||objectiveGaps.length||actions.length?"DEGRADED":"READY_FOR_INDEPENDENT_REVIEW";
 return {schemaVersion:"1.0.0",reviewId,sourceVersion,objective,status,layerReviews,objectiveGaps,dependencyGaps,prioritizedActions:actions,
  analysis:{strategic:"Review outcomes, context, assumptions, alternatives, stakeholder value and long-term impact.",
   conceptual:"Review domain definitions, model boundaries, contracts, traceability and contradictions.",
   tactical:"Review priorities, owners, dependencies, acceptance criteria, sequencing and resources.",
   execution:"Review exact version, tests, security, staging, rollback and authorization scope.",
   selfAdvice:"Improve evidence first; reduce uncertainty before autonomy; prefer reusable engines; compare outcomes to baselines; separate recommendation from execution."},
  nextBestStep:status==="HOLD"?"Resolve critical findings and verify missing or stale evidence before any action.":status==="DEGRADED"?"Close layer/KPI gaps and request independent review.":"Request independent review and confirm exact-scope authorization.",
  controls:{recommendationsOnly:true,sourceMutationAuthorized:false,externalCommunicationsAuthorized:false,modelPromotionAuthorized:false,productionDeploymentAuthorized:false,actionsExecuted:[]}};
}

/** Recurring evidence-backed gaps become a blueprint proposal, never an automatic code mutation. */
export function proposeInternalEngine(input){
 if(!input||typeof input!=="object")throw fail("INVALID_INPUT","Engine proposal input is required.");
 const proposalId=id(input.proposalId,"proposalId"),sourceVersion=text(input.sourceVersion,"sourceVersion",160),title=text(input.title,"title",240),problem=text(input.problem,"problem",1200),evidenceRefs=refs(input.evidenceRefs,"evidenceRefs");
 const evidenceRegistry=new Map((Array.isArray(input.evidenceRegistry)?input.evidenceRegistry:[]).filter(x=>x&&typeof x.ref==="string").map(x=>[x.ref,x]));
 const verifiedEvidenceRefs=evidenceRefs.filter(ref=>{const item=evidenceRegistry.get(ref);return item&&item.status==="VERIFIED"&&item.sourceVersion===sourceVersion;});
 const capabilities=(Array.isArray(input.capabilities)?input.capabilities:[]).map(x=>text(x,"capability",240));
 const acceptanceCriteria=(Array.isArray(input.acceptanceCriteria)?input.acceptanceCriteria:[]).map(x=>text(x,"acceptanceCriteria",400));
 const missingRequirements=[];
 if(verifiedEvidenceRefs.length<2)missingRequirements.push("At least two independent, registered, verified evidence references tied to the source version are required to establish recurrence.");
 if(!capabilities.length)missingRequirements.push("Define narrow, non-overlapping capabilities.");
 if(acceptanceCriteria.length<3)missingRequirements.push("Define at least three measurable acceptance criteria.");
 return {schemaVersion:"1.0.0",proposalId,sourceVersion,title,problem,evidenceRefs,verifiedEvidenceRefs,capabilities,acceptanceCriteria,status:missingRequirements.length?"PROPOSAL_INCOMPLETE":"PROPOSED_FOR_REVIEW",
  requiredBuildStages:["SPECIFY_CONTRACT","DESIGN_THREAT_MODEL","BUILD_ISOLATED_PROTOTYPE","POSITIVE_NEGATIVE_REGRESSION_TESTS","MEASURE_BASELINE_AND_CANDIDATE","INDEPENDENT_REVIEW","STAGING_ACCEPTANCE"],
  missingRequirements,controls:{blueprintOnly:true,codeGenerationAuthorized:false,sourceMutationAuthorized:false,networkAccessAuthorized:false,productionDeploymentAuthorized:false,automaticPromotionAuthorized:false}};
}


/** Turn a self-review report into a staged, dependency-aware improvement roadmap. */
export function buildLayeredImprovementRoadmap(report,context={}){
 if(!report||typeof report!=="object"||!Array.isArray(report.prioritizedActions))throw fail("INVALID_REVIEW_REPORT","A layered self-review report is required.");
 const reviewId=id(report.reviewId,"reviewId"),sourceVersion=text(report.sourceVersion,"sourceVersion",160);
 const layerOrder=["STRATEGIC","CONCEPTUAL","TACTICAL","EXECUTION"];
 const phaseTitles={STRATEGIC:"Align outcomes and assumptions",CONCEPTUAL:"Resolve model and contract gaps",TACTICAL:"Sequence owners, dependencies and acceptance",EXECUTION:"Verify exact version, tests and release readiness"};
 const phases=[];
 const evidenceActions=report.prioritizedActions.filter(a=>a.disposition==="HOLD_FOR_EVIDENCE_OR_REVIEW");
 if(evidenceActions.length)phases.push({phaseId:"P0_EVIDENCE_AND_HOLD",title:"Resolve evidence and safety holds",actionIds:evidenceActions.map(a=>a.actionId),dependsOn:[],status:"BLOCKED_UNTIL_EVIDENCE",acceptanceCriteria:["All required evidence is registered and current","Critical/high findings are dispositioned by independent review","No unknown required dependency remains"]});
 for(const layer of layerOrder){
  const actions=report.prioritizedActions.filter(a=>a.layer===layer&&a.disposition!=="HOLD_FOR_EVIDENCE_OR_REVIEW");
  const layerReview=(report.layerReviews||[]).find(x=>x.layer===layer);
  if(actions.length||(layerReview&&layerReview.status!=="PASS"))phases.push({phaseId:"P_"+layer,title:phaseTitles[layer],actionIds:actions.map(a=>a.actionId),dependsOn:phases.length?[phases[phases.length-1].phaseId]:[],status:"PROPOSED",acceptanceCriteria:["Owner and due point assigned","Acceptance criteria tested","Evidence linked to exact source version","Independent review recorded"]});
 }
 phases.push({phaseId:"P_LEARN_AND_MEASURE",title:"Measure outcome and capture learning",actionIds:[],dependsOn:phases.length?[phases[phases.length-1].phaseId]:[],status:"PROPOSED",acceptanceCriteria:["Compare actual result with baseline and target","Record variance, risk and lessons","Create regression proposal for reproducible failure","Version report and schedule next review"]});
 const hold=report.status==="HOLD";
 return {schemaVersion:"1.0.0",roadmapId:"roadmap-"+reviewId,reviewId,sourceVersion,objective:report.objective||"Improve governed system performance",status:hold?"HOLD":"PROPOSED",phases,
  strategicRecommendation:"Confirm measurable value, context, assumptions and alternatives before expanding capability.",
  conceptualRecommendation:"Simplify shared contracts and remove duplicate engines; preserve provenance and explicit uncertainty.",
  tacticalRecommendation:"Prioritize evidence blockers, assign owners, sequence dependencies and define acceptance tests.",
  executionRecommendation:"Use exact-head CI, isolated staging, rollback and independent approval; do not treat plan completion as production authorization.",
  resourceGuidance:{budgetCeiling:context.budgetCeiling??null,parallelism:context.maxParallel??1,resourcePlanIsProposal:true},
  gates:{evidenceGate:hold?"HOLD":"REQUIRED",independentReview:"REQUIRED",exactScopeAuthorization:"REQUIRED",productionAuthorized:false},
  controls:{recommendationsOnly:true,actionsExecuted:[],sourceMutationAuthorized:false,externalCommunicationsAuthorized:false,productionDeploymentAuthorized:false}};
}
