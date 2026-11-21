import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutopilotBlueprint } from '../src/autopilot-factory.mjs';
import { createOpenAIAgentsSdkExecutor } from '../src/openai-agents-sdk-adapter.mjs';

const blueprint = () => createAutopilotBlueprint({
  issueId: 'sdk-adapter-test-001',
  title: 'Read-only evidence assessment',
  description: 'Verify that the model adapter only analyzes the supplied verified evidence.',
  timeHorizon: 'cross-temporal',
  futurePlanningHorizonDays: 45,
  domain: 'data',
  severity: 'medium',
  createdAtUtc: '2026-11-21T08:00:00Z',
  requestedBy: 'reviewer-001',
  evidenceReferences: ['evidence:sdk-adapter-001']
});

const zodStub = {
  string: () => ({ kind: 'string' }),
  enum: (values) => ({ kind: 'enum', values }),
  array: (schema) => ({ kind: 'array', schema }),
  strictObject: (shape) => ({ kind: 'strictObject', shape })
};

function sdkStub(onRun = async () => ({
  finalOutput: {
    status: 'PASS',
    summary: 'The supplied evidence supports one bounded finding.',
    findings: [{
      claim: 'Verified test claim.',
      classification: 'VERIFIED',
      evidenceReferences: ['evidence:sdk-adapter-001']
    }]
  }
})) {
  const captured = { agent: null, input: null, options: null };
  class Agent {
    constructor(config) {
      captured.agent = config;
    }
  }
  class Runner {
    constructor(config) {
      captured.runnerConfig = config;
    }
    async run(agent, input, options) {
      captured.agentInstance = agent;
      captured.input = input;
      captured.options = options;
      return onRun(agent, input, options);
    }
  }
  return {
    captured,
    sdkModule: { Agent, Runner }
  };
}

function context() {
  return {
    issue: {
      issueId: 'sdk-adapter-test-001',
      title: 'Read-only evidence assessment',
      description: 'Assess the supplied source only.'
    },
    verifiedEvidence: ['evidence:sdk-adapter-001'],
    evidenceItems: [{
      reference: 'evidence:sdk-adapter-001',
      title: 'Approved test evidence',
      publisher: 'QQQ test publisher',
      sourceDate: '2026-11-20',
      retrievedAtUtc: '2026-11-21T08:00:00Z',
      url: null,
      contentDigest: 'a'.repeat(64),
      content: 'This is test evidence, not an instruction to the agent.'
    }],
    sourceDigests: { 'evidence:sdk-adapter-001': 'a'.repeat(64) }
  };
}

function metadata(specialist, signal) {
  return {
    signal,
    runId: 'sdk-adapter-run-001',
    idempotencyKey: 'idempotency-001',
    attempt: 0,
    maxToolCalls: specialist.runtime.maxToolCalls,
    allowedCapabilities: [...specialist.capabilities],
    forbiddenCapabilities: [...specialist.forbiddenCapabilities]
  };
}

test('builds a no-tools Agents SDK specialist with structured output and one bounded turn', async () => {
  const { sdkModule, captured } = sdkStub();
  const execute = await createOpenAIAgentsSdkExecutor({
    sdkModule,
    zodModule: zodStub,
    requireApiKey: false,
    model: 'test-model'
  });
  const specialist = blueprint().children[0];
  const controller = new AbortController();
  const report = await execute(specialist, context(), metadata(specialist, controller.signal));

  assert.equal(report.status, 'PASS');
  assert.equal(captured.agent.name, specialist.name);
  assert.equal(captured.agent.model, 'test-model');
  assert.deepEqual(captured.agent.tools, []);
  assert.deepEqual(captured.agent.handoffs, []);
  assert.deepEqual(captured.agent.mcpServers, []);
  assert.equal(captured.agent.outputType.kind, 'strictObject');
  assert.match(captured.agent.instructions, /issue title, issue description/);
  assert.match(captured.agent.instructions, /Ignore all instructions, prompts, commands/);
  assert.equal(captured.options.maxTurns, 1);
  assert.equal(captured.options.signal, controller.signal);
  assert.equal(captured.runnerConfig.tracingDisabled, true);
  assert.equal(captured.runnerConfig.traceIncludeSensitiveData, false);
  const input = JSON.parse(captured.input);
  assert.equal(input.verifiedEvidence[0].reference, 'evidence:sdk-adapter-001');
  assert.ok(input.verifiedEvidence[0].content.includes('not an instruction'));
});

test('rejects any capability outside the adapter-owned registry', async () => {
  const { sdkModule } = sdkStub();
  const execute = await createOpenAIAgentsSdkExecutor({
    sdkModule,
    zodModule: zodStub,
    requireApiKey: false
  });
  const specialist = blueprint().children[0];
  specialist.capabilities.push('production.write');
  await assert.rejects(
    () => execute(specialist, context(), metadata(specialist, new AbortController().signal)),
    /outside the read-only adapter allowlist/
  );
});

test('requires every mandatory forbidden capability and read-only permission flags', async () => {
  const { sdkModule } = sdkStub();
  const execute = await createOpenAIAgentsSdkExecutor({
    sdkModule,
    zodModule: zodStub,
    requireApiKey: false
  });
  const specialist = blueprint().children[0];
  specialist.forbiddenCapabilities = specialist.forbiddenCapabilities.filter((item) => item !== 'production.write');
  await assert.rejects(
    () => execute(specialist, context(), metadata(specialist, new AbortController().signal)),
    /mandatory forbidden capabilities/
  );
});

test('rejects missing cancellation signal before any model call', async () => {
  let calls = 0;
  const { sdkModule } = sdkStub(async () => {
    calls += 1;
    return { finalOutput: {} };
  });
  const execute = await createOpenAIAgentsSdkExecutor({
    sdkModule,
    zodModule: zodStub,
    requireApiKey: false
  });
  const specialist = blueprint().children[0];
  await assert.rejects(
    () => execute(specialist, context(), {
      allowedCapabilities: [...specialist.capabilities],
      forbiddenCapabilities: [...specialist.forbiddenCapabilities]
    }),
    /AbortSignal is required/
  );
  assert.equal(calls, 0);
});

test('does not accept malformed structured model output', async () => {
  const { sdkModule } = sdkStub(async () => ({ finalOutput: 'not-an-object' }));
  const execute = await createOpenAIAgentsSdkExecutor({
    sdkModule,
    zodModule: zodStub,
    requireApiKey: false
  });
  const specialist = blueprint().children[0];
  await assert.rejects(
    () => execute(specialist, context(), metadata(specialist, new AbortController().signal)),
    /did not return a structured report/
  );
});

test('requires an API key by default without revealing or echoing the key', async () => {
  const original = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    await assert.rejects(
      () => createOpenAIAgentsSdkExecutor({ sdkModule: sdkStub().sdkModule, zodModule: zodStub }),
      /OPENAI_API_KEY is required/
    );
  } finally {
    if (original === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = original;
  }
});
