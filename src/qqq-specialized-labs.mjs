const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;

const LABS = Object.freeze([
  {
    id:"strategic-research-foresight",
    title:"Strategic Research and Foresight Lab",
    purpose:"Source-backed strategic, country, market, policy, disaster and scenario research.",
    subLabs:[
      ["country-and-geopolitical-intelligence","Country context, policy signals and cross-border developments."],
      ["market-and-competitive-intelligence","Market structure, customers, competitors and alternatives."],
      ["science-technology-horizon","Scientific literature, emerging technologies and standards."],
      ["disaster-and-resilience-research","Climate, geological, humanitarian and infrastructure risk."],
      ["scenario-and-futures","Scenarios, assumptions, signposts and implications."]
    ],
    tags:["research","strategy","country","market","policy","foresight","disaster","scenario"]
  },
  {
    id:"smart-data-bi",
    title:"Smart Data and BI Lab",
    purpose:"Data contracts, quality, analytics, dashboards, KPI trees and decision-grade reporting.",
    subLabs:[
      ["data-quality-and-lineage","Completeness, validity, uniqueness, freshness and provenance."],
      ["analytics-and-statistics","Descriptive analysis, trends, segmentation and statistical review."],
      ["bi-and-dashboard-design","Semantic models, dashboards, filters and decision views."],
      ["kpi-and-performance-intelligence","KPI definitions, targets, leading indicators and variance analysis."],
      ["data-engineering-and-interoperability","Ingestion patterns, transformations, schemas and reconciliation."]
    ],
    tags:["data","analytics","bi","dashboard","kpi","statistics","quality","etl","reporting"]
  },
  {
    id:"data-culture-stewardship",
    title:"Data Culture and Stewardship Lab",
    purpose:"Build accountable data ownership, literacy, glossary and trustworthy data practices.",
    subLabs:[
      ["data-ownership","Owners, stewards, decision rights and accountability."],
      ["business-glossary-and-semantics","Common definitions, entities, metrics and semantic consistency."],
      ["data-literacy-and-adoption","Role-based learning and practical literacy measures."],
      ["privacy-and-access-governance","Classification, least privilege, retention and minimization."]
    ],
    tags:["culture","stewardship","glossary","privacy","literacy","governance"]
  },
  {
    id:"knowledge-learning",
    title:"Knowledge and Continuous Learning Lab",
    purpose:"Capture source-backed knowledge, evaluate learning and turn failures into regression cases.",
    subLabs:[
      ["knowledge-provenance","Claims, sources, versions, dates and independent review."],
      ["research-synthesis","Cross-source synthesis, contradiction and uncertainty tracking."],
      ["learning-evaluation","Baseline/candidate evaluation, reproducibility and feedback."],
      ["lessons-and-regression","After-action review, reusable tests and knowledge expiry."]
    ],
    tags:["knowledge","learning","evidence","research-synthesis","evaluation","lessons"]
  },
  {
    id:"decision-science-optimization",
    title:"Decision Science and Optimization Lab",
    purpose:"Compare options, model scenarios and support constrained resource decisions.",
    subLabs:[
      ["multi-criteria-decision-analysis","Weighted criteria, sensitivity and trade-off analysis."],
      ["scenario-and-sensitivity","What-if analysis and uncertainty ranges."],
      ["operations-research","Scheduling, capacity, routing and constrained allocation."],
      ["risk-and-impact-analysis","Risk registers, likelihood-impact and safeguards."]
    ],
    tags:["decision","optimization","scenario","risk","allocation","planning","prioritization"]
  },
  {
    id:"agentic-systems-engineering",
    title:"Agentic Systems and Autopilot Engineering Lab",
    purpose:"Build narrow specialist workflows, reusable tools, test suites and governed automation.",
    subLabs:[
      ["task-routing-and-orchestration","Task intake, specialist routing, bounded plans and state."],
      ["agent-evaluation-and-red-teaming","Representative tests, adversarial cases and quality gates."],
      ["workflow-and-autopilot-design","Idempotent steps, retries, queues, timeouts and recovery."],
      ["developer-platform-and-tooling","Reusable developer tools, SDK adapters and internal platforms."],
      ["human-approval-and-policy","Identity, permission checks and pre-action approvals."]
    ],
    tags:["agent","agents","autopilot","automation","engineering","workflow","tooling","evals"]
  },
  {
    id:"integration-communications",
    title:"Integration and Communications Lab",
    purpose:"Design governed APIs, events, data exchange and synchronization contracts.",
    subLabs:[
      ["api-and-contract-engineering","Versioned API schemas, authentication and compatibility."],
      ["events-and-message-routing","Message envelopes, bounded fan-out and delivery semantics."],
      ["identity-and-trust-boundaries","Peer identity, secrets handling and access policy."],
      ["data-reconciliation-and-sync","Sequence, idempotency, conflict and retry handling."]
    ],
    tags:["integration","api","communications","sync","messaging","events","connectors"]
  },
  {
    id:"cloud-platform-finops",
    title:"Cloud, Platform and Compute Economics Lab",
    purpose:"Compare local, edge, private, public, hybrid, multicloud and accelerated compute.",
    subLabs:[
      ["cloud-architecture-and-placement","Workload fit, sovereignty, latency, resilience and portability."],
      ["compute-capacity-and-scheduling","CPU, memory, storage, GPU and workload queues."],
      ["finops-and-unit-economics","Cost allocation, unit costs, budgets and value realization."],
      ["platform-operations-and-sre","SLOs, reliability, capacity, observability and recovery."],
      ["cloud-security-and-residency","Workload identity, isolation, region and data-residency controls."]
    ],
    tags:["cloud","compute","infrastructure","finops","gpu","edge","multicloud","capacity","cost"]
  },
  {
    id:"product-monetization-partnerships",
    title:"Product, Monetization and Partnerships Lab",
    purpose:"Evaluate customer value, sustainable pricing, unit economics and partner models.",
    subLabs:[
      ["customer-problem-and-value","Use cases, user outcomes, segmentation and willingness-to-pay research."],
      ["pricing-and-packaging","Subscription, usage, tiers, licensing and service models."],
      ["unit-economics-and-scenarios","Contribution, break-even, margin and sensitivity."],
      ["partner-ecosystem","Build/buy/partner, integration costs, shared value and accountability."],
      ["product-portfolio-and-roadmap","Prioritization, product maturity and lifecycle."]
    ],
    tags:["product","monetization","pricing","business-model","partnership","revenue","customers"]
  },
  {
    id:"trust-security-and-resilience",
    title:"Trust, Defensive Security and Resilience Lab",
    purpose:"Governance, defensive event triage, recovery design and assurance.",
    subLabs:[
      ["security-governance","Policy, assurance, threat modelling and auditability."],
      ["defensive-event-triage","Classify supplied events, preserve evidence and escalate to owners."],
      ["continuity-and-recovery","Backup, recovery objectives, rollback and dependency failure."],
      ["privacy-and-responsible-ai","Data minimization, human review, fairness and safe usage."]
    ],
    tags:["security","defense","resilience","continuity","recovery","privacy","assurance"]
  },
  {
    id:"sustainability-impact",
    title:"Sustainability and Impact Lab",
    purpose:"Measure resource use, social outcomes and long-term value.",
    subLabs:[
      ["environmental-footprint","Energy, emissions, water and resource indicators."],
      ["social-and-humanitarian-impact","Access, inclusion, service outcomes and public benefit."],
      ["circularity-and-resource-efficiency","Reuse, repair, waste reduction and lifecycle."],
      ["impact-measurement","Outcome indicators, attribution limits and evidence."]
    ],
    tags:["sustainability","impact","environment","humanitarian","energy","emissions"]
  }
]);

const STAGES = Object.freeze([
  "INTAKE_AND_SCOPE",
  "CLASSIFY_DATA_AND_RISK",
  "COLLECT_SOURCE_EVIDENCE",
  "CHECK_DEPENDENCIES_AND_CAPABILITIES",
  "RUN_SPECIALIST_ANALYSIS",
  "CROSS_LAB_SYNTHESIS",
  "QUALITY_AND_SECURITY_EVALUATION",
  "BUILD_DECISION_AND_REPORT",
  "HUMAN_REVIEW_GATE",
  "AUTHORIZED_ACTION_GATE",
  "VERIFY_OUTCOME",
  "CAPTURE_LEARNING",
  "VERSION_AND_AFTER_ACTION_REVIEW"
]);

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function safeId(value, field) {
  if (typeof value !== "string" || !ID.test(value)) {
    throw fail("INVALID_IDENTIFIER", field + " must be a bounded safe identifier.");
  }
  return value;
}

function boundedText(value, field, maximum=2000) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum) {
    throw fail("INVALID_TEXT", field + " must be a bounded non-empty string.");
  }
  return value.trim();
}

export function listSpecializedLabs() {
  return LABS.map((lab) => Object.freeze({
    ...lab,
    tags:Object.freeze([...lab.tags]),
    subLabs:Object.freeze(lab.subLabs.map(([id, purpose])=>Object.freeze({id,purpose})))
  }));
}

export function matchLabsToTask(task) {
  if (!task || typeof task !== "object" || Array.isArray(task)) throw new TypeError("task must be an object.");
  const taskId = safeId(task.taskId, "taskId");
  const title = boundedText(task.title, "title", 200);
  if (!Array.isArray(task.tags) || !task.tags.length || task.tags.length > 48) {
    throw fail("TASK_TAGS_REQUIRED", "Provide 1 to 48 task tags.");
  }
  const tags = [...new Set(task.tags.map((tag)=>boundedText(tag,"tag",48).toLowerCase()))];
  const matchedLabs = LABS.filter((lab)=>lab.tags.some((tag)=>tags.includes(tag)));
  const covered = new Set(matchedLabs.flatMap((lab)=>lab.tags));
  const gaps = tags.filter((tag)=>!covered.has(tag));
  return Object.freeze({
    taskId,title,
    matchedLabs:Object.freeze(matchedLabs.map((lab)=>Object.freeze({
      id:lab.id,
      subLabs:Object.freeze(lab.subLabs.map(([id])=>id).filter((subId)=> {
        const entry=lab.subLabs.find(([candidate])=>candidate===subId);
        const terms=(entry?.[1]??"").toLowerCase();
        const normalized=subId.toLowerCase().replaceAll("-"," ");
        return tags.some((tag)=>normalized.includes(tag)||terms.includes(tag));
      }))
    }))),
    uncoveredTags:Object.freeze(gaps),
    capabilityGapDetected:gaps.length>0||matchedLabs.length===0,
    status:gaps.length>0||matchedLabs.length===0?"NEW_LAB_OR_SUBLAB_REQUIRED":"LABS_MATCHED"
  });
}

/** Plans a multi-lab, dependency-aware cycle. Every stage begins NOT_RUN. */
export function createIntegratedLabCycle(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("input must be an object.");
  const cycleId=safeId(input.cycleId,"cycleId");
  const taskId=safeId(input.taskId,"taskId");
  const objective=boundedText(input.objective,"objective",4000);
  const ownerId=safeId(input.ownerId,"ownerId");
  const labIds=Array.isArray(input.labIds)?[...new Set(input.labIds)]:[];
  if (!labIds.length||labIds.length>12||labIds.some((id)=>!LABS.some((lab)=>lab.id===id))) {
    throw fail("LAB_SELECTION_INVALID","Select 1 to 12 known labs.");
  }
  const evidence=Array.isArray(input.evidenceReferences)
    ? input.evidenceReferences.filter((item)=>typeof item==="string"&&item.trim()):[];
  const stages=STAGES.map((stage,index)=>Object.freeze({
    sequence:index+1,
    stage,
    state:"NOT_RUN",
    requiresHumanApproval:stage==="HUMAN_REVIEW_GATE"||stage==="AUTHORIZED_ACTION_GATE",
    evidenceReferences:Object.freeze([])
  }));
  return Object.freeze({
    cycleId,taskId,objective,ownerId,version:"1.0.0",
    selectedLabs:Object.freeze(labIds),
    evidenceReferences:Object.freeze(evidence),
    status:"PROPOSED",
    stages:Object.freeze(stages),
    currentStage:STAGES[0],
    completedStageCount:0,
    blockedAt:null,
    actionsExecuted:Object.freeze([]),
    externalIntegrationsExecuted:Object.freeze([]),
    productionChangesAuthorized:false,
    createdAtUtc:input.createdAtUtc??null,
    nextStep:"COLLECT_AND_VALIDATE_REQUIRED_EVIDENCE"
  });
}

/**
 * Applies an evidence-backed status to the next cycle stage.
 * It records workflow progress only; it does not perform external or production actions.
 */
export function recordLabStageResult(cycle, result) {
  if (!cycle||!Array.isArray(cycle.stages)||!result||typeof result!=="object") {
    throw new TypeError("cycle and stage result are required.");
  }
  if (cycle.status==="HOLD"||cycle.status==="FAILED"||cycle.status==="COMPLETED") {
    throw fail("CYCLE_NOT_ACTIVE","A held, failed or completed cycle cannot advance.");
  }
  const next=cycle.stages.find((stage)=>stage.state==="NOT_RUN");
  if (!next) throw fail("NO_REMAINING_STAGES","No cycle stage remains.");
  if (result.stage!==next.stage) throw fail("OUT_OF_ORDER_STAGE","Only the next stage may be recorded.");
  if (!["PASS","HOLD","FAIL","SKIPPED"].includes(result.outcome)) {
    throw fail("INVALID_STAGE_OUTCOME","Stage outcome must be PASS, HOLD, FAIL or SKIPPED.");
  }
  const evidence=Array.isArray(result.evidenceReferences)
    ? result.evidenceReferences.filter((item)=>typeof item==="string"&&item.trim()):[];
  if (result.outcome==="PASS"&&!evidence.length) {
    throw fail("STAGE_EVIDENCE_REQUIRED","A passing stage requires at least one evidence reference.");
  }
  if ((next.stage==="HUMAN_REVIEW_GATE"||next.stage==="AUTHORIZED_ACTION_GATE")&&
      result.outcome==="PASS"&&result.humanApproval!==true) {
    throw fail("HUMAN_APPROVAL_REQUIRED","Approval stages require a recorded human approval.");
  }
  if ((next.stage==="HUMAN_REVIEW_GATE"||next.stage==="AUTHORIZED_ACTION_GATE")&&
      result.outcome==="PASS"&&(!result.reviewerId||!ID.test(result.reviewerId))) {
    throw fail("REVIEWER_ID_REQUIRED","Approval stages require a valid reviewer identity.");
  }
  if ((next.stage==="HUMAN_REVIEW_GATE"||next.stage==="AUTHORIZED_ACTION_GATE")&&
      result.outcome==="PASS"&&result.reviewerId===cycle.ownerId) {
    throw fail("SELF_APPROVAL_FORBIDDEN","The cycle owner cannot approve their own work.");
  }
  if (next.stage==="AUTHORIZED_ACTION_GATE"&&result.outcome==="PASS"&&
      (result.approvalScope!==cycle.taskId||result.approvalVersion!==cycle.version)) {
    throw fail("APPROVAL_SCOPE_MISMATCH","Approval must match this exact task and cycle version.");
  }
  const updatedStages=cycle.stages.map((stage)=>stage.sequence===next.sequence
    ? Object.freeze({...stage,state:result.outcome,evidenceReferences:Object.freeze(evidence),
      reviewerId:result.reviewerId??null,notes:typeof result.notes==="string"?result.notes.slice(0,1000):null})
    : stage);
  const completedStageCount=updatedStages.filter((stage)=>stage.state==="PASS").length;
  const terminal=result.outcome!=="PASS";
  const status=terminal?(result.outcome==="FAIL"?"FAILED":"HOLD"):
    updatedStages.every((stage)=>stage.state==="PASS")?"COMPLETED":"IN_PROGRESS";
  const nextStage=updatedStages.find((stage)=>stage.state==="NOT_RUN");
  return Object.freeze({
    ...cycle,
    stages:Object.freeze(updatedStages),
    completedStageCount,
    status,
    blockedAt:terminal?next.stage:null,
    currentStage:nextStage?.stage??null,
    nextStep:status==="COMPLETED"?"REVIEW_AFTER_ACTION_AND_VERSION":
      terminal?"HUMAN_REVIEW_OR_REMEDIATION_REQUIRED":"CONTINUE_NEXT_BOUNDED_STAGE",
    actionsExecuted:Object.freeze([]),
    externalIntegrationsExecuted:Object.freeze([]),
    productionChangesAuthorized:false
  });
}

/** Creates a lab proposal when matching tags reveal a capability gap. */
export function proposeNewSpecializedLab(input) {
  if (!input||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object.");
  const labId=safeId(input.labId,"labId");
  const title=boundedText(input.title,"title",200);
  const mission=boundedText(input.mission,"mission",4000);
  const ownerId=safeId(input.ownerId,"ownerId");
  if (LABS.some((lab)=>lab.id===labId)) throw fail("LAB_ALREADY_EXISTS","Extend the existing lab instead of creating a duplicate.");
  if (!Array.isArray(input.subLabs)||!input.subLabs.length||input.subLabs.length>12) {
    throw fail("SUBLABS_REQUIRED","A proposed lab requires 1 to 12 sub-labs.");
  }
  const subIds=new Set();
  const subLabs=input.subLabs.map((sub)=>{
    if (!sub||typeof sub!=="object"||Array.isArray(sub)) throw fail("INVALID_SUBLAB","Each sub-lab needs an object contract.");
    const id=safeId(sub.id,"sub-lab id");
    if (subIds.has(id)) throw fail("DUPLICATE_SUBLAB","Sub-lab IDs must be unique.");
    subIds.add(id);
    return Object.freeze({id,purpose:boundedText(sub.purpose,"sub-lab purpose",800)});
  });
  const evidence=Array.isArray(input.evidenceReferences)
    ? input.evidenceReferences.filter((item)=>typeof item==="string"&&item.trim()):[];
  return Object.freeze({
    labId,title,mission,ownerId,
    version:"0.1.0-proposed",
    status:"PROPOSED_FOR_REVIEW",
    subLabs:Object.freeze(subLabs),
    evidenceReferences:Object.freeze(evidence),
    requiredGates:Object.freeze([
      "DUPLICATE_CAPABILITY_CHECK",
      "DATA_AND_EVIDENCE_CONTRACT",
      "THREAT_AND_PRIVACY_REVIEW",
      "OWNER_AND_KPI_ASSIGNMENT",
      "ISOLATED_BUILD_AND_TEST",
      "INDEPENDENT_REVIEW",
      "HUMAN_RELEASE_APPROVAL"
    ]),
    codeGenerated:false,
    integrationsEnabled:false,
    executionAuthorized:false,
    productionDeploymentAuthorized:false
  });
}

/** Converts test findings into a regression proposal; never changes source code or model weights. */
export function createLearningImprovementProposal(input) {
  if (!input||typeof input!=="object"||Array.isArray(input)) throw new TypeError("input must be an object.");
  const proposalId=safeId(input.proposalId,"proposalId");
  const evaluationRefs=Array.isArray(input.evaluationReferences)
    ? input.evaluationReferences.filter((item)=>typeof item==="string"&&item.trim()):[];
  const failureCases=Array.isArray(input.failureCases)?input.failureCases:[];
  const successfulCases=Array.isArray(input.successfulCases)?input.successfulCases:[];
  const versionLineage=typeof input.baselineVersion==="string"&&input.baselineVersion.trim()&&
    typeof input.candidateVersion==="string"&&input.candidateVersion.trim()&&input.baselineVersion!==input.candidateVersion;
  const repeatable= input.reproducible===true && failureCases.length>0 &&
    failureCases.every((item)=>item&&typeof item.caseId==="string"&&ID.test(item.caseId)&&typeof item.expected==="string");
  const validEvidence=evaluationRefs.length>0;
  const status=repeatable&&validEvidence&&versionLineage?"ELIGIBLE_FOR_REVIEW":"HOLD";
  return Object.freeze({
    proposalId,
    status,
    proposedChanges:Object.freeze(repeatable?failureCases.map((item)=>Object.freeze({
      newRegressionCaseId:"regression-"+item.caseId,
      sourceFailureId:item.caseId,
      expectedBehavior:item.expected
    })):[]),
    successfulCaseCount:successfulCases.length,
    failedCaseCount:failureCases.length,
    evaluationReferences:Object.freeze(evaluationRefs),
    reproducible:input.reproducible===true,
    baselineVersion:input.baselineVersion??null,
    candidateVersion:input.candidateVersion??null,
    independentReviewRequired:true,
    sourceMutationPerformed:false,
    modelPromotionAuthorized:false,
    executionAuthorized:false
  });
}


/** Plans specialist labs as bounded parallel work packages with one reconciliation barrier. */
export function createParallelLabPlan(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("input must be an object.");
  const cycleId = safeId(input.cycleId, "cycleId");
  const taskId = safeId(input.taskId, "taskId");
  const objective = boundedText(input.objective, "objective", 4000);
  const ownerId = safeId(input.ownerId, "ownerId");
  const labIds = Array.isArray(input.labIds) ? [...new Set(input.labIds)] : [];
  if (!labIds.length || labIds.length > 12 || labIds.some((id) => !LABS.some((lab) => lab.id === id))) {
    throw fail("LAB_SELECTION_INVALID", "Select 1 to 12 known labs.");
  }
  const maxParallel = input.maxParallel ?? 4;
  if (!Number.isInteger(maxParallel) || maxParallel < 1 || maxParallel > 12) {
    throw fail("PARALLEL_BOUND_INVALID", "maxParallel must be between 1 and 12.");
  }
  const jobs = labIds.map((labId, index) => Object.freeze({
    jobId: cycleId + "-lab-" + String(index + 1).padStart(2, "0"),
    labId,
    sequence: index + 1,
    state: "NOT_RUN",
    objective,
    ownerId,
    inputEvidenceReferences: Object.freeze(Array.isArray(input.evidenceReferences)
      ? input.evidenceReferences.filter((item) => typeof item === "string" && item.trim()) : []),
    resultEvidenceReferences: Object.freeze([])
  }));
  return Object.freeze({
    cycleId, taskId, objective, ownerId, version: "1.0.0",
    executionMode: "PARALLEL_PLAN_ONLY",
    maxParallel,
    jobs: Object.freeze(jobs),
    synchronizationBarrier: Object.freeze({
      required: true,
      state: "BLOCKED_UNTIL_ALL_LAB_RESULTS",
      expectedResults: jobs.length
    }),
    externalIntegrationsExecuted: Object.freeze([]),
    sourceMutationsPerformed: false,
    executionAuthorized: false
  });
}

/** Reconciles supplied lab results; any missing, failed or unevidenced result holds the barrier. */
export function synchronizeParallelLabResults(plan, results) {
  if (!plan || !Array.isArray(plan.jobs) || !Array.isArray(results)) {
    throw new TypeError("parallel plan and result list are required.");
  }
  const expected = new Map(plan.jobs.map((job) => [job.jobId, job]));
  const received = new Set();
  const normalized = [];
  for (const result of results) {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw fail("INVALID_LAB_RESULT", "Each lab result must be an object.");
    }
    const jobId = safeId(result.jobId, "jobId");
    if (!expected.has(jobId) || received.has(jobId)) {
      throw fail("UNKNOWN_OR_DUPLICATE_LAB_RESULT", "Lab result is unknown or duplicated.");
    }
    if (!["PASS", "HOLD", "FAIL"].includes(result.outcome)) {
      throw fail("INVALID_LAB_OUTCOME", "Lab result outcome must be PASS, HOLD or FAIL.");
    }
    const refs = Array.isArray(result.evidenceReferences)
      ? result.evidenceReferences.filter((item) => typeof item === "string" && item.trim()) : [];
    if (result.outcome === "PASS" && !refs.length) {
      throw fail("LAB_RESULT_EVIDENCE_REQUIRED", "A passing lab result requires evidence references.");
    }
    received.add(jobId);
    normalized.push(Object.freeze({
      jobId, labId: expected.get(jobId).labId, outcome: result.outcome,
      evidenceReferences: Object.freeze(refs),
      reviewerId: result.reviewerId ?? null
    }));
  }
  const missing = plan.jobs.filter((job) => !received.has(job.jobId)).map((job) => job.jobId);
  const failures = normalized.filter((item) => item.outcome === "FAIL");
  const holds = normalized.filter((item) => item.outcome === "HOLD");
  const status = missing.length || failures.length || holds.length ? "HOLD" : "READY_FOR_CROSS_LAB_SYNTHESIS";
  return Object.freeze({
    cycleId: plan.cycleId,
    status,
    results: Object.freeze(normalized.sort((a, b) => expected.get(a.jobId).sequence - expected.get(b.jobId).sequence)),
    missingJobIds: Object.freeze(missing),
    failedJobIds: Object.freeze(failures.map((item) => item.jobId)),
    heldJobIds: Object.freeze(holds.map((item) => item.jobId)),
    synchronizationBarrier: status === "HOLD" ? "BLOCKED" : "SATISFIED",
    crossLabSynthesisAuthorized: status === "READY_FOR_CROSS_LAB_SYNTHESIS",
    executionAuthorized: false,
    externalActionsExecuted: Object.freeze([])
  });
}
