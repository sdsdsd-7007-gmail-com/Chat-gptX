import test from "node:test";
import assert from "node:assert/strict";
import {
  listSpecializedLabs,
  matchLabsToTask,
  createIntegratedLabCycle,
  recordLabStageResult,
  proposeNewSpecializedLab,
  createLearningImprovementProposal,
  createParallelLabPlan,
  synchronizeParallelLabResults
} from "../src/qqq-specialized-labs.mjs";

test("catalog includes strategic, data, decision, engineering, cloud and monetization labs",()=>{
  const ids=listSpecializedLabs().map((lab)=>lab.id);
  for(const id of [
    "strategic-research-foresight","smart-data-bi","data-culture-stewardship",
    "knowledge-learning","decision-science-optimization","agentic-systems-engineering",
    "integration-communications","cloud-platform-finops","product-monetization-partnerships",
    "trust-security-and-resilience","sustainability-impact"
  ]) assert.ok(ids.includes(id));
});

test("task routing matches several labs and identifies missing specialized capabilities",()=>{
  const matched=matchLabsToTask({
    taskId:"task-100",
    title:"Analyze cloud costs and pricing",
    tags:["cloud","finops","pricing","monetization"]
  });
  assert.equal(matched.status,"LABS_MATCHED");
  assert.ok(matched.matchedLabs.length>=2);
  const gap=matchLabsToTask({
    taskId:"task-101",
    title:"Evaluate novel specialist domain",
    tags:["quantum-sensing"]
  });
  assert.equal(gap.status,"NEW_LAB_OR_SUBLAB_REQUIRED");
  assert.equal(gap.capabilityGapDetected,true);
});

test("integrated cycle begins as proposal with all stages NOT_RUN",()=>{
  const cycle=createIntegratedLabCycle({
    cycleId:"cycle-001",taskId:"task-001",ownerId:"q-owner",
    objective:"Create a strategic evidence report.",
    labIds:["strategic-research-foresight","smart-data-bi"],
    evidenceReferences:["brief:001"]
  });
  assert.equal(cycle.status,"PROPOSED");
  assert.ok(cycle.stages.every((stage)=>stage.state==="NOT_RUN"));
  assert.deepEqual(cycle.actionsExecuted,[]);
  assert.deepEqual(cycle.externalIntegrationsExecuted,[]);
});

test("cycle advances only one evidence-backed stage at a time",()=>{
  let cycle=createIntegratedLabCycle({
    cycleId:"cycle-002",taskId:"task-002",ownerId:"q-owner",
    objective:"Test controlled learning.",labIds:["knowledge-learning"]
  });
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"RUN_SPECIALIST_ANALYSIS",outcome:"PASS",evidenceReferences:["test:01"]
  }),{code:"OUT_OF_ORDER_STAGE"});
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"INTAKE_AND_SCOPE",outcome:"PASS",evidenceReferences:[]
  }),{code:"STAGE_EVIDENCE_REQUIRED"});
  cycle=recordLabStageResult(cycle,{
    stage:"INTAKE_AND_SCOPE",outcome:"PASS",evidenceReferences:["intake:01"]
  });
  assert.equal(cycle.status,"IN_PROGRESS");
  assert.equal(cycle.currentStage,"CLASSIFY_DATA_AND_RISK");
  assert.equal(cycle.completedStageCount,1);
});

test("human approval gates require explicit approval and exact scope/version",()=>{
  let cycle=createIntegratedLabCycle({
    cycleId:"cycle-003",taskId:"task-003",ownerId:"q-owner",
    objective:"Approval gate test.",labIds:["agentic-systems-engineering"]
  });
  for(let i=0;i<8;i++){
    const stage=cycle.stages.find((item)=>item.state==="NOT_RUN");
    cycle=recordLabStageResult(cycle,{stage:stage.stage,outcome:"PASS",evidenceReferences:["evidence:"+i]});
  }
  assert.equal(cycle.currentStage,"HUMAN_REVIEW_GATE");
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"HUMAN_REVIEW_GATE",outcome:"PASS",evidenceReferences:["review:1"],humanApproval:false
  }),{code:"HUMAN_APPROVAL_REQUIRED"});
  cycle=recordLabStageResult(cycle,{
    stage:"HUMAN_REVIEW_GATE",outcome:"PASS",evidenceReferences:["review:1"],humanApproval:true,reviewerId:"reviewer-1"
  });
  assert.equal(cycle.currentStage,"AUTHORIZED_ACTION_GATE");
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"AUTHORIZED_ACTION_GATE",outcome:"PASS",evidenceReferences:["approval:1"],
    humanApproval:true,reviewerId:"reviewer-1",approvalScope:"different-task",approvalVersion:cycle.version
  }),{code:"APPROVAL_SCOPE_MISMATCH"});
});

test("a hold stops the cycle and cannot silently restart",()=>{
  let cycle=createIntegratedLabCycle({
    cycleId:"cycle-004",taskId:"task-004",ownerId:"q-owner",
    objective:"Hold test.",labIds:["trust-security-and-resilience"]
  });
  cycle=recordLabStageResult(cycle,{
    stage:"INTAKE_AND_SCOPE",outcome:"HOLD",evidenceReferences:["review:hold"]
  });
  assert.equal(cycle.status,"HOLD");
  assert.equal(cycle.blockedAt,"INTAKE_AND_SCOPE");
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"CLASSIFY_DATA_AND_RISK",outcome:"PASS",evidenceReferences:["evidence:next"]
  }),{code:"CYCLE_NOT_ACTIVE"});
});

test("missing lab proposal requires owner and unique sub-lab contracts",()=>{
  const proposal=proposeNewSpecializedLab({
    labId:"quantum-research-lab",title:"Quantum Research Lab",
    mission:"Evaluate published research and data under independent review.",
    ownerId:"q-owner",
    subLabs:[{id:"literature-mapping",purpose:"Map source-backed literature."}],
    evidenceReferences:["gap-analysis:001"]
  });
  assert.equal(proposal.status,"PROPOSED_FOR_REVIEW");
  assert.equal(proposal.codeGenerated,false);
  assert.equal(proposal.integrationsEnabled,false);
  assert.equal(proposal.productionDeploymentAuthorized,false);
  assert.throws(()=>proposeNewSpecializedLab({
    labId:"quantum-research-lab",title:"Duplicate",mission:"Duplicate",
    ownerId:"q-owner",subLabs:[{id:"one",purpose:"First"},{id:"one",purpose:"Duplicate"}]
  }),{code:"DUPLICATE_SUBLAB"});
});

test("learning review converts repeatable failures into test proposals only",()=>{
  const proposal=createLearningImprovementProposal({
    proposalId:"learn-001",baselineVersion:"1.0.0",candidateVersion:"1.0.1",
    reproducible:true,evaluationReferences:["eval-run:001"],
    failureCases:[{caseId:"bad-input-01",expected:"reject malformed input"}],
    successfulCases:[{caseId:"valid-input-01"}]
  });
  assert.equal(proposal.status,"ELIGIBLE_FOR_REVIEW");
  assert.equal(proposal.proposedChanges.length,1);
  assert.equal(proposal.sourceMutationPerformed,false);
  assert.equal(proposal.modelPromotionAuthorized,false);
});


test("parallel lab plan fans out bounded work and reconciles only after every evidenced result", async () => {
  const plan = createParallelLabPlan({
    cycleId:"parallel-001",taskId:"task-010",ownerId:"q-owner",
    objective:"Cross-lab strategic and platform analysis.",
    labIds:["strategic-research-foresight","cloud-platform-finops","smart-data-bi"],
    maxParallel:3,evidenceReferences:["brief:010"]
  });
  assert.equal(plan.executionMode,"PARALLEL_PLAN_ONLY");
  assert.equal(plan.jobs.length,3);
  assert.ok(plan.jobs.every((job)=>job.state==="NOT_RUN"));
  const blocked=synchronizeParallelLabResults(plan,[
    {jobId:plan.jobs[0].jobId,outcome:"PASS",evidenceReferences:["result:1"]},
    {jobId:plan.jobs[1].jobId,outcome:"PASS",evidenceReferences:["result:2"]}
  ]);
  assert.equal(blocked.status,"HOLD");
  assert.deepEqual(blocked.missingJobIds,[plan.jobs[2].jobId]);

  const ready=synchronizeParallelLabResults(plan,plan.jobs.map((job,index)=>({
    jobId:job.jobId,outcome:"PASS",evidenceReferences:["result:"+index]
  })));
  assert.equal(ready.status,"READY_FOR_CROSS_LAB_SYNTHESIS");
  assert.equal(ready.synchronizationBarrier,"SATISFIED");
  assert.equal(ready.crossLabSynthesisAuthorized,true);
  assert.equal(ready.executionAuthorized,false);
});

test("parallel lab synchronization rejects duplicate results and passes without evidence",()=>{
  const plan=createParallelLabPlan({
    cycleId:"parallel-002",taskId:"task-011",ownerId:"q-owner",
    objective:"Independent review.",labIds:["knowledge-learning"]
  });
  const jobId=plan.jobs[0].jobId;
  assert.throws(()=>synchronizeParallelLabResults(plan,[
    {jobId,outcome:"PASS",evidenceReferences:["one"]},
    {jobId,outcome:"PASS",evidenceReferences:["two"]}
  ]),{code:"UNKNOWN_OR_DUPLICATE_LAB_RESULT"});
  assert.throws(()=>synchronizeParallelLabResults(plan,[
    {jobId,outcome:"PASS",evidenceReferences:[]}
  ]),{code:"LAB_RESULT_EVIDENCE_REQUIRED"});
});

test("learning improvement proposal needs version lineage as well as reproducible failure evidence",()=>{
  const proposal=createLearningImprovementProposal({
    proposalId:"learn-002",reproducible:true,evaluationReferences:["eval:1"],
    failureCases:[{caseId:"failure-1",expected:"reject malformed evidence"}]
  });
  assert.equal(proposal.status,"HOLD");
  assert.equal(proposal.proposedChanges.length,1);
  assert.equal(proposal.modelPromotionAuthorized,false);
});


test("cycle owner cannot approve the human or authorization gate",()=>{
  let cycle=createIntegratedLabCycle({
    cycleId:"cycle-005",taskId:"task-005",ownerId:"q-owner",
    objective:"Prevent self-approval.",labIds:["agentic-systems-engineering"]
  });
  for(let i=0;i<8;i++){
    const stage=cycle.stages.find((item)=>item.state==="NOT_RUN");
    cycle=recordLabStageResult(cycle,{
      stage:stage.stage,outcome:"PASS",evidenceReferences:["evidence:"+i]
    });
  }
  assert.throws(()=>recordLabStageResult(cycle,{
    stage:"HUMAN_REVIEW_GATE",outcome:"PASS",evidenceReferences:["review:owner"],
    humanApproval:true,reviewerId:"q-owner"
  }),{code:"SELF_APPROVAL_FORBIDDEN"});
});


test("full lab cycle completes only after every stage has evidence and both human gates pass",()=>{
  let cycle=createIntegratedLabCycle({
    cycleId:"cycle-006",taskId:"task-006",ownerId:"q-owner",
    objective:"Validate a complete evidence-led cycle.",labIds:["strategic-research-foresight","smart-data-bi"]
  });
  while(cycle.status!=="COMPLETED"){
    const stage=cycle.stages.find((item)=>item.state==="NOT_RUN");
    const result={
      stage:stage.stage,outcome:"PASS",evidenceReferences:["evidence:"+stage.sequence]
    };
    if(stage.stage==="HUMAN_REVIEW_GATE"){
      result.humanApproval=true;
      result.reviewerId="independent-reviewer";
    }
    if(stage.stage==="AUTHORIZED_ACTION_GATE"){
      result.humanApproval=true;
      result.reviewerId="release-approver";
      result.approvalScope=cycle.taskId;
      result.approvalVersion=cycle.version;
    }
    cycle=recordLabStageResult(cycle,result);
  }
  assert.equal(cycle.completedStageCount,13);
  assert.equal(cycle.currentStage,null);
  assert.equal(cycle.status,"COMPLETED");
  assert.deepEqual(cycle.actionsExecuted,[]);
  assert.equal(cycle.productionChangesAuthorized,false);
  assert.deepEqual(cycle.externalIntegrationsExecuted,[]);
});
