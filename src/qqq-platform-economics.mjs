const INFRA_TYPES = Object.freeze([
  "LOCAL_ON_PREMISES","COLOCATION_BARE_METAL","PRIVATE_CLOUD","PUBLIC_CLOUD_IAAS",
  "MANAGED_PAAS","SERVERLESS","CONTAINER_PLATFORM","HYBRID_CLOUD","MULTICLOUD",
  "EDGE_COMPUTE","CDN_DISTRIBUTED_EDGE","GPU_AI_ACCELERATOR","HPC_BATCH",
  "SOVEREIGN_OR_REGIONAL_CLOUD","DISCONNECTED_LOCAL"
]);
const PRICING_MODELS = new Set([
  "SUBSCRIPTION","USAGE_BASED","TIERED","HYBRID_SUBSCRIPTION_USAGE",
  "ENTERPRISE_LICENSE","MANAGED_SERVICE","PARTNER_RESELLER","MARKETPLACE_REVENUE_SHARE"
]);
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;

function fail(code,message){const error=new Error(message);error.code=code;return error;}
function isRecord(value){if(value===null||typeof value!=="object"||Array.isArray(value))return false;const p=Object.getPrototypeOf(value);return p===Object.prototype||p===null;}
function safeId(value,field){if(typeof value!=="string"||!ID.test(value))throw fail("INVALID_IDENTIFIER",field+" must be a safe identifier.");return value;}
function finite(value,field,min=0){if(!Number.isFinite(value)||value<min)throw fail("INVALID_NUMBER",field+" must be finite and not below "+min+".");return value;}
function evidenceRefs(value,field){const refs=Array.isArray(value)?value.filter((item)=>typeof item==="string"&&item.trim()):[];if(!refs.length)throw fail("EVIDENCE_REQUIRED",field+" requires evidence references.");return Object.freeze(refs);}
function validTime(value){if(typeof value!=="string"||!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?Z$/.test(value))return null;const t=Date.parse(value);return Number.isFinite(t)?t:null;}

export function listInfrastructureTypes(){
  return INFRA_TYPES.map((id)=>Object.freeze({id,selectionRequiresWorkloadFit:true}));
}

/** Provider-neutral comparison of candidate deployment patterns; no provisioning is performed. */
export function rankInfrastructureOptions(input){
  if(!isRecord(input))throw new TypeError("input must be an object.");
  const workloadId=safeId(input.workloadId,"workloadId");
  const evidence=evidenceRefs(input.evidenceReferences,"workload review");
  if(!Array.isArray(input.criteria)||!input.criteria.length||input.criteria.length>24)throw fail("CRITERIA_REQUIRED","A bounded criteria list is required.");
  let weightSum=0;const criterionIds=new Set();
  for(const c of input.criteria){
    if(!isRecord(c))throw fail("INVALID_CRITERION","Each criterion must be an object.");
    safeId(c.id,"criterion id");
    if(criterionIds.has(c.id))throw fail("DUPLICATE_CRITERION","Criterion IDs must be unique.");
    criterionIds.add(c.id);
    if(!Number.isFinite(c.weight)||c.weight<=0||!["HIGHER","LOWER"].includes(c.preference))throw fail("INVALID_CRITERION","Each criterion requires a positive weight and preference.");
    weightSum+=c.weight;
  }
  if(Math.abs(weightSum-1)>0.0001)throw fail("WEIGHTS_MUST_SUM_TO_ONE","Criterion weights must sum to 1.");
  if(!Array.isArray(input.options)||input.options.length<2||input.options.length>64)throw fail("OPTIONS_REQUIRED","Provide 2 to 64 infrastructure options.");
  const constraints=isRecord(input.constraints)?input.constraints:{};
  const optionIds=new Set();
  const assessed=input.options.map((option)=>{
    if(!isRecord(option))throw fail("INVALID_OPTION","Each infrastructure option must be an object.");
    const id=safeId(option.id,"option id");
    if(optionIds.has(id))throw fail("DUPLICATE_OPTION","Option IDs must be unique.");
    optionIds.add(id);
    if(!INFRA_TYPES.includes(option.type))throw fail("UNKNOWN_INFRASTRUCTURE_TYPE","Infrastructure type is not in the registered catalog.");
    const refs=Array.isArray(option.evidenceReferences)?option.evidenceReferences.filter((x)=>typeof x==="string"&&x.trim()):[];
    const scores=isRecord(option.scores)?option.scores:{};
    const missing=input.criteria.filter((c)=>!Number.isFinite(scores[c.id])||scores[c.id]<0||scores[c.id]>100).map((c)=>c.id);
    const failures=[];
    if(!refs.length)failures.push("OPTION_EVIDENCE_MISSING");
    if(Array.isArray(constraints.allowedRegions)&&!constraints.allowedRegions.includes(option.region))failures.push("REGION_NOT_ALLOWED");
    if(Array.isArray(constraints.requiredFeatures)){
      const features=Array.isArray(option.features)?option.features:[];
      if(constraints.requiredFeatures.some((feature)=>!features.includes(feature)))failures.push("REQUIRED_FEATURE_MISSING");
    }
    if(Number.isFinite(constraints.maxMonthlyCost)&&(!Number.isFinite(option.monthlyCost)||option.monthlyCost>constraints.maxMonthlyCost))failures.push("MONTHLY_COST_LIMIT");
    if(Number.isFinite(constraints.minAvailabilityPct)&&(!Number.isFinite(option.availabilityPct)||option.availabilityPct<constraints.minAvailabilityPct))failures.push("AVAILABILITY_REQUIREMENT");
    const score=missing.length||failures.length?null:Number(input.criteria.reduce((sum,c)=>{
      const value=c.preference==="HIGHER"?scores[c.id]:100-scores[c.id];
      return sum+value*c.weight;
    },0).toFixed(2));
    return {
      id,type:option.type,region:option.region??null,monthlyCost:option.monthlyCost??null,
      availabilityPct:option.availabilityPct??null,score,missingCriteria:Object.freeze(missing),
      constraintFailures:Object.freeze(failures),evidenceReferences:Object.freeze(refs),
      status:score===null?"HOLD":"SCORED_FOR_REVIEW"
    };
  });
  const ranked=assessed.filter((item)=>item.score!==null).sort((a,b)=>b.score-a.score);
  return Object.freeze({
    workloadId,status:ranked.length?"REVIEW_REQUIRED":"HOLD",
    infrastructureTypesConsidered:Object.freeze([...new Set(assessed.map((item)=>item.type))]),
    ranking:Object.freeze(ranked.map((item,index)=>Object.freeze({...item,rank:index+1}))),
    excludedOptions:Object.freeze(assessed.filter((item)=>item.score===null)),
    evidenceReferences:evidence,placementAuthorized:false,provisioningExecuted:false,migrationExecuted:false,
    recommendation:ranked.length?"REVIEW_COST_SECURITY_RESIDENCY_RELIABILITY_AND_PERFORMANCE_BEFORE_PLACEMENT":"COLLECT_MISSING_EVIDENCE_AND_SATISFY_HARD_CONSTRAINTS"
  });
}

/** Greedy, explainable allocation proposal with capacity/budget constraints; no cloud resources are created. */
export function planResourceAllocation(input){
  if(!isRecord(input)||!Array.isArray(input.requests)||!Array.isArray(input.pools))throw new TypeError("input requires requests and pools arrays.");
  if(!input.requests.length||!input.pools.length||input.requests.length>256||input.pools.length>128)throw fail("ALLOCATION_BOUNDS","Provide bounded non-empty requests and pools.");
  const evidence=evidenceRefs(input.evidenceReferences,"resource allocation");
  const budget=input.monthlyBudget===undefined?Infinity:finite(input.monthlyBudget,"monthlyBudget");
  const poolIds=new Set();
  const pools=input.pools.map((pool)=>{
    if(!isRecord(pool))throw fail("INVALID_POOL","Each pool must be an object.");
    const id=safeId(pool.id,"pool id");
    if(poolIds.has(id))throw fail("DUPLICATE_POOL","Pool IDs must be unique.");
    poolIds.add(id);
    const capacity={
      cpu:finite(pool.availableCpu,"availableCpu"),
      memoryGB:finite(pool.availableMemoryGB,"availableMemoryGB"),
      storageGB:finite(pool.availableStorageGB,"availableStorageGB"),
      gpu:finite(pool.availableGpu??0,"availableGpu")
    };
    const rates=isRecord(pool.monthlyRates)?pool.monthlyRates:{};
    const unitRates={
      cpu:finite(rates.cpu??0,"cpu monthly rate"),
      memoryGB:finite(rates.memoryGB??0,"memory monthly rate"),
      storageGB:finite(rates.storageGB??0,"storage monthly rate"),
      gpu:finite(rates.gpu??0,"gpu monthly rate")
    };
    return {id,type:pool.type??"UNSPECIFIED",region:pool.region??null,capacity,unitRates};
  });
  const requestIds=new Set();
  const requests=[...input.requests].map((request)=>{
    if(!isRecord(request))throw fail("INVALID_REQUEST","Each request must be an object.");
    const id=safeId(request.id,"request id");
    if(requestIds.has(id))throw fail("DUPLICATE_REQUEST","Request IDs must be unique.");
    requestIds.add(id);
    return {
      id,priority:finite(request.priority??0,"priority"),
      demand:{
        cpu:finite(request.cpu,"requested cpu",0.000001),
        memoryGB:finite(request.memoryGB,"requested memoryGB",0.000001),
        storageGB:finite(request.storageGB??0,"requested storageGB"),
        gpu:finite(request.gpu??0,"requested gpu")
      },
      allowedRegions:Array.isArray(request.allowedRegions)?request.allowedRegions:null,
      requiredPoolTypes:Array.isArray(request.requiredPoolTypes)?request.requiredPoolTypes:null
    };
  }).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
  let allocatedCost=0;
  const assignments=[];const unallocated=[];
  for(const request of requests){
    const eligible=pools.filter((pool)=>{
      if(request.allowedRegions&&!request.allowedRegions.includes(pool.region))return false;
      if(request.requiredPoolTypes&&!request.requiredPoolTypes.includes(pool.type))return false;
      return Object.keys(request.demand).every((key)=>pool.capacity[key]>=request.demand[key]);
    }).map((pool)=>{
      const incrementalCost=Object.keys(request.demand).reduce((sum,key)=>sum+request.demand[key]*pool.unitRates[key],0);
      return {pool,incrementalCost};
    }).filter((candidate)=>allocatedCost+candidate.incrementalCost<=budget)
      .sort((a,b)=>a.incrementalCost-b.incrementalCost||a.pool.id.localeCompare(b.pool.id));
    if(!eligible.length){
      unallocated.push(Object.freeze({requestId:request.id,reason:"NO_ELIGIBLE_CAPACITY_OR_BUDGET"}));
      continue;
    }
    const chosen=eligible[0];
    for(const key of Object.keys(request.demand))chosen.pool.capacity[key]-=request.demand[key];
    allocatedCost+=chosen.incrementalCost;
    assignments.push(Object.freeze({
      requestId:request.id,poolId:chosen.pool.id,poolType:chosen.pool.type,
      region:chosen.pool.region,demand:Object.freeze({...request.demand}),
      estimatedIncrementalMonthlyCost:Number(chosen.incrementalCost.toFixed(4))
    }));
  }
  const totalRequests=requests.length;
  return Object.freeze({
    status:unallocated.length?"PARTIAL_ALLOCATION":"ALLOCATION_PROPOSAL_READY",
    totalRequests,allocatedCount:assignments.length,unallocatedCount:unallocated.length,
    assignments:Object.freeze(assignments),unallocated:Object.freeze(unallocated),
    estimatedMonthlyCost:Number(allocatedCost.toFixed(4)),
    monthlyBudget:Number.isFinite(budget)?budget:null,
    remainingBudget:Number.isFinite(budget)?Number((budget-allocatedCost).toFixed(4)):null,
    remainingCapacity:Object.freeze(pools.map((pool)=>Object.freeze({id:pool.id,type:pool.type,region:pool.region,capacity:Object.freeze({...pool.capacity})}))),
    evidenceReferences:evidence,resourcesProvisioned:false,purchasesMade:false,
    recommendation:unallocated.length?"REVIEW_UNALLOCATED_REQUESTS_AND_CAPACITY_OPTIONS":"REVIEW_CAPACITY_COST_AND_SLO_BEFORE_RESERVATION"
  });
}

/** Evidence-backed BUILD / BUY / PARTNER comparison. It produces a review ranking only. */
export function evaluateBuildBuyPartner(options, criteria, context = {}) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 12) {
    throw fail("SOURCING_OPTIONS_REQUIRED", "Provide 2 to 12 build/buy/partner options.");
  }
  if (!Array.isArray(criteria) || !criteria.length || criteria.length > 24) {
    throw fail("SOURCING_CRITERIA_REQUIRED", "Provide a bounded criteria list.");
  }
  let weightSum = 0;
  const criterionIds = new Set();
  for (const criterion of criteria) {
    if (!isRecord(criterion)) throw fail("INVALID_CRITERION", "Each sourcing criterion must be an object.");
    safeId(criterion.id, "criterion id");
    if (criterionIds.has(criterion.id)) throw fail("DUPLICATE_CRITERION", "Criterion IDs must be unique.");
    criterionIds.add(criterion.id);
    if (!Number.isFinite(criterion.weight) || criterion.weight <= 0 ||
        !["HIGHER", "LOWER"].includes(criterion.preference)) {
      throw fail("INVALID_CRITERION", "Criterion weights and preferences are invalid.");
    }
    weightSum += criterion.weight;
  }
  if (Math.abs(weightSum - 1) > 0.0001) throw fail("WEIGHTS_MUST_SUM_TO_ONE", "Sourcing weights must sum to 1.");
  const seen = new Set();
  const assessed = options.map((option) => {
    if (!isRecord(option)) throw fail("INVALID_OPTION", "Each sourcing option must be an object.");
    const id = safeId(option.id, "sourcing option id");
    if (seen.has(id)) throw fail("DUPLICATE_OPTION", "Sourcing option IDs must be unique.");
    seen.add(id);
    if (!["BUILD", "BUY", "PARTNER"].includes(option.model)) throw fail("INVALID_SOURCING_MODEL", "Model must be BUILD, BUY or PARTNER.");
    const refs = Array.isArray(option.evidenceReferences)
      ? option.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim()) : [];
    const scores = isRecord(option.scores) ? option.scores : {};
    const missing = criteria.filter((c) =>
      !Number.isFinite(scores[c.id]) || scores[c.id] < 0 || scores[c.id] > 100
    ).map((c) => c.id);
    const score = missing.length || !refs.length ? null : Number(criteria.reduce((sum, c) => {
      const normalized = c.preference === "HIGHER" ? scores[c.id] : 100 - scores[c.id];
      return sum + normalized * c.weight;
    }, 0).toFixed(2));
    return Object.freeze({
      id, model: option.model,
      estimatedOneTimeCost: Number.isFinite(option.estimatedOneTimeCost) ? option.estimatedOneTimeCost : null,
      estimatedMonthlyCost: Number.isFinite(option.estimatedMonthlyCost) ? option.estimatedMonthlyCost : null,
      score, missingCriteria: Object.freeze(missing),
      evidenceReferences: Object.freeze(refs),
      status: score === null ? "HOLD" : "SCORED_FOR_REVIEW"
    });
  });
  const ranked = assessed.filter((item) => item.score !== null).sort((a, b) => b.score - a.score);
  const contextRefs = Array.isArray(context.evidenceReferences)
    ? context.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim()) : [];
  return Object.freeze({
    decisionId: typeof context.decisionId === "string" && ID.test(context.decisionId)
      ? context.decisionId : "sourcing-decision-unassigned",
    status: ranked.length === options.length && contextRefs.length ? "REVIEW_REQUIRED" : "HOLD",
    ranking: Object.freeze(ranked.map((item, index) => Object.freeze({ ...item, rank: index + 1 }))),
    incompleteOptions: Object.freeze(assessed.filter((item) => item.score === null)),
    evidenceReferences: Object.freeze(contextRefs),
    recommendedModel: ranked.length === options.length && contextRefs.length ? (ranked[0]?.model ?? null) : null,
    recommendation: ranked.length === options.length && contextRefs.length
      ? "REVIEW_TOTAL_LIFECYCLE_COST_DATA_CONTROL_LOCK_IN_AND_EXIT_PLAN"
      : "COLLECT_MISSING_OPTION_AND_DECISION_EVIDENCE",
    contractSigned: false,
    sourceCodeBuilt: false,
    vendorPurchased: false,
    partnershipActivated: false
  });
}

/** Models scenarios from explicit cost/volume inputs; does not guarantee sales or profit. */
export function modelMonetization(input){
  if(!isRecord(input))throw new TypeError("input must be an object.");
  const productId=safeId(input.productId,"productId");
  if(!PRICING_MODELS.has(input.model))throw fail("UNKNOWN_PRICING_MODEL","Pricing model is not supported by the scenario engine.");
  const refs=evidenceRefs(input.evidenceReferences,"monetization model");
  const fixed=finite(input.fixedMonthlyCost,"fixedMonthlyCost");
  const variable=finite(input.variableCostPerUnit,"variableCostPerUnit");
  const units=finite(input.expectedMonthlyUnits,"expectedMonthlyUnits",0.000001);
  const price=finite(input.pricePerUnit,"pricePerUnit");
  const targetMargin=input.targetGrossMargin??0.5;
  if(!Number.isFinite(targetMargin)||targetMargin<0||targetMargin>=1)throw fail("INVALID_TARGET_MARGIN","targetGrossMargin must be in [0,1).");
  const revenue=price*units;
  const variableCost=variable*units;
  const totalCost=fixed+variableCost;
  const operatingContribution=revenue-totalCost;
  const contributionPerUnit=price-variable;
  const margin=revenue>0?operatingContribution/revenue:null;
  const breakEvenUnits=contributionPerUnit>0?Math.ceil(fixed/contributionPerUnit):null;
  const fullyLoadedPriceFloor=(variable+fixed/units)/(1-targetMargin);
  const result=Object.freeze({
    productId,model:input.model,expectedMonthlyUnits:units,pricePerUnit:price,
    projectedMonthlyRevenue:Number(revenue.toFixed(2)),
    projectedMonthlyFixedCost:Number(fixed.toFixed(2)),
    projectedMonthlyVariableCost:Number(variableCost.toFixed(2)),
    projectedMonthlyTotalCost:Number(totalCost.toFixed(2)),
    projectedMonthlyContribution:Number(operatingContribution.toFixed(2)),
    contributionPerUnit:Number(contributionPerUnit.toFixed(4)),
    projectedOperatingMargin:margin===null?null:Number(margin.toFixed(4)),
    breakEvenUnits:breakEvenUnits,
    fullyLoadedPriceFloor:Number(fullyLoadedPriceFloor.toFixed(4)),
    targetGrossMargin:targetMargin,
    status:contributionPerUnit<=0?"PRICE_BELOW_VARIABLE_COST":operatingContribution<0?"SCENARIO_BELOW_BREAK_EVEN":"SCENARIO_POSITIVE_AT_ASSUMED_VOLUME",
    assumptions:Object.freeze({
      demandAndVolumeAreUserSupplied:true,pricingIsIllustrative:true,
      excludesTaxAndFinancingUnlessIncludedInCostInputs:true,
      excludesCustomerAcquisitionAndChurnUnlessIncludedInCostInputs:true
    }),
    evidenceReferences:refs,commercialOfferPublished:false,contractCreated:false
  });
  return result;
}

/** Generates an evidence-backed management report from supplied KPI observations only. */
export function buildManagementReport(input){
  if(!isRecord(input))throw new TypeError("input must be an object.");
  const reportId=safeId(input.reportId,"reportId");
  const period=typeof input.period==="string"&&input.period.trim()?input.period.trim():null;
  if(!period)throw fail("REPORT_PERIOD_REQUIRED","A reporting period is required.");
  const refs=evidenceRefs(input.evidenceReferences,"management report");
  if(!Array.isArray(input.kpis)||!input.kpis.length||input.kpis.length>256)throw fail("KPI_LIST_REQUIRED","A bounded non-empty KPI list is required.");
  const ids=new Set();
  const kpis=input.kpis.map((kpi)=>{
    if(!isRecord(kpi))throw fail("INVALID_KPI","Each KPI must be an object.");
    const id=safeId(kpi.id,"KPI id");
    if(ids.has(id))throw fail("DUPLICATE_KPI","KPI IDs must be unique.");
    ids.add(id);
    if(!Number.isFinite(kpi.actual)||!Number.isFinite(kpi.target)||!["HIGHER","LOWER"].includes(kpi.direction))throw fail("INVALID_KPI_VALUE","KPI requires actual, target and direction.");
    const threshold=Number.isFinite(kpi.tolerance)?Math.max(0,kpi.tolerance):0;
    const pass=kpi.direction==="HIGHER"?kpi.actual+threshold>=kpi.target:kpi.actual-threshold<=kpi.target;
    const variance=kpi.actual-kpi.target;
    const status=pass?"ON_TARGET":kpi.direction==="HIGHER"?(kpi.actual>=kpi.target*0.9?"WATCH":"OFF_TRACK"):(kpi.actual<=kpi.target*1.1?"WATCH":"OFF_TRACK");
    const kpiRefs=Array.isArray(kpi.evidenceReferences)?kpi.evidenceReferences.filter((r)=>typeof r==="string"&&r.trim()):[];
    return Object.freeze({
      id,name:typeof kpi.name==="string"?kpi.name.slice(0,160):id,
      unit:typeof kpi.unit==="string"?kpi.unit.slice(0,32):null,
      actual:kpi.actual,target:kpi.target,direction:kpi.direction,variance:Number(variance.toFixed(4)),
      status,evidenceReferences:Object.freeze(kpiRefs)
    });
  });
  const onTarget=kpis.filter((kpi)=>kpi.status==="ON_TARGET").length;
  const watch=kpis.filter((kpi)=>kpi.status==="WATCH").length;
  const offTrack=kpis.filter((kpi)=>kpi.status==="OFF_TRACK").length;
  const evidenceMissing=kpis.filter((kpi)=>!kpi.evidenceReferences.length).map((kpi)=>kpi.id);
  return Object.freeze({
    reportId,period,generatedAtUtc:input.generatedAtUtc??null,
    status:offTrack?"ACTION_REQUIRED":evidenceMissing.length?"DEGRADED":"REVIEW_REQUIRED",
    executiveSummary:Object.freeze({
      kpiCount:kpis.length,onTarget,watch,offTrack,evidenceMissingCount:evidenceMissing.length,
      message:offTrack?"Some KPIs are off track and require owner review.":watch?"Some KPIs need monitoring.":"KPI results are within their declared targets; review evidence before decisions."
    }),
    kpis:Object.freeze(kpis),
    missingKpiEvidence:Object.freeze(evidenceMissing),
    reportEvidenceReferences:refs,
    insights:Object.freeze([
      ...(offTrack?["PRIORITIZE_OFF_TRACK_KPIS_AND_ASSIGN_OWNERS"]:[]),
      ...(watch?["MONITOR_KPIS_NEAR_TOLERANCE"]:[]),
      ...(evidenceMissing.length?["COMPLETE_KPI_EVIDENCE_REFERENCES"]:[]),
      "REVIEW_CAUSAL_DRIVERS_BEFORE_ATTRIBUTING_VARIANCE"
    ]),
    recommendations:Object.freeze([
      "CONFIRM_METRIC_DEFINITIONS_AND_DENOMINATORS",
      "REVIEW_TRENDS_AND_SEGMENT_BREAKDOWNS",
      "ASSIGN_ACCOUNTABLE_OWNERS",
      "RECORD_DECISIONS_AND_NEXT_REVIEW_DATE"
    ]),
    actionExecuted:false,
    audience:"MANAGEMENT_REVIEW"
  });
}

/** Unified console view over explicitly provided inventory records; no cloud APIs are called. */
export function buildCloudConsoleSnapshot(input){
  if(!isRecord(input)||!Array.isArray(input.resources))throw new TypeError("input.resources is required.");
  if(input.resources.length>512)throw fail("RESOURCE_LIMIT","At most 512 resource inventory records are allowed.");
  const refs=evidenceRefs(input.evidenceReferences,"cloud console inventory");
  const ids=new Set();
  const resources=input.resources.map((resource)=>{
    if(!isRecord(resource))throw fail("INVALID_RESOURCE","Each resource must be an object.");
    const id=safeId(resource.id,"resource id");
    if(ids.has(id))throw fail("DUPLICATE_RESOURCE","Resource IDs must be unique.");
    ids.add(id);
    if(!INFRA_TYPES.includes(resource.type))throw fail("UNKNOWN_INFRASTRUCTURE_TYPE","Unknown infrastructure type.");
    const spend=resource.monthlyCost===undefined?null:finite(resource.monthlyCost,"resource monthlyCost");
    const status=["HEALTHY","DEGRADED","FAILED","UNKNOWN","STALE"].includes(resource.status)?resource.status:"UNKNOWN";
    return Object.freeze({
      id,type:resource.type,region:resource.region??null,
      provider:typeof resource.provider==="string"?resource.provider.slice(0,80):null,
      status,monthlyCost:spend,ownerId:resource.ownerId??null,
      sourceReference:resource.sourceReference??null
    });
  });
  const spend=resources.reduce((sum,item)=>sum+(item.monthlyCost??0),0);
  const unknownSpendCount=resources.filter((item)=>item.monthlyCost===null).length;
  const statuses={};
  for(const status of ["HEALTHY","DEGRADED","FAILED","UNKNOWN","STALE"])statuses[status]=resources.filter((item)=>item.status===status).length;
  return Object.freeze({
    consoleMode:"DECLARED_INVENTORY_SNAPSHOT",
    status:statuses.FAILED||statuses.STALE||statuses.UNKNOWN?"ATTENTION_REQUIRED":"REVIEW_REQUIRED",
    resourceCount:resources.length,
    resources:Object.freeze(resources),
    statusCounts:Object.freeze(statuses),
    estimatedMonthlySpend:Number(spend.toFixed(2)),
    resourcesWithUnknownCost:unknownSpendCount,
    evidenceReferences:refs,
    connectedToCloudProviders:false,
    provisioningEnabled:false,
    automaticScalingEnabled:false,
    recommendations:Object.freeze([
      ...(statuses.UNKNOWN?["VERIFY_UNKNOWN_RESOURCE_HEALTH"]:[]),
      ...(statuses.STALE?["REFRESH_STALE_RESOURCE_OBSERVATIONS"]:[]),
      ...(statuses.FAILED?["REQUEST_OWNER_REVIEW_AND_RECOVERY_PLAN"]:[]),
      ...(unknownSpendCount?["COMPLETE_RESOURCE_COST_ALLOCATION"]:[])
    ])
  });
}
