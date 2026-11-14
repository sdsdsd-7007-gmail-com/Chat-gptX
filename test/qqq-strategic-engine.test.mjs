import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateStrategicOptions, scoreStrategicRisk } from '../src/qqq-strategic-engine.mjs';
const base = {
 decisionId:'dec-001', objective:'Improve service reliability within approved resources',
 criteria:[{id:'impact',weight:50,direction:'benefit'},{id:'cost',weight:30,direction:'cost'},{id:'readiness',weight:20,direction:'benefit'}],
 evidence:[{id:'ev-1',source:'reviewed synthetic case',status:'verified'}],
 options:[
  {id:'a',name:'Option A',scores:{impact:90,cost:70,readiness:80},riskScore:20,approvalStatus:'approved'},
  {id:'b',name:'Option B',scores:{impact:70,cost:40,readiness:90},riskScore:10,approvalStatus:'approved'}
 ]
};
test('ranks alternatives, calculates weighted and risk-adjusted scores, but never authorizes execution',()=>{const r=evaluateStrategicOptions(base);assert.equal(r.recommendationStatus,'review-required');assert.equal(r.recommendedOptionId,'b');assert.deepEqual(r.rankedOptions.map(x=>x.id),['b','a']);assert.deepEqual(r.rankedOptions.map(x=>x.weightedScore),[71,70]);assert.deepEqual(r.rankedOptions.map(x=>x.riskAdjustedScore),[67.45,63]);assert.equal(r.executionAuthorized,false);});
test('blocks recommendation if evidence is provisional',()=>{const r=evaluateStrategicOptions({...base,evidence:[{id:'ev-1',source:'unverified',status:'provisional'}]});assert.equal(r.recommendedOptionId,null);assert.equal(r.recommendationStatus,'blocked-missing-verified-evidence');});
test('rejects invalid weights and incomplete option scores',()=>{assert.throws(()=>evaluateStrategicOptions({...base,criteria:[{id:'x',weight:0,direction:'benefit'},base.criteria[1]]}));assert.throws(()=>evaluateStrategicOptions({...base,options:[{...base.options[0],scores:{impact:1}},base.options[1]]}));});
test('scores risk with owner and mitigation',()=>{const r=scoreStrategicRisk({riskId:'r1',description:'Dependency outage',likelihood:4,impact:5,mitigationOwner:'platform-owner',mitigation:'Test recovery'});assert.equal(r.score,20);assert.equal(r.band,'critical');});
test('rejects invalid risk scale',()=>{assert.throws(()=>scoreStrategicRisk({riskId:'r2',description:'risk',likelihood:0,impact:3,mitigationOwner:'owner',mitigation:'action'}));});

test('rejects duplicate alternative identifiers',()=>{const duplicate={...base,options:[base.options[0],{...base.options[1],id:base.options[0].id}]};assert.throws(()=>evaluateStrategicOptions(duplicate),/option ids must be unique/);});
