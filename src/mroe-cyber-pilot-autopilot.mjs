const REQUIRED_OUTPUTS = Object.freeze([
  'learningSummary',
  'architectureMap',
  'relationshipMap',
  'riskRegister',
  'defensiveScenario',
  'sourceRegister',
  'knowledgeAssessment',
  'recommendations'
]);

const MODULES = Object.freeze([
  Object.freeze({ id: 'CYBER-01', title: 'Network Segmentation', durationMinutes: 15 }),
  Object.freeze({ id: 'CYBER-02', title: 'Information and Operation', durationMinutes: 37 }),
  Object.freeze({ id: 'CYBER-03', title: 'Transient Cyber Assets & Removable Media', durationMinutes: 18 }),
  Object.freeze({ id: 'CYBER-04', title: 'The Air-Gapped Network', durationMinutes: 12 })
]);

const VALID_LESSON_STATES = new Set(['not_started', 'in_progress', 'completed']);
const PASS_THRESHOLD_PERCENT = 80;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmptyStrings(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()))];
}

function validUtc(timestamp) {
  if (typeof timestamp !== 'string') return false;
  const match = timestamp.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/);
  if (!match) return false;
  const date = new Date(timestamp);
  return !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]) &&
    date.getUTCMinutes() === Number(match[5]) &&
    date.getUTCSeconds() === Number(match[6]);
}

function makeRecommendation(moduleId, state, missing = []) {
  const recommendations = {
    NOT_STARTED: {
      priority: 'P2',
      action: 'BEGIN_MODULE',
      rationale: 'The lesson has not been recorded as started.'
    },
    PARTIAL: {
      priority: 'P2',
      action: 'CONTINUE_MODULE',
      rationale: 'The lesson is in progress; preserve the original lesson duration.'
    },
    NEEDS_EVIDENCE: {
      priority: 'P1',
      action: 'COMPLETE_EVIDENCE_PACK',
      rationale: 'Required deliverables or registered evidence references are missing.'
    },
    REASSESS: {
      priority: 'P1',
      action: 'REVIEW_MISCONCEPTIONS_AND_REASSESS',
      rationale: 'The proposed assessment threshold or critical-misconception gate was not met.'
    },
    BLOCKED: {
      priority: 'P0',
      action: 'CORRECT_INPUT_OR_DURATION',
      rationale: 'A required input, lesson duration or evidence-reference constraint is invalid.'
    },
    UNKNOWN: {
      priority: 'P1',
      action: 'SUPPLY_LESSON_RECORD',
      rationale: 'No module record was supplied; progress cannot be inferred.'
    },
    READY_FOR_REVIEW: {
      priority: 'P2',
      action: 'REQUEST_REVIEW',
      rationale: 'The supplied learning record is complete enough for a reviewer to inspect.'
    }
  };
  const item = recommendations[state] || recommendations.UNKNOWN;
  return {
    moduleId,
    priority: item.priority,
    action: item.action,
    rationale: item.rationale,
    missingItems: [...missing],
    execution: 'NOT_EXECUTED'
  };
}

function assessModule(definition, input, registeredEvidence) {
  if (!isRecord(input)) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'UNKNOWN',
      learnerAttestation: 'NOT_SUPPLIED',
      evidenceVerification: 'NOT_CHECKED',
      issues: ['module record is missing'],
      missingOutputs: [...REQUIRED_OUTPUTS]
    };
  }

  const issues = [];
  const lessonStatus = input.lessonStatus;
  if (!VALID_LESSON_STATES.has(lessonStatus)) {
    issues.push('lessonStatus must be not_started, in_progress, or completed');
  }

  const duration = input.lessonDurationMinutes;
  if (lessonStatus !== 'not_started' && duration !== definition.durationMinutes) {
    issues.push(`lessonDurationMinutes must equal the supplied lesson duration of ${definition.durationMinutes}`);
  }

  if (input.outputs !== undefined && !isRecord(input.outputs)) {
    issues.push('outputs must be an object when supplied');
  }
  const outputs = isRecord(input.outputs) ? input.outputs : {};
  const malformedOutputReferences = REQUIRED_OUTPUTS.filter((key) => {
    const value = outputs[key];
    return value !== undefined &&
      (!Array.isArray(value) || value.some((item) => typeof item !== 'string'));
  });
  if (malformedOutputReferences.length > 0) {
    issues.push('one or more output reference fields must be arrays of strings');
  }

  const missingOutputs = REQUIRED_OUTPUTS.filter((key) => nonEmptyStrings(outputs[key]).length === 0);
  const outputReferences = REQUIRED_OUTPUTS.flatMap((key) => nonEmptyStrings(outputs[key]));
  const unregisteredReferences = outputReferences.filter((reference) => !registeredEvidence.has(reference));

  if (unregisteredReferences.length > 0) {
    issues.push('one or more deliverable evidence references are not in registeredEvidenceReferences');
  }

  if (lessonStatus === 'not_started' && issues.length === 0) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'NOT_STARTED',
      learnerAttestation: 'SELF_REPORTED',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues: [],
      missingOutputs: [...REQUIRED_OUTPUTS]
    };
  }

  if (lessonStatus === 'in_progress' && issues.length === 0) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'PARTIAL',
      learnerAttestation: 'SELF_REPORTED',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues: [],
      missingOutputs
    };
  }

  if (issues.length > 0) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'BLOCKED',
      learnerAttestation: lessonStatus === 'completed' ? 'SELF_REPORTED' : 'INVALID',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues,
      missingOutputs
    };
  }

  if (missingOutputs.length > 0) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'NEEDS_EVIDENCE',
      learnerAttestation: 'SELF_REPORTED',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues: ['one or more required deliverables are missing'],
      missingOutputs
    };
  }

  const knowledgeCheck = isRecord(input.knowledgeCheck) ? input.knowledgeCheck : null;
  const score = knowledgeCheck?.scorePercent;
  const rawMisconceptions = knowledgeCheck?.criticalMisconceptions;
  const misconceptions = Array.isArray(rawMisconceptions) &&
    rawMisconceptions.every((item) => typeof item === 'string')
    ? rawMisconceptions.filter((item) => item.trim().length > 0)
    : null;

  if (!knowledgeCheck || typeof score !== 'number' || !Number.isFinite(score) ||
      score < 0 || score > 100 || misconceptions === null) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'NEEDS_EVIDENCE',
      learnerAttestation: 'SELF_REPORTED',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues: ['knowledgeCheck must include scorePercent from 0 to 100 and a criticalMisconceptions array'],
      missingOutputs: []
    };
  }

  if (score < PASS_THRESHOLD_PERCENT || misconceptions.length > 0) {
    return {
      moduleId: definition.id,
      title: definition.title,
      expectedDurationMinutes: definition.durationMinutes,
      state: 'REASSESS',
      learnerAttestation: 'SELF_REPORTED',
      evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
      issues: [
        ...(score < PASS_THRESHOLD_PERCENT ? [`scorePercent is below the ${PASS_THRESHOLD_PERCENT}% learning threshold`] : []),
        ...(misconceptions.length > 0 ? ['critical misconceptions require remediation'] : [])
      ],
      missingOutputs: [],
      scorePercent: score,
      criticalMisconceptions: [...misconceptions]
    };
  }

  return {
    moduleId: definition.id,
    title: definition.title,
    expectedDurationMinutes: definition.durationMinutes,
    state: 'READY_FOR_REVIEW',
    learnerAttestation: 'SELF_REPORTED',
    evidenceVerification: 'REFERENCE_MEMBERSHIP_ONLY',
    independentReview: 'PENDING',
    issues: [],
    missingOutputs: [],
    scorePercent: score,
    criticalMisconceptions: []
  };
}

/**
 * Read-only MROE assessment for the four-module cybersecurity learning pilot.
 * It never fetches evidence, contacts systems, mutates configuration or executes actions.
 */
export function runMroeCyberPilotCycle(input) {
  const envelopeIssues = [];
  if (!isRecord(input)) throw new TypeError('cycle input must be a JSON object');
  if (typeof input.cycleId !== 'string' || input.cycleId.trim() === '') {
    envelopeIssues.push('cycleId is required');
  }
  if (!validUtc(input.createdAtUtc)) {
    envelopeIssues.push('createdAtUtc must be a real UTC ISO timestamp');
  }
  if (!isRecord(input.modules)) {
    envelopeIssues.push('modules must be an object keyed by CYBER-01 through CYBER-04');
  }

  const rawEvidenceReferences = input.registeredEvidenceReferences;
  if (rawEvidenceReferences !== undefined &&
      (!Array.isArray(rawEvidenceReferences) || rawEvidenceReferences.some((item) => typeof item !== 'string'))) {
    envelopeIssues.push('registeredEvidenceReferences must be an array of strings when supplied');
  }
  const registeredEvidence = new Set(nonEmptyStrings(rawEvidenceReferences));

  const suppliedModules = isRecord(input.modules) ? input.modules : {};
  const allowedIds = new Set(MODULES.map((item) => item.id));
  const unknownModuleIds = Object.keys(suppliedModules).filter((id) => !allowedIds.has(id));
  if (unknownModuleIds.length > 0) {
    envelopeIssues.push('unsupported module IDs: ' + unknownModuleIds.join(', '));
  }

  const moduleResults = MODULES.map((definition) =>
    assessModule(definition, suppliedModules[definition.id], registeredEvidence)
  );

  const states = new Set(moduleResults.map((item) => item.state));
  let state = 'IN_PROGRESS';
  if (envelopeIssues.length > 0 || states.has('BLOCKED')) {
    state = 'BLOCKED';
  } else if (moduleResults.every((item) => item.state === 'READY_FOR_REVIEW')) {
    state = 'READY_FOR_REVIEW';
  } else if ([...states].every((value) => value === 'NOT_STARTED')) {
    state = 'NOT_STARTED';
  } else if (states.has('NEEDS_EVIDENCE') || states.has('REASSESS') || states.has('UNKNOWN')) {
    state = 'INVESTIGATE';
  }

  const recommendations = moduleResults.map((item) =>
    makeRecommendation(item.moduleId, item.state, item.missingOutputs)
  );

  return {
    engine: 'QQQ_MROE_CYBER_PILOT_AUTOPILOT',
    version: '1.0.0',
    cycleId: typeof input.cycleId === 'string' ? input.cycleId.trim() : null,
    createdAtUtc: input.createdAtUtc,
    state,
    moduleResults,
    recommendations,
    summary: {
      totalModules: MODULES.length,
      readyForReview: moduleResults.filter((item) => item.state === 'READY_FOR_REVIEW').length,
      inProgress: moduleResults.filter((item) => item.state === 'PARTIAL').length,
      needsEvidence: moduleResults.filter((item) => item.state === 'NEEDS_EVIDENCE').length,
      requiresReassessment: moduleResults.filter((item) => item.state === 'REASSESS').length,
      blocked: moduleResults.filter((item) => item.state === 'BLOCKED').length,
      notStarted: moduleResults.filter((item) => item.state === 'NOT_STARTED').length,
      unknown: moduleResults.filter((item) => item.state === 'UNKNOWN').length
    },
    evidenceLimitations: [
      'Evidence references are checked for membership only; source authenticity, content and learner activity are not independently verified.',
      'READY_FOR_REVIEW is not a pass certificate, operational approval or production authorization.'
    ],
    authority: {
      mode: 'ASSESSMENT_ONLY',
      externalActionsExecuted: false,
      configurationChanged: false,
      permissionsChanged: false,
      autopilotPolicyChanged: false,
      deploymentAuthorized: false,
      independentHumanReviewRequired: true,
      productionState: 'HOLD'
    }
  };
}

export const MROE_CYBER_PILOT_MODULES = MODULES;
export const MROE_CYBER_PILOT_REQUIRED_OUTPUTS = REQUIRED_OUTPUTS;
export const MROE_CYBER_PILOT_PASS_THRESHOLD_PERCENT = PASS_THRESHOLD_PERCENT;
