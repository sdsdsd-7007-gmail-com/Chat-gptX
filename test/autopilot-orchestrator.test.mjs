import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createAutopilotBlueprint } from '../src/autopilot-factory.mjs';
import { runAutopilotFamily } from '../src/autopilot-orchestrator.mjs';

const digest = (value) => createHash('sha256').update(value).digest('hex');
const sourceRefs = ['evidence:source-001', 'evidence:source-002'];
const utcOffset = (seconds) => new Date(Date.now() + seconds * 1000).toISOString();

const blueprint = () => createAutopilotBlueprint({
  issueId: 'orchestration-test-001',
  title: 'Cross-temporal process issue',
  description: 'Test a bounded, evidence-gated specialist run.',
  timeHorizon: 'cross-temporal',
  futurePlanningHorizonDays: 90,
  domain: 'operations',
  severity: 'medium',
  createdAtUtc: '2026-11-21T08:00:00Z',
  requestedBy: 'owner-001',
  evidenceReferences: [...sourceRefs]
});

const makeEvidenceItem = (reference, overrides = {}) => {
  const content = 'Verified source content for ' + reference + '.';
  return {
    reference,
    title: 'Test source ' + reference,
    publisher: 'QQQ test publisher',
    sourceDate: new Date().toISOString().slice(0, 10),
    retrievedAtUtc: new Date().toISOString(),
    url: null,
    content,
    contentDigest: digest(content),
    ...overrides
  };
};

const verifyEvidence = async ({ evidenceReferences }) => {
  const evidenceItems = evidenceReferences.map((reference) => makeEvidenceItem(reference));
  return {
    status: 'PASS',
    evidenceItems,
    sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
    conflictAssessment: { status: 'CLEAR', conflicts: [] }
  };
};

const executeSpecialist = async (specialist, context) => ({
  status: 'PASS',
  summary: specialist.templateId + ' completed its read-only analysis.',
  findings: [{
    claim: 'A test finding supported by the registered evidence.',
    classification: 'VERIFIED',
    evidenceReferences: [...context.verifiedEvidence]
  }]
});

const adapters = () => ({ verifyEvidence, executeSpecialist });

function rehashBlueprint(candidate) {
  for (const child of candidate.children) {
    const { specFingerprint, ...core } = child;
    child.specFingerprint = digest(JSON.stringify(core));
  }
  const { blueprintFingerprint, ...core } = candidate;
  candidate.blueprintFingerprint = digest(JSON.stringify(core));
  return candidate;
}

test('local evidence CLI blocks before requiring an API key or loading the model SDK', () => {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'qqq-autopilot-cli-'));
  try {
    // The example file is an issue request, not a generated blueprint.
    // Generate the exact CLI input shape before testing its evidence gate.
    const issue = JSON.parse(readFileSync(
      resolve(process.cwd(), 'examples/autopilot-issue.cross-temporal.json'),
      'utf8'
    ));
    const generatedBlueprint = createAutopilotBlueprint(issue);
    assert.equal(generatedBlueprint.status, 'PROPOSED');
    const blueprintPath = join(temporaryDirectory, 'blueprint.json');
    writeFileSync(blueprintPath, JSON.stringify(generatedBlueprint));

    const result = spawnSync(process.execPath, [
      resolve(process.cwd(), 'scripts/run-autopilot-family.mjs'),
      '--blueprint', blueprintPath,
      '--evidence', resolve(process.cwd(), 'examples/autopilot-evidence.local.example.json')
    ], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: { ...process.env, OPENAI_API_KEY: '' }
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 2);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.status, 'BLOCKED');
    assert.equal(payload.specialistExecutionStarted, false);
    assert.match(payload.reason, /trusted evidence resolver/);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('runs the verified specialist family and returns an auditable completion record', async () => {
  const result = await runAutopilotFamily(blueprint(), adapters(), { runId: 'run-success-001' });
  assert.equal(result.status, 'COMPLETE');
  assert.equal(result.orchestratorVersion, '0.4.0');
  assert.equal(result.reports.length, 5);
  assert.equal(result.evidenceVerification.status, 'PASS');
  assert.equal(result.evidenceVerification.conflictAssessment.status, 'CLEAR');
  assert.equal(result.evidenceVerification.freshnessPolicy.maxRetrievalAgeSeconds, 172800);
  assert.equal(result.evidenceVerification.freshnessPolicy.clockSource, 'runtime_system_clock');
  assert.equal(result.declaredExecutionPolicy.externalWritesAllowed, false);
  assert.equal(result.declaredExecutionPolicy.productionAccessAllowed, false);
  assert.equal(result.declaredExecutionPolicy.independentEnforcementVerified, false);
  assert.equal(result.stateHistory.at(-1).state, 'COMPLETE');
});

test('blocks stale evidence before any specialist executes', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { sourceDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10), retrievedAtUtc: utcOffset(-7200) })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  }, { evidencePolicy: { maxRetrievalAgeSeconds: 3600 } });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
  assert.ok(result.issues.some((issue) => issue.includes('maximum age')));
});

test('blocks evidence timestamps outside the permitted future clock skew', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { retrievedAtUtc: utcOffset(600) })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  }, { evidencePolicy: { maxFutureSkewSeconds: 300 } });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((issue) => issue.includes('future clock skew')));
});

test('does not allow callers to backdate the freshness clock', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, {
          sourceDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
          retrievedAtUtc: utcOffset(-7200)
        })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  }, {
    nowUtc: '2026-11-20T00:00:00Z',
    evidencePolicy: { maxRetrievalAgeSeconds: 3600 }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((issue) => issue.includes('maximum age')));
});

test('requires an explicit deterministic conflict assessment before specialist execution', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) => makeEvidenceItem(reference));
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest]))
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
  assert.ok(result.issues.some((issue) => issue.includes('explicit conflictAssessment')));
});

test('blocks unresolved source contradictions even when all content digests match', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) => makeEvidenceItem(reference));
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: {
          status: 'UNRESOLVED',
          conflicts: [{ id: 'conflict-001', references: [...evidenceReferences], resolution: '' }]
        }
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
  assert.ok(result.issues.some((issue) => issue.includes('unresolved contradictions')));
});

test('requires resolved conflicts to cite registered sources and document resolution', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) => makeEvidenceItem(reference));
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: {
          status: 'RESOLVED',
          conflicts: [{ id: 'conflict-001', references: ['evidence:unregistered'], resolution: 'resolved' }]
        }
      };
    },
    executeSpecialist
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((issue) => issue.includes('documented resolutions')));
});

test('rejects malformed and future-dated source dates', async () => {
  const malformed = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { sourceDate: '2026-02-31' })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  });
  assert.equal(malformed.status, 'BLOCKED');
  assert.ok(malformed.issues.some((issue) => issue.includes('real YYYY-MM-DD')));
  const future = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { sourceDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10) })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  });
  assert.equal(future.status, 'BLOCKED');
  assert.ok(future.issues.some((issue) => issue.includes('later than the allowed')));
});

test('enforces source-date ordering and an optional maximum source age', async () => {
  const laterThanRetrieval = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { sourceDate: new Date().toISOString().slice(0, 10), retrievedAtUtc: utcOffset(-86400) })
      );
      return {
        status: 'PASS', evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  });
  assert.equal(laterThanRetrieval.status, 'BLOCKED');
  assert.ok(laterThanRetrieval.issues.some((issue) => issue.includes('later than its retrieval timestamp')));

  const tooOld = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { sourceDate: '2026-10-01' })
      );
      return {
        status: 'PASS', evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
        conflictAssessment: { status: 'CLEAR', conflicts: [] }
      };
    },
    executeSpecialist
  }, { evidencePolicy: { maxSourceAgeSeconds: 86400 } });
  assert.equal(tooOld.status, 'BLOCKED');
  assert.ok(tooOld.issues.some((issue) => issue.includes('maximum source age')));
});

test('does not execute any specialist until every registered source is verified', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async () => {
      const item = makeEvidenceItem(sourceRefs[0]);
      return {
        status: 'PASS',
        evidenceItems: [item],
        sourceDigests: { [sourceRefs[0]]: item.contentDigest }
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
  assert.ok(result.evidenceVerification.missingReferences.includes(sourceRefs[1]));
});

test('evidence verification requires a matching SHA-256 content digest for every source', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async () => {
      const first = makeEvidenceItem(sourceRefs[0]);
      const second = makeEvidenceItem(sourceRefs[1], { contentDigest: '0'.repeat(64) });
      return {
        status: 'PASS',
        evidenceItems: [first, second],
        sourceDigests: {
          [sourceRefs[0]]: first.contentDigest,
          [sourceRefs[1]]: second.contentDigest
        }
      };
    },
    executeSpecialist
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((issue) => issue.includes('content digest does not match')));
});

test('a verified finding without evidence references is blocked', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async () => ({
      status: 'PASS',
      summary: 'Claim without supporting evidence.',
      findings: [{ claim: 'Unsupported claim', classification: 'VERIFIED', evidenceReferences: [] }]
    })
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.reports.every((item) => item.status === 'BLOCKED'));
});

test('a specialist cannot cite a source outside the verified source set', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async () => ({
      status: 'PASS',
      summary: 'Injected reference.',
      findings: [{ claim: 'Claim', classification: 'VERIFIED', evidenceReferences: ['evidence:unregistered'] }]
    })
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.reports.every((item) => item.issues.some((issue) => issue.includes('outside the verified source set'))));
});

test('partial specialist reports produce a PARTIAL family result', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context) => ({
      status: specialist.templateId === 'future-foresight' ? 'PARTIAL' : 'PASS',
      summary: 'Reviewed within the available evidence.',
      findings: [{
        claim: 'A supported test finding.',
        classification: 'VERIFIED',
        evidenceReferences: [...context.verifiedEvidence]
      }]
    })
  });
  assert.equal(result.status, 'PARTIAL');
});

test('concurrent specialist execution respects the configured worker limit', async () => {
  let active = 0;
  let maxActive = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      return {
        status: 'PASS',
        summary: specialist.templateId,
        findings: [{
          claim: 'Supported finding.',
          classification: 'VERIFIED',
          evidenceReferences: [...context.verifiedEvidence]
        }]
      };
    }
  }, { maxConcurrency: 2 });
  assert.equal(result.status, 'COMPLETE');
  assert.ok(maxActive <= 2);
  assert.equal(maxActive, 2);
});

test('transient executor failures are retried once with a stable idempotency key', async () => {
  const attempts = new Map();
  const idempotencyKeys = new Map();
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context, meta) => {
      attempts.set(specialist.autopilotId, (attempts.get(specialist.autopilotId) || 0) + 1);
      const seenKey = idempotencyKeys.get(specialist.autopilotId);
      if (seenKey) assert.equal(meta.idempotencyKey, seenKey);
      else idempotencyKeys.set(specialist.autopilotId, meta.idempotencyKey);
      if (meta.attempt === 0) throw new Error('temporary adapter error');
      return {
        status: 'PASS',
        summary: 'Retry succeeded.',
        findings: [{
          claim: 'Supported finding.',
          classification: 'VERIFIED',
          evidenceReferences: [...context.verifiedEvidence]
        }]
      };
    }
  });
  assert.equal(result.status, 'COMPLETE');
  assert.ok([...attempts.values()].every((count) => count === 2));
});

test('a specialist that exceeds its time budget is blocked', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async () => new Promise(() => {})
  }, { timeoutMs: 100, maxRetries: 0 });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.reports.some((item) => item.issues.some((issue) => issue.includes('timed out'))));
});

test('an already-aborted run does not verify or execute evidence', async () => {
  const controller = new AbortController();
  controller.abort(new Error('cancelled by test'));
  let calls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async () => { calls += 1; return {}; },
    executeSpecialist: async () => { calls += 1; return {}; }
  }, { signal: controller.signal });
  assert.equal(result.status, 'CANCELLED');
  assert.equal(calls, 0);
});

test('tampered blueprint content fails fingerprint verification', async () => {
  const candidate = blueprint();
  candidate.issue.title = 'Tampered issue title';
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /blueprint fingerprint mismatch/
  );
});

test('a recomputed but unauthorized capability is still rejected by the runtime allowlist', async () => {
  const candidate = blueprint();
  candidate.children[0].capabilities.push('production.write');
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /outside the built-in allowlist/
  );
});

test('the orchestrator refuses blocked blueprints and incomplete adapter contracts', async () => {
  const blocked = createAutopilotBlueprint({
    issueId: 'blocked-001',
    title: 'Missing evidence',
    description: 'Blocked issue.',
    timeHorizon: 'now',
    domain: 'unknown',
    severity: 'low',
    createdAtUtc: '2026-11-21T08:00:00Z',
    requestedBy: 'owner-001',
    evidenceReferences: []
  });
  await assert.rejects(() => runAutopilotFamily(blocked, adapters()), /only PROPOSED or PARTIAL/);
  await assert.rejects(() => runAutopilotFamily(blueprint(), { verifyEvidence }), /adapters are required/);
});


test('an active run propagates cancellation to its adapters', async () => {
  const controller = new AbortController();
  const running = runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context, meta) => new Promise((resolve, reject) => {
      meta.signal.addEventListener('abort', () => reject(new Error('adapter cancelled')), { once: true });
    })
  }, { signal: controller.signal, timeoutMs: 10_000, maxRetries: 0 });
  setTimeout(() => controller.abort(new Error('cancelled by caller')), 30);
  const result = await running;
  assert.equal(result.status, 'CANCELLED');
  assert.equal(result.stateHistory.at(-1).state, 'CANCELLED');
});


test('a specialist cannot carry evidence references outside its parent issue', async () => {
  const candidate = blueprint();
  candidate.children[0].evidenceReferences.push('evidence:not-in-parent-issue');
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /subset of registered issue evidence/
  );
});

test('a forged specialist count is rejected even when the fingerprint is recomputed', async () => {
  const candidate = blueprint();
  candidate.specialistCount -= 1;
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /specialistCount must match/
  );
});


test('model context receives bounded verified source content, while run output exposes metadata only', async () => {
  let capturedContext;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context) => {
      capturedContext = context;
      return {
        status: 'PASS',
        summary: 'Read the source material.',
        findings: [{
          claim: 'One test finding.',
          classification: 'VERIFIED',
          evidenceReferences: [...context.verifiedEvidence]
        }]
      };
    }
  }, { maxConcurrency: 1 });
  assert.equal(result.status, 'COMPLETE');
  assert.equal(capturedContext.evidenceItems.length, 2);
  assert.ok(capturedContext.evidenceItems[0].content.includes(sourceRefs[0]));
  assert.equal(result.evidenceVerification.evidenceMetadata.length, 2);
  assert.equal(Object.hasOwn(result.evidenceVerification.evidenceMetadata[0], 'content'), false);
});

test('malformed evidence retrieval timestamps are rejected before specialists run', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { retrievedAtUtc: 'not-a-date' })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest]))
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
});

test('evidence content above the source size cap fails closed', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { content: 'x'.repeat(20_001) })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest]))
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
});


test('unsafe evidence URLs are rejected before specialist execution', async () => {
  let specialistCalls = 0;
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence: async ({ evidenceReferences }) => {
      const evidenceItems = evidenceReferences.map((reference) =>
        makeEvidenceItem(reference, { url: 'javascript:alert(1)' })
      );
      return {
        status: 'PASS',
        evidenceItems,
        sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest]))
      };
    },
    executeSpecialist: async () => { specialistCalls += 1; return {}; }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(specialistCalls, 0);
  assert.ok(result.issues.some((issue) => issue.includes('http(s)')));
});

test('specialist reports with undeclared output fields are rejected', async () => {
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context) => ({
      status: 'PASS',
      summary: 'Report contains an undeclared field.',
      findings: [{
        claim: 'Supported claim.',
        classification: 'VERIFIED',
        evidenceReferences: [...context.verifiedEvidence],
        rawPrompt: 'attempted extra output field'
      }]
    })
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.reports.every((item) =>
    item.issues.some((issue) => issue.includes('invalid claim or classification fields'))
  ));
});


test('a non-PASS Evidence Integrity review blocks all downstream specialists', async () => {
  const calls = [];
  const result = await runAutopilotFamily(blueprint(), {
    verifyEvidence,
    executeSpecialist: async (specialist, context) => {
      calls.push(specialist.templateId);
      return {
        status: specialist.templateId === 'evidence-integrity' ? 'PARTIAL' : 'PASS',
        summary: 'Evidence review is incomplete.',
        findings: [{
          claim: 'A review finding.',
          classification: 'INTERPRETATION',
          evidenceReferences: [...context.verifiedEvidence]
        }]
      };
    }
  });
  assert.equal(result.status, 'BLOCKED');
  assert.deepEqual(calls, ['evidence-integrity']);
  assert.equal(result.evidenceIntegrityGate.status, 'PARTIAL');
  assert.ok(result.issues.some((item) => item.includes('Evidence Integrity specialist returned PARTIAL')));
});

test('the orchestrator rejects a family that puts Evidence Integrity after another specialist', async () => {
  const candidate = blueprint();
  [candidate.children[0], candidate.children[1]] = [candidate.children[1], candidate.children[0]];
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /exactly one Evidence Integrity specialist must be first/
  );
});


test('a family missing a required specialist cannot masquerade as a complete blueprint', async () => {
  const candidate = blueprint();
  candidate.children.pop();
  candidate.specialistCount = candidate.children.length;
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /specialist template family does not match/
  );
});

test('a legitimately capped partial family remains PARTIAL after successful analysis', async () => {
  const candidate = createAutopilotBlueprint({
    issueId: 'partial-family-001',
    title: 'Bounded partial specialist family',
    description: 'Demonstrate that a deliberately limited specialist family remains marked partial.',
    timeHorizon: 'cross-temporal',
    futurePlanningHorizonDays: 90,
    domain: 'operations',
    severity: 'medium',
    createdAtUtc: '2026-11-21T08:00:00Z',
    requestedBy: 'owner-001',
    evidenceReferences: [...sourceRefs]
  }, { limits: { maxChildren: 2 } });
  assert.equal(candidate.status, 'PARTIAL');
  const result = await runAutopilotFamily(candidate, adapters());
  assert.equal(result.status, 'PARTIAL');
  assert.equal(result.reports.length, 2);
  assert.equal(result.evidenceIntegrityGate.status, 'PASS');
});


test('a child cannot raise runtime limits above its parent factory policy', async () => {
  const candidate = blueprint();
  candidate.children[1].runtime.maxToolCalls = 20;
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /specialist runtime limits are invalid/
  );
});

test('a child cannot remove independent approval and expiry requirements', async () => {
  const candidate = blueprint();
  candidate.children[1].approvalPolicy.reviewerMustBeIndependentFromRequester = false;
  candidate.children[1].approvalPolicy.failClosedOnMissingOrExpiredApproval = false;
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /specialist approval policy must require/
  );
});

test('a child must remain bound to the parent factory identity and issue', async () => {
  const candidate = blueprint();
  candidate.children[1].parentFactoryId = 'factory-00000000000000000000';
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /specialist identity or template metadata is invalid/
  );
});

test('the orchestrator refuses unsupported factory versions', async () => {
  const candidate = blueprint();
  candidate.factoryVersion = '1.0.0';
  rehashBlueprint(candidate);
  await assert.rejects(
    () => runAutopilotFamily(candidate, adapters()),
    /unsupported factory or blueprint schema version/
  );
});
