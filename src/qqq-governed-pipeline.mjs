/**
 * QQQ mandatory governance pipeline.
 * Fail-closed reference orchestrator: integrations must supply independently
 * authenticated gate adapters and expose this entrypoint, not raw side-effect tools.
 */
const REQUIRED_STAGES = Object.freeze([
  'self_review',
  'independent_verification',
  'strict_approval',
  'execution_authorization',
  'audit',
  'rollback_readiness',
  'continuous_improvement',
]);

const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function denseEvidenceRefs(value) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length');
  if (!lengthDescriptor || !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 1 || lengthDescriptor.value > 10000) return null;
  const length = lengthDescriptor.value;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== length + 1 || keys.some((key) =>
    key !== 'length' && (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key) ||
      Number(key) >= length || String(Number(key)) !== key))) return null;
  const refs = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !descriptor.enumerable || !('value' in descriptor) ||
        typeof descriptor.value !== 'string' || !descriptor.value.trim()) return null;
    refs.push(descriptor.value);
  }
  return refs;
}
function blocked(stage, reason, history) {
  return { pipeline: 'QQQ_MANDATORY_GOVERNANCE', state: 'BLOCKED', blockedAt: stage, reason, history };
}

/**
 * adapters: one async function per REQUIRED_STAGES stage.
 * Each must return {allowed:true,evidenceRefs:[...], actor, ...}.
 * execute is invoked only after all pre-execution gates pass.
 */
export async function runMandatoryGovernancePipeline({
  task, adapters, execute, rollback, audit,
}) {
  if (!record(task) || !task.id) throw new TypeError('task.id is required');
  if (!record(adapters) || typeof execute !== 'function' ||
      typeof rollback !== 'function' || typeof audit !== 'function') {
    throw new TypeError('adapters, execute, rollback and audit are required');
  }

  const history = [];
  const runGate = async (stage) => {
    const gate = adapters[stage];
    if (typeof gate !== 'function') return { allowed: false, reason: 'missing gate adapter' };
    try {
      const result = await gate({ task, history: structuredClone(history) });
      if (!record(result) || result.allowed !== true) {
        return { allowed: false, reason: result?.reason || 'gate did not return explicit approval with evidence' };
      }
      // Read caller-controlled evidence exactly once, validate that snapshot,
      // and persist only the validated copy used by the gate decision.
      const evidenceRefs = denseEvidenceRefs(result.evidenceRefs);
      if (evidenceRefs === null) {
        return { allowed: false, reason: 'gate did not return explicit approval with evidence' };
      }
      if (typeof result.actor !== 'string' || !result.actor.trim()) {
        return { allowed: false, reason: 'gate actor identity is missing' };
      }
      history.push({ stage, actor: result.actor, evidenceRefs, outcome: 'PASS' });
      return { allowed: true, result };
    } catch (error) {
      return { allowed: false, reason: 'gate error: ' + String(error?.message || error) };
    }
  };

  // All governance gates, including rollback readiness, must pass before side effects.
  for (const stage of REQUIRED_STAGES) {
    const result = await runGate(stage);
    if (!result.allowed) return blocked(stage, result.reason, history);
  }

  const approval = history.find((entry) => entry.stage === 'strict_approval');
  const independent = history.find((entry) => entry.stage === 'independent_verification');
  if (!approval || !independent || approval.actor === independent.actor) {
    return blocked('strict_approval', 'approver must be distinct from independent verifier', history);
  }

  let execution;
  try {
    execution = await execute({ task, governanceEvidence: structuredClone(history) });
  } catch (error) {
    const failure = String(error?.message || error);
    let rollbackResult;
    try {
      rollbackResult = await rollback({ task, failure, governanceEvidence: structuredClone(history) });
    } catch (rollbackError) {
      rollbackResult = { success: false, reason: String(rollbackError?.message || rollbackError) };
    }
    let auditFailure = null;
    try {
      await audit({ task, event: 'EXECUTION_FAILED', failure, rollbackResult, governanceEvidence: history });
    } catch (auditError) {
      auditFailure = String(auditError?.message || auditError);
    }
    return {
      pipeline: 'QQQ_MANDATORY_GOVERNANCE',
      state: rollbackResult?.success === true ? 'ROLLED_BACK' : 'ROLLBACK_REQUIRED',
      failure,
      rollbackResult,
      auditFailure,
      history,
    };
  }

  try {
    await audit({ task, event: 'EXECUTION_COMPLETED', execution, governanceEvidence: history });
  } catch (error) {
    // Audit failure after a side effect is a critical integrity incident: attempt rollback.
    let rollbackResult;
    try {
      rollbackResult = await rollback({ task, failure: 'audit persistence failed', governanceEvidence: history });
    } catch (rollbackError) {
      rollbackResult = { success: false, reason: String(rollbackError?.message || rollbackError) };
    }
    return { pipeline: 'QQQ_MANDATORY_GOVERNANCE', state: 'AUDIT_FAILURE', rollbackResult, reason: String(error?.message || error), history };
  }

  return { pipeline: 'QQQ_MANDATORY_GOVERNANCE', state: 'COMPLETED', execution, history };
}

export { REQUIRED_STAGES };
