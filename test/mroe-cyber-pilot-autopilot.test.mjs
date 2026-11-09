import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runMroeCyberPilotCycle,
  MROE_CYBER_PILOT_MODULES,
  MROE_CYBER_PILOT_REQUIRED_OUTPUTS
} from '../src/mroe-cyber-pilot-autopilot.mjs';

const registeredEvidenceReferences = Array.from({ length: 40 }, (_, index) => `evidence:${index + 1}`);

function completeModule(definition, offset) {
  const outputs = {};
  MROE_CYBER_PILOT_REQUIRED_OUTPUTS.forEach((key, index) => {
    outputs[key] = [registeredEvidenceReferences[offset + index]];
  });
  return {
    lessonStatus: 'completed',
    lessonDurationMinutes: definition.durationMinutes,
    outputs,
    knowledgeCheck: {
      scorePercent: 90,
      criticalMisconceptions: []
    }
  };
}

function validCycle(overrides = {}) {
  return {
    cycleId: 'mroe-cyber-cycle-001',
    createdAtUtc: '2026-11-09T09:00:00Z',
    registeredEvidenceReferences,
    modules: Object.fromEntries(MROE_CYBER_PILOT_MODULES.map((definition, index) => [
      definition.id,
      completeModule(definition, index * MROE_CYBER_PILOT_REQUIRED_OUTPUTS.length)
    ])),
    ...overrides
  };
}

test('all four complete modules become READY_FOR_REVIEW, not approved or deployed', () => {
  const result = runMroeCyberPilotCycle(validCycle());
  assert.equal(result.state, 'READY_FOR_REVIEW');
  assert.equal(result.summary.totalModules, 4);
  assert.equal(result.summary.readyForReview, 4);
  assert.equal(result.authority.mode, 'ASSESSMENT_ONLY');
  assert.equal(result.authority.externalActionsExecuted, false);
  assert.equal(result.authority.permissionsChanged, false);
  assert.equal(result.authority.deploymentAuthorized, false);
  assert.ok(result.moduleResults.every((item) => item.independentReview === 'PENDING'));
});

test('missing module records remain UNKNOWN and do not count as complete', () => {
  const result = runMroeCyberPilotCycle({
    cycleId: 'cycle-unknown',
    createdAtUtc: '2026-11-09T09:00:00Z',
    registeredEvidenceReferences,
    modules: {}
  });
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.summary.unknown, 4);
  assert.equal(result.summary.readyForReview, 0);
});

test('invalid cycle timestamp blocks assessment', () => {
  const result = runMroeCyberPilotCycle(validCycle({ createdAtUtc: '2026-02-30T09:00:00Z' }));
  assert.equal(result.state, 'BLOCKED');
});

test('lesson duration mismatch blocks that module', () => {
  const input = validCycle();
  input.modules['CYBER-01'].lessonDurationMinutes = 16;
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.moduleResults[0].state, 'BLOCKED');
});

test('unregistered evidence references block the module', () => {
  const input = validCycle();
  input.modules['CYBER-02'].outputs.architectureMap = ['evidence:not-registered'];
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[1].state, 'BLOCKED');
  assert.equal(result.state, 'BLOCKED');
});

test('missing outputs are routed to evidence completion', () => {
  const input = validCycle();
  delete input.modules['CYBER-03'].outputs.riskRegister;
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[2].state, 'NEEDS_EVIDENCE');
  assert.equal(result.state, 'INVESTIGATE');
  assert.ok(result.recommendations[2].missingItems.includes('riskRegister'));
});

test('scores below 80 percent require reassessment', () => {
  const input = validCycle();
  input.modules['CYBER-04'].knowledgeCheck.scorePercent = 79;
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[3].state, 'REASSESS');
  assert.equal(result.state, 'INVESTIGATE');
});

test('critical misconceptions require remediation even when score is high', () => {
  const input = validCycle();
  input.modules['CYBER-01'].knowledgeCheck.criticalMisconceptions = ['internal network implies trust'];
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[0].state, 'REASSESS');
});

test('malformed critical misconception entries require evidence instead of passing', () => {
  const input = validCycle();
  input.modules['CYBER-01'].knowledgeCheck.criticalMisconceptions = [{ topic: 'x' }];
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[0].state, 'NEEDS_EVIDENCE');
  assert.notEqual(result.moduleResults[0].state, 'READY_FOR_REVIEW');
  assert.equal(result.authority.productionState, 'HOLD');
});

test('missing cycleId returns BLOCKED instead of throwing', () => {
  const input = validCycle();
  delete input.cycleId;
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.cycleId, null);
  assert.equal(result.authority.productionState, 'HOLD');
});

test('non-string cycleId returns BLOCKED instead of throwing', () => {
  for (const cycleId of [null, 123]) {
    const result = runMroeCyberPilotCycle(validCycle({ cycleId }));
    assert.equal(result.state, 'BLOCKED');
    assert.equal(result.cycleId, null);
    assert.equal(result.authority.productionState, 'HOLD');
  }
});

test('partial and not-started lessons remain distinguishable', () => {
  const input = validCycle();
  input.modules['CYBER-01'] = { lessonStatus: 'not_started' };
  input.modules['CYBER-02'] = { lessonStatus: 'in_progress', lessonDurationMinutes: 37 };
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.moduleResults[0].state, 'NOT_STARTED');
  assert.equal(result.moduleResults[1].state, 'PARTIAL');
  assert.equal(result.summary.notStarted, 1);
  assert.equal(result.summary.inProgress, 1);
  assert.equal(result.state, 'IN_PROGRESS');
});

test('unknown module identifiers block the cycle rather than being silently ignored', () => {
  const input = validCycle();
  input.modules.CYBER_05 = { lessonStatus: 'completed' };
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'BLOCKED');
});

test('the assessment function does not mutate its input', () => {
  const input = validCycle();
  const before = structuredClone(input);
  runMroeCyberPilotCycle(input);
  assert.deepEqual(input, before);
});

test('invalid envelope and absent evidence register fail closed', () => {
  const result = runMroeCyberPilotCycle({
    cycleId: '',
    createdAtUtc: 'not-a-date',
    registeredEvidenceReferences: [],
    modules: {}
  });
  assert.equal(result.state, 'BLOCKED');
  assert.ok(result.authority.productionState === 'HOLD');
});

test('all explicitly not-started modules produce NOT_STARTED, not UNKNOWN', () => {
  const input = validCycle({
    modules: Object.fromEntries(MROE_CYBER_PILOT_MODULES.map((definition) => [
      definition.id,
      { lessonStatus: 'not_started' }
    ]))
  });
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'NOT_STARTED');
  assert.equal(result.summary.notStarted, 4);
  assert.equal(result.summary.unknown, 0);
});

test('an empty evidence register is valid for a clean not-started pilot cycle', () => {
  const input = validCycle({
    registeredEvidenceReferences: [],
    modules: Object.fromEntries(MROE_CYBER_PILOT_MODULES.map((definition) => [
      definition.id,
      { lessonStatus: 'not_started' }
    ]))
  });
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'NOT_STARTED');
  assert.equal(result.summary.notStarted, 4);
  assert.equal(result.summary.blocked, 0);
});

test('a malformed evidence registry is blocked when supplied', () => {
  const result = runMroeCyberPilotCycle(validCycle({
    registeredEvidenceReferences: 'evidence:1'
  }));
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.authority.productionState, 'HOLD');
});

test('non-string output references are not silently discarded', () => {
  const input = validCycle();
  input.modules['CYBER-02'].outputs.learningSummary = [
    registeredEvidenceReferences[0],
    { reference: 'untrusted' }
  ];
  const result = runMroeCyberPilotCycle(input);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.moduleResults[1].state, 'BLOCKED');
});

test('explicitly malformed outputs containers are blocked instead of treated as missing', () => {
  for (const outputs of [null, 'not-an-object', []]) {
    const input = validCycle();
    input.modules['CYBER-01'].lessonStatus = 'not_started';
    input.modules['CYBER-01'].outputs = outputs;
    const result = runMroeCyberPilotCycle(input);
    assert.equal(result.moduleResults[0].state, 'BLOCKED');
    assert.equal(result.state, 'BLOCKED');
    assert.equal(result.authority.productionState, 'HOLD');
  }
});
