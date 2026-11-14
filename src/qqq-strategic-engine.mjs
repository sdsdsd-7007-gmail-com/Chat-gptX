const REQUIRED = ['decisionId', 'objective', 'options', 'criteria', 'evidence'];
function plain(v) { if (v === null || typeof v !== 'object' || Array.isArray(v)) return false; const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; }
function textField(v, n, max = 256) { if (typeof v !== 'string' || !v.trim() || v.trim().length > max) throw new TypeError(n + ' must be non-empty and at most ' + max + ' characters'); return v.trim(); }

/** Deterministic strategic option comparison. It never authorizes execution. */
export function evaluateStrategicOptions(input) {
  if (!plain(input)) throw new TypeError('decision must be a plain object');
  for (const f of REQUIRED) if (!Object.prototype.hasOwnProperty.call(input, f)) throw new TypeError(f + ' is required');
  const decisionId = textField(input.decisionId, 'decisionId', 128);
  const objective = textField(input.objective, 'objective', 1000);
  if (!Array.isArray(input.criteria) || input.criteria.length < 2 || input.criteria.length > 12) throw new RangeError('criteria must contain 2–12 items');
  if (!Array.isArray(input.options) || input.options.length < 2 || input.options.length > 10) throw new RangeError('options must contain 2–10 alternatives');
  if (!Array.isArray(input.evidence) || input.evidence.length === 0) throw new TypeError('at least one evidence record is required');
  const ids = new Set(); let totalWeight = 0;
  const criteria = input.criteria.map((c, i) => {
    if (!plain(c)) throw new TypeError('criterion ' + i + ' must be an object');
    const id = textField(c.id, 'criterion.id', 64);
    if (ids.has(id)) throw new TypeError('criterion ids must be unique');
    ids.add(id);
    if (!Number.isFinite(c.weight) || c.weight <= 0 || c.weight > 100) throw new RangeError('criterion weight must be > 0 and <= 100');
    if (!['benefit', 'cost'].includes(c.direction)) throw new TypeError('criterion direction must be benefit or cost');
    totalWeight += c.weight; return { id, weight: c.weight, direction: c.direction };
  });
  const evidenceIds = new Set();
  for (const e of input.evidence) {
    if (!plain(e)) throw new TypeError('evidence entries must be objects');
    const id = textField(e.id, 'evidence.id', 128); textField(e.source, 'evidence.source', 512);
    if (!['verified', 'provisional', 'rejected'].includes(e.status)) throw new TypeError('invalid evidence status');
    if (evidenceIds.has(id)) throw new TypeError('evidence ids must be unique');
    evidenceIds.add(id);
  }
  const verified = input.evidence.every(e => e.status === 'verified');
  const optionIds = new Set();
  const ranked = input.options.map((o, i) => {
    if (!plain(o)) throw new TypeError('option ' + i + ' must be an object');
    const id = textField(o.id, 'option.id', 128), name = textField(o.name, 'option.name', 256);
    if (optionIds.has(id)) throw new TypeError('option ids must be unique');
    optionIds.add(id);
    if (!plain(o.scores)) throw new TypeError('option.scores must be an object');
    const keys = Object.keys(o.scores);
    if (keys.length !== criteria.length || keys.some(k => !ids.has(k))) throw new TypeError('each option must score every criterion exactly once');
    let weighted = 0;
    for (const c of criteria) {
      const score = o.scores[c.id];
      if (!Number.isFinite(score) || score < 0 || score > 100) throw new RangeError('scores must be between 0 and 100');
      weighted += (c.direction === 'benefit' ? score : 100 - score) * c.weight / totalWeight;
    }
    const risk = o.riskScore ?? 0;
    if (!Number.isFinite(risk) || risk < 0 || risk > 100) throw new RangeError('riskScore must be between 0 and 100');
    return { id, name, weightedScore: Number(weighted.toFixed(2)), riskScore: risk,
      riskAdjustedScore: Number((weighted * (1 - risk / 200)).toFixed(2)),
      evidenceCoveragePercent: verified ? 100 : Number((input.evidence.filter(e => e.status === 'verified').length / input.evidence.length * 100).toFixed(2)),
      decisionEligible: verified && o.approvalStatus === 'approved' };
  }).sort((a, b) => b.riskAdjustedScore - a.riskAdjustedScore || a.id.localeCompare(b.id));
  return { decisionId, objective, criteriaWeightTotal: Number(totalWeight.toFixed(2)),
    evidenceStatus: verified ? 'verified' : 'incomplete', rankedOptions: ranked,
    recommendedOptionId: verified ? ranked[0].id : null,
    recommendationStatus: verified ? 'review-required' : 'blocked-missing-verified-evidence',
    executionAuthorized: false, approvalRequired: true,
    limitations: 'Scores and weights are reviewer inputs, not objective facts. Validate assumptions, uncertainty, stakeholder impact and conflicts before approval.' };
}

export function scoreStrategicRisk({ riskId, description, likelihood, impact, mitigationOwner, mitigation } = {}) {
  const id = textField(riskId, 'riskId', 128), detail = textField(description, 'description', 1000);
  const owner = textField(mitigationOwner, 'mitigationOwner', 128), action = textField(mitigation, 'mitigation', 1000);
  for (const [n, v] of [['likelihood', likelihood], ['impact', impact]]) if (!Number.isInteger(v) || v < 1 || v > 5) throw new RangeError(n + ' must be an integer from 1 to 5');
  const score = likelihood * impact;
  return { riskId: id, description: detail, likelihood, impact, score,
    band: score >= 16 ? 'critical' : score >= 10 ? 'high' : score >= 5 ? 'moderate' : 'low',
    mitigationOwner: owner, mitigation: action, status: 'open', reviewRequired: true };
}
