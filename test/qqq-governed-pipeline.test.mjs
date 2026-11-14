import test from 'node:test';
import assert from 'node:assert/strict';
import { runMandatoryGovernancePipeline, REQUIRED_STAGES } from '../src/qqq-governed-pipeline.mjs';

const passingAdapters = Object.fromEntries(REQUIRED_STAGES.map((stage) => [stage, async () => ({
  allowed: true, actor: stage === 'strict_approval' ? 'approver' : stage === 'independent_verification' ? 'reviewer' : 'system:' + stage,
  evidenceRefs: ['evidence:' + stage],
})]));

test('blocks before execution when any mandatory gate is absent', async () => {
  let executed = false;
  const adapters = { ...passingAdapters };
  delete adapters.strict_approval;
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-1' }, adapters, execute: async () => { executed = true; },
    rollback: async () => ({ success: true }), audit: async () => {},
  });
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.blockedAt, 'strict_approval');
  assert.equal(executed, false);
});

test('blocks if verifier and approver are the same actor', async () => {
  const adapters = { ...passingAdapters,
    strict_approval: async () => ({ allowed: true, actor: 'same', evidenceRefs: ['approval'] }),
    independent_verification: async () => ({ allowed: true, actor: 'same', evidenceRefs: ['verification'] }),
  };
  let executed = false;
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-2' }, adapters, execute: async () => { executed = true; },
    rollback: async () => ({ success: true }), audit: async () => {},
  });
  assert.equal(result.state, 'BLOCKED');
  assert.equal(executed, false);
});

test('runs only after all gates pass and records audit', async () => {
  let audited = false;
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-3' }, adapters: passingAdapters,
    execute: async () => ({ changed: true }),
    rollback: async () => ({ success: true }),
    audit: async () => { audited = true; },
  });
  assert.equal(result.state, 'COMPLETED');
  assert.equal(audited, true);
  assert.equal(result.history.length, REQUIRED_STAGES.length);
});

test('attempts rollback after execution failure and audits the incident', async () => {
  let rolledBack = false, audited = false;
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-4' }, adapters: passingAdapters,
    execute: async () => { throw new Error('simulated failure'); },
    rollback: async () => { rolledBack = true; return { success: true }; },
    audit: async () => { audited = true; },
  });
  assert.equal(result.state, 'ROLLED_BACK');
  assert.equal(rolledBack, true);
  assert.equal(audited, true);
});


test('blocks malformed gate evidence references before execution', async () => {
  for (const evidenceRefs of [[null], [''], [{}], new Array(1)]) {
    const adapters = { ...passingAdapters, self_review: async () => ({
      allowed: true, actor: 'reviewer', evidenceRefs,
    }) };
    let executed = false;
    const result = await runMandatoryGovernancePipeline({
      task: { id: 'task-invalid-evidence' }, adapters,
      execute: async () => { executed = true; },
      rollback: async () => ({ success: true }), audit: async () => {},
    });
    assert.equal(result.state, 'BLOCKED');
    assert.equal(result.blockedAt, 'self_review');
    assert.equal(executed, false);
  }
});

test('preserves rollback outcome when incident audit also fails', async () => {
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-audit-failure' }, adapters: passingAdapters,
    execute: async () => { throw new Error('execution failed'); },
    rollback: async () => ({ success: false, reason: 'rollback unavailable' }),
    audit: async () => { throw new Error('audit unavailable'); },
  });
  assert.equal(result.state, 'ROLLBACK_REQUIRED');
  assert.equal(result.rollbackResult.success, false);
  assert.match(result.auditFailure, /audit unavailable/);
  assert.match(result.failure, /execution failed/);
});

test('rolls back successful execution when audit persistence fails and preserves recovery result', async () => {
  let rollbackCalled = false;
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-audit-persistence-failure' },
    adapters: passingAdapters,
    execute: async () => ({ changed: true }),
    rollback: async () => {
      rollbackCalled = true;
      return { success: false, reason: 'rollback unavailable' };
    },
    audit: async () => { throw new Error('audit store unavailable'); }
  });
  assert.equal(rollbackCalled, true);
  assert.equal(result.state, 'AUDIT_FAILURE');
  assert.equal(result.rollbackResult.success, false);
  assert.match(result.reason, /audit store unavailable/);
});


test('reads getter-backed evidence references once and stores the validated snapshot', async () => {
  let reads = 0;
  const evidenceRefs = {};
  Object.defineProperty(evidenceRefs, 'evidenceRefs', {
    enumerable: true,
    get() {
      reads += 1;
      return reads === 1 ? ['evidence:self_review'] : [];
    },
  });
  const adapters = {
    ...passingAdapters,
    self_review: async () => ({
      allowed: true,
      actor: 'reviewer',
      get evidenceRefs() { return evidenceRefs.evidenceRefs; },
    }),
  };
  const result = await runMandatoryGovernancePipeline({
    task: { id: 'task-evidence-snapshot' },
    adapters,
    execute: async () => ({ changed: true }),
    rollback: async () => ({ success: true }),
    audit: async () => {},
  });
  assert.equal(result.state, 'COMPLETED');
  assert.equal(reads, 1);
  assert.deepEqual(result.history[0].evidenceRefs, ['evidence:self_review']);
});
