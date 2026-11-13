import { createHash } from 'node:crypto';

const ALLOWED_ENGINES = new Set(['gemini', 'jiminy']);

function canonicalize(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('output contains a non-finite number');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalize).join(',') + ']';
  }
  if (typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError('output must contain plain JSON objects');
    }
    const keys = Object.keys(value).sort();
    return '{' + keys.map(key => JSON.stringify(key) + ':' + canonicalize(value[key])).join(',') + '}';
  }
  throw new TypeError('output must be JSON-compatible');
}

function digestOutput(output) {
  return createHash('sha256').update(canonicalize(output), 'utf8').digest('hex');
}

/**
 * Compare recorded outputs from the QQQ logical engines.
 * This is a deterministic compatibility signal, not a correctness oracle.
 * It never calls providers and never chooses a preferred engine.
 */
export function compareDualEngineOutputs({
  taskId,
  traceId,
  expectedEngines = ['gemini', 'jiminy'],
  results = []
} = {}) {
  const errors = [];
  if (typeof taskId !== 'string' || taskId.length < 1) errors.push('taskId is required');
  if (typeof traceId !== 'string' || traceId.length < 1) errors.push('traceId is required');
  if (!Array.isArray(expectedEngines) || expectedEngines.length < 1 ||
      expectedEngines.some(id => typeof id !== 'string' || !ALLOWED_ENGINES.has(id)) ||
      new Set(expectedEngines).size !== expectedEngines.length) {
    errors.push('expectedEngines must be a unique list of approved engine IDs');
  }
  if (!Array.isArray(results)) errors.push('results must be an array');
  if (errors.length) return { status: 'INCOMPLETE', comparable: false, errors, taskId, traceId };

  const byEngine = new Map();
  for (const result of results) {
    if (!result || typeof result !== 'object' || Array.isArray(result) ||
        typeof result.engineId !== 'string' || !ALLOWED_ENGINES.has(result.engineId)) {
      errors.push('each result must identify an approved engine');
      continue;
    }
    if (byEngine.has(result.engineId)) {
      errors.push('duplicate result for engine: ' + result.engineId);
      continue;
    }
    if (typeof result.runId !== 'string' || !result.runId ||
        typeof result.modelId !== 'string' || !result.modelId ||
        typeof result.promptVersion !== 'string' || !result.promptVersion ||
        !Object.hasOwn(result, 'output')) {
      errors.push('result metadata or output missing for engine: ' + result.engineId);
      continue;
    }
    try {
      byEngine.set(result.engineId, {
        engineId: result.engineId,
        runId: result.runId,
        modelId: result.modelId,
        promptVersion: result.promptVersion,
        outputSha256: digestOutput(result.output)
      });
    } catch (error) {
      errors.push('invalid output for engine: ' + result.engineId + ' (' + error.message + ')');
    }
  }

  const missing = expectedEngines.filter(id => !byEngine.has(id));
  const unexpected = [...byEngine.keys()].filter(id => !expectedEngines.includes(id));
  if (missing.length) errors.push('missing required engine results: ' + missing.join(','));
  if (unexpected.length) errors.push('unexpected engine results: ' + unexpected.join(','));
  if (errors.length) {
    return {
      status: 'INCOMPLETE',
      comparable: false,
      taskId,
      traceId,
      missing,
      errors,
      engines: [...byEngine.values()]
    };
  }

  const fingerprints = [...byEngine.values()].map(item => item.outputSha256);
  const exactMatch = fingerprints.every(value => value === fingerprints[0]);
  return {
    status: exactMatch ? 'EXACT_MATCH' : 'DIVERGENCE',
    comparable: true,
    taskId,
    traceId,
    exactMatch,
    engines: [...byEngine.values()].sort((a, b) => a.engineId.localeCompare(b.engineId)),
    interpretation: exactMatch
      ? 'Canonical outputs match; independent correctness verification is still required.'
      : 'Outputs differ; preserve both runs and route to human evidence review. No engine is selected as winner.'
  };
}
