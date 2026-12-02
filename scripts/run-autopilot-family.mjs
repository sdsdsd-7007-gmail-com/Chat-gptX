import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { runAutopilotFamily } from '../src/autopilot-orchestrator.mjs';
import { createAutopilotBlueprint } from '../src/autopilot-factory.mjs';
import { createOpenAIAgentsSdkExecutor } from '../src/openai-agents-sdk-adapter.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');

function argumentValue(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function parseArguments(args) {
  const blueprintPath = argumentValue(args, '--blueprint');
  const evidencePath = argumentValue(args, '--evidence');
  const model = argumentValue(args, '--model');
  const concurrencyRaw = argumentValue(args, '--max-concurrency');
  const timeoutRaw = argumentValue(args, '--timeout-ms');

  if (args.includes('--help') || args.includes('-h')) {
    return { help: true };
  }
  if (!blueprintPath || !evidencePath) {
    throw new TypeError('usage: node scripts/run-autopilot-family.mjs --blueprint <blueprint.json> --evidence <evidence.json> [--model <model>] [--max-concurrency 1..3] [--timeout-ms 100..300000]');
  }
  const maxConcurrency = concurrencyRaw === undefined ? 2 : Number(concurrencyRaw);
  const timeoutMs = timeoutRaw === undefined ? 60_000 : Number(timeoutRaw);
  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1 || maxConcurrency > 3) {
    throw new RangeError('--max-concurrency must be 1, 2 or 3');
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 300_000) {
    throw new RangeError('--timeout-ms must be an integer from 100 to 300000');
  }
  return { blueprintPath, evidencePath, model, maxConcurrency, timeoutMs };
}

function verifyLocalEvidence(blueprint, sourceDocument) {
  if (!Array.isArray(sourceDocument)) {
    throw new TypeError('evidence file must contain a JSON array of evidence items');
  }
  const byReference = new Map();
  for (const item of sourceDocument) {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
        typeof item.reference !== 'string' || byReference.has(item.reference)) {
      throw new TypeError('each local evidence item must have a unique reference');
    }
    if (typeof item.content !== 'string' || !item.content.trim()) {
      throw new TypeError('each local evidence item requires non-empty content');
    }
    if (item.contentDigest !== hash(item.content)) {
      throw new Error('local evidence content digest mismatch for ' + item.reference);
    }
    byReference.set(item.reference, item);
  }

  const references = blueprint.issue.evidenceReferences;
  const missing = references.filter((reference) => !byReference.has(reference));
  const extra = [...byReference.keys()].filter((reference) => !references.includes(reference));
  if (missing.length || extra.length || byReference.size !== references.length) {
    throw new Error('local evidence file must exactly match the blueprint evidence reference set');
  }

  const evidenceItems = references.map((reference) => byReference.get(reference));
  return {
    status: 'PASS',
    evidenceItems,
    sourceDigests: Object.fromEntries(evidenceItems.map((item) => [item.reference, item.contentDigest])),
    conflictAssessment: { status: 'UNASSESSED', conflicts: [] }
  };
}

async function main() {
  const parsed = parseArguments(process.argv.slice(2));
  if (parsed.help) {
    process.stdout.write([
      'Run an analysis-only specialist autopilot family.',
      '',
      'Required environment: OPENAI_API_KEY',
      'Optional environment: QQQ_AUTOPILOT_MODEL',
      '',
      'Example:',
      'node scripts/run-autopilot-family.mjs --blueprint blueprint.json --evidence evidence.json',
      'Example files (placeholder data only):',
      'node scripts/run-autopilot-family.mjs --blueprint examples/autopilot-issue.cross-temporal.json --evidence examples/autopilot-evidence.local.example.json',
      '',
      'The evidence JSON file must include the blueprint references and SHA-256 content digests.',
      'This local-file mode checks content integrity, not publisher identity or source authenticity.',
      'It cannot perform trusted conflict classification and therefore fails closed before model execution.',
      'The specialist agents have no tools and cannot perform external actions.'
    ].join('\n') + '\n');
    return;
  }

  const input = JSON.parse(await readFile(resolve(parsed.blueprintPath), 'utf8'));
  const blueprint = input && typeof input === 'object' && input.issue
    ? input
    : createAutopilotBlueprint(input);
  const evidence = JSON.parse(await readFile(resolve(parsed.evidencePath), 'utf8'));
  const localVerification = verifyLocalEvidence(blueprint, evidence);
  if (localVerification.conflictAssessment.status === 'UNASSESSED') {
    process.stdout.write(JSON.stringify({
      status: 'BLOCKED',
      reason: 'local evidence files cannot authenticate publishers or classify source conflicts; connect a trusted evidence resolver before model execution',
      verifiedContentDigests: localVerification.sourceDigests,
      specialistExecutionStarted: false
    }, null, 2) + '\n');
    process.exitCode = 2;
    return;
  }
  const sdkExecutor = await createOpenAIAgentsSdkExecutor({
    model: parsed.model,
    maxTurns: 1
  });

  const controller = new AbortController();
  const abort = () => controller.abort(new Error('cancelled by operator'));
  process.once('SIGINT', abort);
  process.once('SIGTERM', abort);

  try {
    const result = await runAutopilotFamily(blueprint, {
      verifyEvidence: async () => verifyLocalEvidence(blueprint, evidence),
      executeSpecialist: sdkExecutor
    }, {
      maxConcurrency: parsed.maxConcurrency,
      timeoutMs: parsed.timeoutMs,
      maxRetries: 0,
      signal: controller.signal
    });
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.status === 'BLOCKED') process.exitCode = 2;
    else if (result.status === 'PARTIAL') process.exitCode = 3;
    else if (result.status === 'CANCELLED') process.exitCode = 4;
  } finally {
    process.removeListener('SIGINT', abort);
    process.removeListener('SIGTERM', abort);
  }
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : 'autopilot run failed') + '\n');
  process.exitCode = 1;
});
