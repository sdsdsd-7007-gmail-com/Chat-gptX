import test from "node:test";
import assert from "node:assert/strict";
import {reviewStrategicArchitecture,proposeInternalEngine,buildLayeredImprovementRoadmap} from "../src/qqq-strategic-self-review.mjs";
const evidenceRegistry=["e-strategy","e-concept","e-tactics","e-exec","e-kpi"].map(ref=>({ref,status:"VERIFIED",sourceVersion:"sha:abc123"}));
const layers={strategic:{status:"PASS",evidenceRefs:["e-strategy"]},conceptual:{status:"PASS",evidenceRefs:["e-concept"]},tactical:{status:"PASS",evidenceRefs:["e-tactics"]},execution:{status:"PASS",evidenceRefs:["e-exec"]}};
const base={reviewId:"review-001",sourceVersion:"sha:abc123",objective:"Improve trustworthy delivery",evidenceRegistry,layers,
 objectives:[{id:"kpi-01",metric:"verified completion rate",baseline:0.7,target:0.9,current:0.82,evidenceRefs:["e-kpi"]}],
 dependencies:[{id:"dep-01",status:"VERIFIED",versionVerified:true,evidenceRef:"e-exec"}],findings:[]};
test("complete evidence-backed review is ready for independent review",()=>{const r=reviewStrategicArchitecture(base);assert.equal(r.status,"READY_FOR_INDEPENDENT_REVIEW");assert.equal(r.layerReviews.length,4);assert.deepEqual(r.controls.actionsExecuted,[]);assert.equal(r.controls.productionDeploymentAuthorized,false);});
test("declared PASS without registered evidence becomes HOLD",()=>{const r=reviewStrategicArchitecture({...base,layers:{...layers,strategic:{status:"PASS",evidenceRefs:["missing"]}}});assert.equal(r.layerReviews[0].status,"HOLD");assert.equal(r.status,"HOLD");});
test("unknown dependency blocks and yields high priority action",()=>{const r=reviewStrategicArchitecture({...base,dependencies:[{id:"dep-unknown",status:"UNKNOWN",versionVerified:false}]});assert.equal(r.status,"HOLD");assert.equal(r.dependencyGaps.length,1);assert.equal(r.prioritizedActions[0].priority,5);});
test("missing KPI baseline and evidence are surfaced",()=>{const r=reviewStrategicArchitecture({...base,objectives:[{id:"kpi-02",metric:"latency",target:10,current:14,evidenceRefs:[]}]});assert.equal(r.objectiveGaps.length,1);assert.ok(r.prioritizedActions.some(x=>x.actionId==="kpi-gap-kpi-02"));});
test("critical finding holds and recommendations cannot execute",()=>{const r=reviewStrategicArchitecture({...base,findings:[{severity:"CRITICAL",layer:"EXECUTION",title:"Critical control gap",rationale:"Safeguard missing.",evidenceRefs:["e-exec"]}]});assert.equal(r.status,"HOLD");assert.equal(r.prioritizedActions[0].executionAuthorized,false);});
test("actions sort deterministically by severity",()=>{const r=reviewStrategicArchitecture({...base,findings:[{severity:"LOW",title:"Low",rationale:"Low priority",evidenceRefs:["e-kpi"]},{severity:"HIGH",title:"High",rationale:"High priority",evidenceRefs:["e-exec"]}]});assert.equal(r.prioritizedActions[0].severity,"HIGH");});
test("invalid review id and source version fail closed",()=>{assert.throws(()=>reviewStrategicArchitecture({...base,reviewId:"bad id"}),{code:"INVALID_IDENTIFIER"});assert.throws(()=>reviewStrategicArchitecture({...base,sourceVersion:""}),{code:"INVALID_TEXT"});});
test("complete recurring issue becomes governed engine proposal",()=>{const p=proposeInternalEngine({proposalId:"engine-01",title:"Data freshness verifier",problem:"Repeated stale-source failures.",sourceVersion:"sha:abc123",evidenceRefs:["e1","e2"],evidenceRegistry:[{ref:"e1",status:"VERIFIED",sourceVersion:"sha:abc123"},{ref:"e2",status:"VERIFIED",sourceVersion:"sha:abc123"}],capabilities:["Check source timestamp","Compare freshness threshold"],acceptanceCriteria:["Detect stale source","Report evidence","Never mutate source"]});assert.equal(p.status,"PROPOSED_FOR_REVIEW");assert.equal(p.controls.sourceMutationAuthorized,false);assert.equal(p.controls.productionDeploymentAuthorized,false);});
test("incomplete engine proposal remains incomplete and codegen disabled",()=>{const p=proposeInternalEngine({proposalId:"engine-02",title:"New engine",problem:"Recurring issue.",sourceVersion:"sha:abc123",evidenceRefs:["e1"],evidenceRegistry:[{ref:"e1",status:"VERIFIED",sourceVersion:"sha:abc123"}],capabilities:[],acceptanceCriteria:[]});assert.equal(p.status,"PROPOSAL_INCOMPLETE");assert.ok(p.missingRequirements.length>=3);assert.equal(p.controls.codeGenerationAuthorized,false);});

test("finding evidence must be registered and tied to the exact source version",()=>{
 const badRegistry=[...evidenceRegistry,{ref:"old-evidence",status:"VERIFIED",sourceVersion:"sha:old"}];
 const r=reviewStrategicArchitecture({...base,evidenceRegistry:badRegistry,findings:[{severity:"MEDIUM",title:"Unverified claim",rationale:"Evidence is from an old version.",evidenceRefs:["old-evidence"]}]});
 assert.equal(r.prioritizedActions[0].disposition,"HOLD_FOR_EVIDENCE_OR_REVIEW");
 assert.equal(r.prioritizedActions[0].evidenceStatus,"MISSING_OR_UNVERIFIED");
});

test("dependency evidence must be registered and current",()=>{
 const r=reviewStrategicArchitecture({...base,dependencies:[{id:"dep-old",status:"VERIFIED",versionVerified:true,evidenceRef:"unregistered"}]});
 assert.equal(r.status,"HOLD");
 assert.equal(r.dependencyGaps.length,1);
});

test("duplicate KPI identifiers are rejected",()=>{
 assert.throws(()=>reviewStrategicArchitecture({...base,objectives:[base.objectives[0],base.objectives[0]]}),{code:"DUPLICATE_OBJECTIVE"});
});

test("engine proposal cannot count unverified or stale evidence",()=>{
 const p=proposeInternalEngine({proposalId:"engine-03",title:"Evidence verifier",problem:"Recurring failures.",sourceVersion:"sha:abc123",evidenceRefs:["old1","old2"],evidenceRegistry:[{ref:"old1",status:"VERIFIED",sourceVersion:"sha:old"},{ref:"old2",status:"REPORTED",sourceVersion:"sha:abc123"}],capabilities:["Compare timestamps"],acceptanceCriteria:["Detect stale","Report source","No mutation"]});
 assert.equal(p.status,"PROPOSAL_INCOMPLETE");
 assert.equal(p.verifiedEvidenceRefs.length,0);
});

test("roadmap orders evidence holds before layer work and keeps production disabled",()=>{
 const report=reviewStrategicArchitecture({...base,layers:{...layers,execution:{status:"PARTIAL",evidenceRefs:["e-exec"]}},findings:[{severity:"MEDIUM",layer:"TACTICAL",title:"Owner missing",rationale:"Assign a responsible owner.",evidenceRefs:["e-kpi"]}]});
 const plan=buildLayeredImprovementRoadmap(report,{maxParallel:2});
 assert.equal(plan.status,"PROPOSED");
 assert.equal(plan.phases[0].phaseId,"P0_EVIDENCE_AND_HOLD");
 assert.equal(plan.gates.productionAuthorized,false);
 assert.deepEqual(plan.controls.actionsExecuted,[]);
});

test("roadmap holds when the review is on HOLD",()=>{
 const report=reviewStrategicArchitecture({...base,dependencies:[{id:"dep-bad",status:"UNKNOWN",versionVerified:false}]});
 const plan=buildLayeredImprovementRoadmap(report);
 assert.equal(plan.status,"HOLD");
 assert.equal(plan.gates.evidenceGate,"HOLD");
});

test("roadmap rejects malformed review reports",()=>{
 assert.throws(()=>buildLayeredImprovementRoadmap({reviewId:"x"}),{code:"INVALID_REVIEW_REPORT"});
});
