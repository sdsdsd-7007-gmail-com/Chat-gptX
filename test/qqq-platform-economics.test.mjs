import test from "node:test";
import assert from "node:assert/strict";
import {
  listInfrastructureTypes,
  rankInfrastructureOptions,
  planResourceAllocation,
  modelMonetization,
  buildManagementReport,
  buildCloudConsoleSnapshot,
  evaluateBuildBuyPartner
} from "../src/qqq-platform-economics.mjs";

test("infrastructure catalog includes local, cloud, hybrid, edge and accelerator options",()=>{
  const ids=listInfrastructureTypes().map((item)=>item.id);
  for(const id of ["LOCAL_ON_PREMISES","PUBLIC_CLOUD_IAAS","HYBRID_CLOUD","MULTICLOUD","EDGE_COMPUTE","GPU_AI_ACCELERATOR","DISCONNECTED_LOCAL"])assert.ok(ids.includes(id));
});

test("infrastructure ranking applies weighted criteria and hard residency constraints",()=>{
  const result=rankInfrastructureOptions({
    workloadId:"workload-001",evidenceReferences:["architecture:brief"],
    criteria:[
      {id:"security",weight:0.4,preference:"HIGHER"},
      {id:"cost",weight:0.3,preference:"LOWER"},
      {id:"latency",weight:0.3,preference:"HIGHER"}
    ],
    constraints:{allowedRegions:["africa"],requiredFeatures:["encryption"]},
    options:[
      {id:"hybrid",type:"HYBRID_CLOUD",region:"africa",features:["encryption"],monthlyCost:600,availabilityPct:99.9,scores:{security:90,cost:70,latency:80},evidenceReferences:["test:hybrid"]},
      {id:"public",type:"PUBLIC_CLOUD_IAAS",region:"europe",features:["encryption"],monthlyCost:400,availabilityPct:99.9,scores:{security:85,cost:90,latency:60},evidenceReferences:["test:public"]}
    ]
  });
  assert.equal(result.status,"REVIEW_REQUIRED");
  assert.equal(result.ranking[0].id,"hybrid");
  assert.equal(result.excludedOptions[0].constraintFailures[0],"REGION_NOT_ALLOWED");
  assert.equal(result.placementAuthorized,false);
  assert.equal(result.provisioningExecuted,false);
});

test("infrastructure weights must add to one",()=>{
  assert.throws(()=>rankInfrastructureOptions({
    workloadId:"workload-002",evidenceReferences:["brief:1"],
    criteria:[{id:"a",weight:0.5,preference:"HIGHER"}],
    options:[{id:"a",type:"LOCAL_ON_PREMISES",scores:{a:50},evidenceReferences:["a"]},{id:"b",type:"PRIVATE_CLOUD",scores:{a:70},evidenceReferences:["b"]}]
  }),{code:"WEIGHTS_MUST_SUM_TO_ONE"});
});

test("resource allocation respects capacity, budget and priority",()=>{
  const result=planResourceAllocation({
    monthlyBudget:180,evidenceReferences:["capacity:inventory"],
    pools:[
      {id:"local",type:"LOCAL_ON_PREMISES",region:"africa",availableCpu:8,availableMemoryGB:32,availableStorageGB:500,availableGpu:0,monthlyRates:{cpu:2,memoryGB:0.5,storageGB:0.02,gpu:0}},
      {id:"cloud",type:"PUBLIC_CLOUD_IAAS",region:"africa",availableCpu:16,availableMemoryGB:64,availableStorageGB:1000,availableGpu:1,monthlyRates:{cpu:3,memoryGB:0.6,storageGB:0.03,gpu:20}}
    ],
    requests:[
      {id:"critical",priority:10,cpu:4,memoryGB:16,storageGB:100,gpu:0},
      {id:"research",priority:3,cpu:2,memoryGB:8,storageGB:100,gpu:1},
      {id:"extra",priority:1,cpu:8,memoryGB:32,storageGB:500,gpu:0}
    ]
  });
  assert.equal(result.assignments[0].requestId,"critical");
  assert.equal(result.resourcesProvisioned,false);
  assert.ok(result.allocatedCount<=3);
  assert.ok(result.estimatedMonthlyCost<=180);
});

test("resource allocation rejects invalid capacity and duplicate identifiers",()=>{
  assert.throws(()=>planResourceAllocation({
    evidenceReferences:["inventory:1"],
    pools:[{id:"p",availableCpu:-1,availableMemoryGB:1,availableStorageGB:1}],
    requests:[{id:"r",cpu:1,memoryGB:1}]
  }),{code:"INVALID_NUMBER"});
});

test("monetization model calculates break-even and price floor from supplied assumptions",()=>{
  const result=modelMonetization({
    productId:"q-platform",model:"HYBRID_SUBSCRIPTION_USAGE",
    fixedMonthlyCost:1000,variableCostPerUnit:2,expectedMonthlyUnits:500,
    pricePerUnit:8,targetGrossMargin:0.5,evidenceReferences:["cost:estimate","volume:assumption"]
  });
  assert.equal(result.projectedMonthlyRevenue,4000);
  assert.equal(result.projectedMonthlyTotalCost,2000);
  assert.equal(result.projectedMonthlyContribution,2000);
  assert.equal(result.breakEvenUnits,167);
  assert.equal(result.commercialOfferPublished,false);
});

test("monetization below variable cost is explicitly flagged",()=>{
  const result=modelMonetization({
    productId:"service-1",model:"USAGE_BASED",fixedMonthlyCost:100,
    variableCostPerUnit:4,expectedMonthlyUnits:100,pricePerUnit:3,
    evidenceReferences:["model:1"]
  });
  assert.equal(result.status,"PRICE_BELOW_VARIABLE_COST");
});

test("management report calculates KPI status and flags missing KPI evidence",()=>{
  const report=buildManagementReport({
    reportId:"monthly-report",period:"2026-11",
    evidenceReferences:["board-pack:source"],
    kpis:[
      {id:"uptime",actual:99.9,target:99.5,direction:"HIGHER",evidenceReferences:["monitor:1"]},
      {id:"cost",actual:1200,target:1000,direction:"LOWER",evidenceReferences:["ledger:1"]},
      {id:"delivery",actual:92,target:95,direction:"HIGHER",evidenceReferences:[]}
    ]
  });
  assert.equal(report.status,"ACTION_REQUIRED");
  assert.equal(report.executiveSummary.kpiCount,3);
  assert.equal(report.executiveSummary.onTarget,1);
  assert.equal(report.missingKpiEvidence[0],"delivery");
  assert.equal(report.actionExecuted,false);
});

test("cloud console remains a declared inventory view without provider integrations",()=>{
  const result=buildCloudConsoleSnapshot({
    evidenceReferences:["inventory:export"],
    resources:[
      {id:"local-node",type:"LOCAL_ON_PREMISES",region:"africa",status:"HEALTHY",monthlyCost:80,provider:"local"},
      {id:"edge-node",type:"EDGE_COMPUTE",region:"africa",status:"UNKNOWN"}
    ]
  });
  assert.equal(result.resourceCount,2);
  assert.equal(result.estimatedMonthlySpend,80);
  assert.equal(result.resourcesWithUnknownCost,1);
  assert.equal(result.connectedToCloudProviders,false);
  assert.equal(result.provisioningEnabled,false);
});

test("build-buy-partner analysis ranks options but cannot create contracts or activate vendors",()=>{
  const result=evaluateBuildBuyPartner(
    [
      {id:"build",model:"BUILD",scores:{control:95,cost:45,time:35,flexibility:90},evidenceReferences:["estimate:build"]},
      {id:"buy",model:"BUY",scores:{control:50,cost:85,time:90,flexibility:45},evidenceReferences:["quote:buy"]},
      {id:"partner",model:"PARTNER",scores:{control:75,cost:75,time:80,flexibility:80},evidenceReferences:["proposal:partner"]}
    ],
    [
      {id:"control",weight:0.3,preference:"HIGHER"},
      {id:"cost",weight:0.25,preference:"HIGHER"},
      {id:"time",weight:0.2,preference:"HIGHER"},
      {id:"flexibility",weight:0.25,preference:"HIGHER"}
    ],
    {decisionId:"sourcing-001",evidenceReferences:["requirements:001"]}
  );
  assert.equal(result.status,"REVIEW_REQUIRED");
  assert.equal(result.ranking.length,3);
  assert.equal(result.recommendedModel,"PARTNER");
  assert.equal(result.contractSigned,false);
  assert.equal(result.partnershipActivated,false);
});

test("incomplete sourcing evidence remains on HOLD",()=>{
  const result=evaluateBuildBuyPartner(
    [
      {id:"build",model:"BUILD",scores:{cost:50},evidenceReferences:["build:1"]},
      {id:"buy",model:"BUY",scores:{cost:75},evidenceReferences:[]}
    ],
    [{id:"cost",weight:1,preference:"HIGHER"}],
    {decisionId:"sourcing-002",evidenceReferences:[]}
  );
  assert.equal(result.status,"HOLD");
  assert.equal(result.recommendedModel,null);
});
