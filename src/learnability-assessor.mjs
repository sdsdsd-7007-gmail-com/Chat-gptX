const ROOT_KEYS = new Set([
  'schemaVersion', 'cycleId', 'mode', 'subjectRef', 'startedAtUtc',
  'firstDemonstratedAtUtc', 'versions', 'baseline', 'immediate', 'delayed',
  'competencies', 'transferTasks', 'feedback', 'confidencePredictions',
  'errors', 'evidence'
]);
const VERSION_KEYS = [
  'competencyMap', 'sourcePack', 'curriculum', 'rubric', 'assessment', 'engine'
];
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SUBJECT_REF_PATTERN = /^(?:anon|synthetic):[A-Za-z0-9._-]{3,64}$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const pct = (score, maxScore) => (score / maxScore) * 100;
const percentage = (numerator, denominator) => denominator > 0 ? Math.round((numerator / denominator) * 10000) / 100 : null;

function addUnknownKeyErrors(value, allowed, path, errors) {
  if (!isRecord(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(path + ' contains unsupported field: ' + key);
  }
}

function validUtc(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?Z$/);
  if (!match) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]) &&
    date.getUTCMinutes() === Number(match[5]) &&
    date.getUTCSeconds() === Number(match[6]);
}

function validateScorePair(value, path, errors, additionalKeys = []) {
  if (!isRecord(value)) {
    errors.push(path + ' must be an object');
    return;
  }
  addUnknownKeyErrors(value, new Set(['score', 'maxScore', ...additionalKeys]), path, errors);
  if (!finite(value.score) || !finite(value.maxScore) || value.maxScore <= 0 ||
      value.score < 0 || value.score > value.maxScore) {
    errors.push(path + ' requires finite score/maxScore with 0 <= score <= maxScore and maxScore > 0');
  }
}

function validateTaskList(tasks, path, errors, requireNovel = false) {
  if (!Array.isArray(tasks)) {
    errors.push(path + ' must be an array');
    return;
  }
  const ids = new Set();
  tasks.forEach((task, index) => {
    const itemPath = path + '[' + index + ']';
    if (!isRecord(task)) {
      errors.push(itemPath + ' must be an object');
      return;
    }
    addUnknownKeyErrors(task, new Set(['taskId', 'novel', 'score', 'maxScore', 'masteryThresholdPct']), itemPath, errors);
    if (typeof task.taskId !== 'string' || !/^[A-Za-z0-9._-]{1,80}$/.test(task.taskId)) {
      errors.push(itemPath + '.taskId is invalid');
    } else if (ids.has(task.taskId)) {
      errors.push(path + ' contains duplicate taskId: ' + task.taskId);
    } else {
      ids.add(task.taskId);
    }
    if (requireNovel && task.novel !== true) errors.push(itemPath + '.novel must be true for a transfer task');
    if (!finite(task.score) || !finite(task.maxScore) || task.maxScore <= 0 ||
        task.score < 0 || task.score > task.maxScore) {
      errors.push(itemPath + ' has an invalid score/maxScore pair');
    }
    if (!finite(task.masteryThresholdPct) || task.masteryThresholdPct < 0 || task.masteryThresholdPct > 100) {
      errors.push(itemPath + '.masteryThresholdPct must be in [0, 100]');
    }
  });
}

export function calculateBrierScore(predictions) {
  if (!Array.isArray(predictions)) throw new TypeError('predictions must be an array');
  if (predictions.length === 0) return null;
  let total = 0;
  for (const [index, prediction] of predictions.entries()) {
    if (!isRecord(prediction) || !finite(prediction.confidence) ||
        prediction.confidence < 0 || prediction.confidence > 1 ||
        typeof prediction.correct !== 'boolean') {
      throw new TypeError('invalid confidence prediction at index ' + index);
    }
    const outcome = prediction.correct ? 1 : 0;
    total += (prediction.confidence - outcome) ** 2;
  }
  return Math.round((total / predictions.length) * 1000000) / 1000000;
}

export function validateLearningCycle(cycle) {
  const errors = [];
  if (!isRecord(cycle)) return { valid: false, errors: ['cycle must be a JSON object'] };
  addUnknownKeyErrors(cycle, ROOT_KEYS, 'cycle', errors);

  if (cycle.schemaVersion !== 'qqq.learnability-cycle.v1') errors.push('schemaVersion must be qqq.learnability-cycle.v1');
  if (typeof cycle.cycleId !== 'string' || !/^[A-Za-z0-9._-]{3,80}$/.test(cycle.cycleId)) errors.push('cycleId is invalid');
  if (!['SYNTHETIC_FIXTURE', 'REAL_PILOT'].includes(cycle.mode)) errors.push('mode must be SYNTHETIC_FIXTURE or REAL_PILOT');
  if (cycle.mode === 'SYNTHETIC_FIXTURE' && typeof cycle.subjectRef === 'string' && !cycle.subjectRef.startsWith('synthetic:')) errors.push('SYNTHETIC_FIXTURE records require a synthetic: subjectRef');
  if (cycle.mode === 'REAL_PILOT' && typeof cycle.subjectRef === 'string' && !cycle.subjectRef.startsWith('anon:')) errors.push('REAL_PILOT records require an anon: subjectRef');
  if (typeof cycle.subjectRef !== 'string' || !SUBJECT_REF_PATTERN.test(cycle.subjectRef)) {
    errors.push('subjectRef must be a pseudonymous anon: or synthetic: reference; do not provide direct identifiers');
  }
  if (!validUtc(cycle.startedAtUtc)) errors.push('startedAtUtc must be a real UTC timestamp');
  if (cycle.firstDemonstratedAtUtc !== undefined) {
    if (!validUtc(cycle.firstDemonstratedAtUtc)) errors.push('firstDemonstratedAtUtc must be a real UTC timestamp');
    else if (validUtc(cycle.startedAtUtc) && Date.parse(cycle.firstDemonstratedAtUtc) < Date.parse(cycle.startedAtUtc)) {
      errors.push('firstDemonstratedAtUtc cannot precede startedAtUtc');
    }
  }

  if (!isRecord(cycle.versions)) {
    errors.push('versions must be an object');
  } else {
    addUnknownKeyErrors(cycle.versions, new Set(VERSION_KEYS), 'versions', errors);
    for (const key of VERSION_KEYS) {
      if (typeof cycle.versions[key] !== 'string' || !VERSION_PATTERN.test(cycle.versions[key])) {
        errors.push('versions.' + key + ' must be a semantic version');
      }
    }
  }

  validateScorePair(cycle.baseline, 'baseline', errors);
  validateScorePair(cycle.immediate, 'immediate', errors);
  if (cycle.delayed !== undefined && cycle.delayed !== null) {
    validateScorePair(cycle.delayed, 'delayed', errors, ['intervalDays']);
    if (!Number.isInteger(cycle.delayed.intervalDays) || cycle.delayed.intervalDays < 1) {
      errors.push('delayed.intervalDays must be an integer >= 1');
    }
  }

  if (!Array.isArray(cycle.competencies) || cycle.competencies.length === 0) {
    errors.push('competencies must contain at least one assessed competency');
  } else {
    const ids = new Set();
    cycle.competencies.forEach((item, index) => {
      const path = 'competencies[' + index + ']';
      if (!isRecord(item)) {
        errors.push(path + ' must be an object');
        return;
      }
      addUnknownKeyErrors(item, new Set(['competencyId', 'score', 'maxScore', 'masteryThresholdPct']), path, errors);
      if (typeof item.competencyId !== 'string' || !/^[A-Za-z0-9._-]{1,80}$/.test(item.competencyId)) errors.push(path + '.competencyId is invalid');
      else if (ids.has(item.competencyId)) errors.push('competencies contains duplicate competencyId: ' + item.competencyId);
      else ids.add(item.competencyId);
      if (!finite(item.score) || !finite(item.maxScore) || item.maxScore <= 0 || item.score < 0 || item.score > item.maxScore) {
        errors.push(path + ' has an invalid score/maxScore pair');
      }
      if (!finite(item.masteryThresholdPct) || item.masteryThresholdPct < 0 || item.masteryThresholdPct > 100) {
        errors.push(path + '.masteryThresholdPct must be in [0, 100]');
      }
    });
  }

  validateTaskList(cycle.transferTasks, 'transferTasks', errors, true);

  if (!isRecord(cycle.feedback)) {
    errors.push('feedback must be an object');
  } else {
    addUnknownKeyErrors(cycle.feedback, new Set(['actionableItemsSelected', 'itemsCorrected']), 'feedback', errors);
    const selected = cycle.feedback.actionableItemsSelected;
    const corrected = cycle.feedback.itemsCorrected;
    if (!Number.isInteger(selected) || selected < 0 || !Number.isInteger(corrected) || corrected < 0 || corrected > selected) {
      errors.push('feedback counts must be integers with 0 <= itemsCorrected <= actionableItemsSelected');
    }
  }

  if (!Array.isArray(cycle.confidencePredictions)) {
    errors.push('confidencePredictions must be an array');
  } else {
    try {
      calculateBrierScore(cycle.confidencePredictions);
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (!isRecord(cycle.errors)) {
    errors.push('errors must be an object');
  } else {
    addUnknownKeyErrors(cycle.errors, new Set(['recurrentErrors', 'eligibleOpportunities']), 'errors', errors);
    const recurring = cycle.errors.recurrentErrors;
    const opportunities = cycle.errors.eligibleOpportunities;
    if (!Number.isInteger(recurring) || recurring < 0 || !Number.isInteger(opportunities) ||
        opportunities < 0 || recurring > opportunities) {
      errors.push('error counts must be integers with 0 <= recurrentErrors <= eligibleOpportunities');
    }
  }

  if (!isRecord(cycle.evidence)) {
    errors.push('evidence must be an object');
  } else {
    addUnknownKeyErrors(cycle.evidence, new Set(['registeredReferences', 'assessedClaims']), 'evidence', errors);
    const refs = cycle.evidence.registeredReferences;
    const claims = cycle.evidence.assessedClaims;
    if (!Array.isArray(refs) || refs.some((ref) => typeof ref !== 'string' || ref.trim() === '') ||
        new Set(refs).size !== refs.length) {
      errors.push('evidence.registeredReferences must contain unique non-empty strings');
    }
    if (!Array.isArray(claims)) {
      errors.push('evidence.assessedClaims must be an array');
    } else {
      const claimIds = new Set();
      claims.forEach((claim, index) => {
        const path = 'evidence.assessedClaims[' + index + ']';
        if (!isRecord(claim)) {
          errors.push(path + ' must be an object');
          return;
        }
        addUnknownKeyErrors(claim, new Set(['claimId', 'evidenceReferences']), path, errors);
        if (typeof claim.claimId !== 'string' || claim.claimId.trim() === '') errors.push(path + '.claimId is required');
        else if (claimIds.has(claim.claimId)) errors.push('evidence.assessedClaims contains duplicate claimId: ' + claim.claimId);
        else claimIds.add(claim.claimId);
        if (!Array.isArray(claim.evidenceReferences) ||
            claim.evidenceReferences.some((ref) => typeof ref !== 'string' || ref.trim() === '')) {
          errors.push(path + '.evidenceReferences must be an array of non-empty strings');
        } else if (Array.isArray(refs)) {
          for (const ref of claim.evidenceReferences) {
            if (!refs.includes(ref)) errors.push(path + ' references an unregistered evidence item: ' + ref);
          }
        }
      });
    }
  }

  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

export function assessLearningCycle(cycle) {
  const validation = validateLearningCycle(cycle);
  if (!validation.valid) {
    return {
      engine: 'QQQ_LEARNABILITY_ASSESSOR',
      engineVersion: '1.0.0',
      cycleId: isRecord(cycle) && typeof cycle.cycleId === 'string' ? cycle.cycleId : null,
      status: 'BLOCKED',
      approvalStatus: 'NOT_GRANTED',
      promotionEligible: false,
      errors: validation.errors
    };
  }

  const baseline = pct(cycle.baseline.score, cycle.baseline.maxScore);
  const immediate = pct(cycle.immediate.score, cycle.immediate.maxScore);
  const delayed = cycle.delayed ? pct(cycle.delayed.score, cycle.delayed.maxScore) : null;
  const mastered = cycle.competencies.filter((item) =>
    pct(item.score, item.maxScore) >= item.masteryThresholdPct).length;
  const transferPassed = cycle.transferTasks.filter((item) =>
    pct(item.score, item.maxScore) >= item.masteryThresholdPct).length;
  const claimsWithEvidence = cycle.evidence.assessedClaims.filter((claim) =>
    claim.evidenceReferences.length > 0).length;
  const errorsEligible = cycle.errors.eligibleOpportunities;
  const feedbackSelected = cycle.feedback.actionableItemsSelected;
  const started = Date.parse(cycle.startedAtUtc);
  const firstDemonstrated = cycle.firstDemonstratedAtUtc ? Date.parse(cycle.firstDemonstratedAtUtc) : null;

  const kpis = {
    baselineSkillScorePct: Math.round(baseline * 100) / 100,
    immediateAssessmentScorePct: Math.round(immediate * 100) / 100,
    learningGainPercentagePoints: Math.round((immediate - baseline) * 100) / 100,
    masteryRatePct: percentage(mastered, cycle.competencies.length),
    delayedRetentionChangePercentagePoints: delayed === null ? null : Math.round((delayed - immediate) * 100) / 100,
    delayedAssessmentScorePct: delayed === null ? null : Math.round(delayed * 100) / 100,
    delayedIntervalDays: cycle.delayed ? cycle.delayed.intervalDays : null,
    transferSuccessPct: percentage(transferPassed, cycle.transferTasks.length),
    transferTasksPassed: transferPassed,
    transferTasksAttempted: cycle.transferTasks.length,
    feedbackUptakePct: percentage(cycle.feedback.itemsCorrected, feedbackSelected),
    confidenceCalibrationBrierScore: calculateBrierScore(cycle.confidencePredictions),
    confidencePredictionCount: cycle.confidencePredictions.length,
    recurrentErrorRatePct: percentage(cycle.errors.recurrentErrors, errorsEligible),
    evidenceCoveragePct: cycle.evidence.assessedClaims.length > 0 ?
      percentage(claimsWithEvidence, cycle.evidence.assessedClaims.length) : null,
    claimsAssessed: cycle.evidence.assessedClaims.length,
    claimsWithEvidence,
    timeToDemonstratedCompetenceHours: firstDemonstrated === null ? null : Math.round(((firstDemonstrated - started) / 3600000) * 100) / 100
  };

  const isSynthetic = cycle.mode === 'SYNTHETIC_FIXTURE';
  const allClaimsHaveEvidence = cycle.evidence.assessedClaims.length > 0 &&
    cycle.evidence.assessedClaims.every((claim) => claim.evidenceReferences.length > 0);
  const m5EvidenceComplete = cycle.delayed !== undefined && cycle.delayed !== null &&
    cycle.transferTasks.length > 0 && cycle.evidence.registeredReferences.length > 0 &&
    allClaimsHaveEvidence;
  return {
    engine: 'QQQ_LEARNABILITY_ASSESSOR',
    engineVersion: '1.0.0',
    schemaVersion: cycle.schemaVersion,
    cycleId: cycle.cycleId,
    evidenceMode: cycle.mode,
    subjectRef: cycle.subjectRef,
    status: isSynthetic ? 'DEMO_ONLY' : (m5EvidenceComplete ? 'READY_FOR_INDEPENDENT_REVIEW' : 'PARTIAL_NEEDS_EVIDENCE'),
    approvalStatus: 'NOT_GRANTED',
    promotionEligible: false,
    versions: { ...cycle.versions },
    kpis,
    completeness: {
      baseline: true,
      immediateAssessment: true,
      delayedAssessment: cycle.delayed !== undefined && cycle.delayed !== null,
      novelTransferTask: cycle.transferTasks.length > 0,
      evidenceRegistered: cycle.evidence.registeredReferences.length > 0,
      allAssessedClaimsHaveEvidence: allClaimsHaveEvidence,
      m5EvidenceComplete,
      independentlyReviewed: false
    },
    limitations: isSynthetic ?
      ['Synthetic fixture only; not a real learner result and not eligible for milestone completion.'] :
      ['Calculated from submitted records only; source authenticity and learner performance require independent review.']
  };
}
