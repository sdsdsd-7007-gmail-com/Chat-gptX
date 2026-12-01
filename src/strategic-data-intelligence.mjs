const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const FIELD_TYPES = new Set(["string", "number", "integer", "boolean", "date"]);
const QUALITY_WEIGHTS = Object.freeze({
  completeness: 0.25,
  validity: 0.25,
  uniqueness: 0.20,
  timeliness: 0.15,
  lineageCoverage: 0.15
});
const CULTURE_PRACTICES = Object.freeze([
  "accountableOwnership",
  "dataStewardship",
  "sharedBusinessGlossary",
  "qualityMonitoring",
  "privacyAndAccessControls",
  "lineageAndCatalog",
  "dataLiteracy",
  "decisionTraceability"
]);

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function requireId(value, field) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw fail("INVALID_IDENTIFIER", field + " must be a safe identifier.");
  }
  return value;
}

function parseTimestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function hasValue(value) {
  return value !== null && value !== undefined && !(typeof value === "string" && value.trim() === "");
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function validateField(value, field) {
  if (field.type === "string" && typeof value !== "string") return false;
  if (field.type === "number" && (typeof value !== "number" || !Number.isFinite(value))) return false;
  if (field.type === "integer" && !Number.isInteger(value)) return false;
  if (field.type === "boolean" && typeof value !== "boolean") return false;
  if (field.type === "date" && parseTimestamp(value) === null) return false;
  if (Array.isArray(field.allowedValues) && !field.allowedValues.includes(value)) return false;
  if (typeof value === "number" && Number.isFinite(value)) {
    if (Number.isFinite(field.minimum) && value < field.minimum) return false;
    if (Number.isFinite(field.maximum) && value > field.maximum) return false;
  }
  if (typeof value === "string" && Number.isInteger(field.maxLength) && value.length > field.maxLength) return false;
  return true;
}

function normalizeSchema(schema) {
  if (!Array.isArray(schema) || schema.length === 0 || schema.length > 128) {
    throw fail("SCHEMA_REQUIRED", "A bounded non-empty field schema is required for evidence-led profiling.");
  }
  const names = new Set();
  return schema.map((field) => {
    if (!isRecord(field)) throw fail("INVALID_SCHEMA_FIELD", "Each schema field must be an object.");
    const name = requireId(field.name, "schema field name");
    if (names.has(name)) throw fail("DUPLICATE_SCHEMA_FIELD", "Schema field names must be unique.");
    names.add(name);
    if (!FIELD_TYPES.has(field.type)) throw fail("INVALID_SCHEMA_TYPE", "Unsupported schema field type.");
    return { ...field, name, required: field.required !== false };
  });
}

function buildNumericProfiles(records, schema) {
  const profiles = {};
  for (const field of schema.filter((item) => item.type === "number" || item.type === "integer")) {
    const values = records.map((record) => record[field.name]).filter(
      (value) => typeof value === "number" && Number.isFinite(value)
    ).sort((a, b) => a - b);
    if (!values.length) continue;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance = values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / values.length;
    const q1 = quantile(values, 0.25);
    const median = quantile(values, 0.50);
    const q3 = quantile(values, 0.75);
    const iqr = q3 - q1;
    const outlierCount = values.length >= 4 && iqr > 0
      ? values.filter((value) => value < q1 - 1.5 * iqr || value > q3 + 1.5 * iqr).length
      : 0;
    profiles[field.name] = Object.freeze({
      count: values.length,
      minimum: values[0],
      maximum: values[values.length - 1],
      mean: Number(mean.toFixed(6)),
      median,
      standardDeviation: Number(Math.sqrt(variance).toFixed(6)),
      q1,
      q3,
      iqr,
      outlierCount
    });
  }
  return Object.freeze(profiles);
}

function buildCategoricalProfiles(records, schema) {
  const profiles = {};
  for (const field of schema.filter((item) => item.type === "string" || item.type === "boolean")) {
    const counts = new Map();
    for (const record of records) {
      const value = record[field.name];
      if (hasValue(value)) {
        const key = String(value);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    if (counts.size) {
      profiles[field.name] = Object.freeze([...counts.entries()]
        .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
        .slice(0, 10)
        .map(([value, count]) => Object.freeze({ value, count })));
    }
  }
  return Object.freeze(profiles);
}

/**
 * Evidence-led dataset profiling. It does not connect to a database, fetch source data,
 * infer facts from missing values, or mutate source records.
 */
export function profileDataset(dataset, options = {}) {
  if (!isRecord(dataset)) throw new TypeError("dataset must be an object.");
  const datasetId = requireId(dataset.datasetId, "datasetId");
  if (!Array.isArray(dataset.records) || dataset.records.length === 0 || dataset.records.length > 10000) {
    throw fail("RECORD_SET_INVALID", "Dataset must contain 1 to 10000 records.");
  }
  if (dataset.records.some((record) => !isRecord(record))) {
    throw fail("INVALID_RECORD", "Every dataset row must be a plain object.");
  }

  const schema = normalizeSchema(dataset.schema);
  const fieldNames = new Set(schema.map((field) => field.name));
  const primaryKey = Array.isArray(dataset.primaryKey) ? dataset.primaryKey : [dataset.primaryKey];
  if (!primaryKey.length || primaryKey.some((key) => !fieldNames.has(key))) {
    throw fail("PRIMARY_KEY_REQUIRED", "A primary key composed of declared schema fields is required.");
  }

  const records = dataset.records;
  const totalRequiredCells = records.length * schema.filter((field) => field.required).length;
  let presentRequiredCells = 0;
  let populatedCells = 0;
  let validPopulatedCells = 0;
  let unknownFields = 0;

  for (const record of records) {
    for (const key of Object.keys(record)) if (!fieldNames.has(key)) unknownFields += 1;
    for (const field of schema) {
      const value = record[field.name];
      const present = hasValue(value);
      if (field.required && present) presentRequiredCells += 1;
      if (present) {
        populatedCells += 1;
        if (validateField(value, field)) validPopulatedCells += 1;
      }
    }
  }

  const keyCounts = new Map();
  for (const record of records) {
    const keyValues = primaryKey.map((key) => record[key]);
    const compoundKey = keyValues.every(hasValue) ? JSON.stringify(keyValues) : null;
    if (compoundKey !== null) keyCounts.set(compoundKey, (keyCounts.get(compoundKey) ?? 0) + 1);
  }
  const uniqueKeyRows = [...keyCounts.values()].filter((count) => count === 1).length;
  const duplicateKeyGroups = [...keyCounts.values()].filter((count) => count > 1).length;
  const rowsWithPrimaryKey = [...keyCounts.values()].reduce((sum, count) => sum + count, 0);
  const missingKeyRows = records.length - rowsWithPrimaryKey;
  const uniqueness = uniqueKeyRows / records.length;

  const nowMs = options.nowUtc ? parseTimestamp(options.nowUtc) : Date.now();
  if (nowMs === null) throw fail("INVALID_REFERENCE_TIME", "nowUtc must be a valid ISO timestamp.");
  const capturedAtMs = parseTimestamp(dataset.capturedAtUtc);
  const ageSeconds = capturedAtMs === null ? null : Math.floor((nowMs - capturedAtMs) / 1000);
  const maxAgeSeconds = options.maxAgeSeconds ?? 86400;
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 0) {
    throw fail("INVALID_FRESHNESS_POLICY", "maxAgeSeconds must be a non-negative integer.");
  }
  const futureTimestamp = ageSeconds !== null && ageSeconds < -300;
  const stale = ageSeconds !== null && ageSeconds > maxAgeSeconds;
  const timeliness = ageSeconds === null || futureTimestamp ? null : (stale ? 0 : 1);

  const lineage = isRecord(dataset.lineage) ? dataset.lineage : {};
  const lineageFields = ["sourceId", "sourceVersion", "sourceReference", "extractedAtUtc"];
  const lineageCoverage = lineageFields.filter((key) => typeof lineage[key] === "string" && lineage[key].trim()).length / lineageFields.length;

  const dimensions = {
    completeness: totalRequiredCells > 0 ? presentRequiredCells / totalRequiredCells : null,
    validity: populatedCells > 0 ? validPopulatedCells / populatedCells : null,
    uniqueness,
    timeliness,
    lineageCoverage
  };
  const availableDimensions = Object.entries(dimensions).filter(([, value]) => Number.isFinite(value));
  const availableWeight = availableDimensions.reduce((sum, [key]) => sum + QUALITY_WEIGHTS[key], 0);
  const qualityScore = availableDimensions.length >= 3 && availableWeight > 0
    ? Number((availableDimensions.reduce((sum, [key, value]) => sum + (value * QUALITY_WEIGHTS[key]), 0) / availableWeight * 100).toFixed(2))
    : null;
  const evidenceReferences = Array.isArray(dataset.evidenceReferences)
    ? dataset.evidenceReferences.filter((item) => typeof item === "string" && item.trim())
    : [];

  let status = "HOLD";
  if (qualityScore !== null && evidenceReferences.length > 0 &&
      timeliness === 1 && lineageCoverage === 1) {
    status = qualityScore >= 95 ? "READY_FOR_REVIEW"
      : qualityScore >= 80 ? "WATCH"
      : "QUALITY_ACTION_REQUIRED";
  }

  return Object.freeze({
    datasetId,
    status,
    recordCount: records.length,
    schemaFieldCount: schema.length,
    unknownFieldCount: unknownFields,
    primaryKey: Object.freeze(primaryKey),
    duplicateKeyGroupCount: duplicateKeyGroups,
    missingPrimaryKeyRowCount: missingKeyRows,
    qualityDimensions: Object.freeze(dimensions),
    qualityDimensionWeights: QUALITY_WEIGHTS,
    qualityScore,
    qualityMethod: "WEIGHTED_MEAN_OF_AVAILABLE_DIMENSIONS; RENORMALIZED_WEIGHTS; MINIMUM_THREE_DIMENSIONS",
    freshness: Object.freeze({
      capturedAtUtc: dataset.capturedAtUtc ?? null,
      ageSeconds,
      maxAgeSeconds,
      stale,
      futureTimestamp
    }),
    lineage: Object.freeze({
      coverage: lineageCoverage,
      verifiedFields: Object.freeze(lineageFields.filter((key) => typeof lineage[key] === "string" && lineage[key].trim())),
      sourceReference: lineage.sourceReference ?? null
    }),
    evidenceReferences: Object.freeze(evidenceReferences),
    numericProfiles: buildNumericProfiles(records, schema),
    categoricalProfiles: buildCategoricalProfiles(records, schema),
    recommendations: Object.freeze([
      ...(dimensions.completeness !== null && dimensions.completeness < 0.98 ? ["IMPROVE_REQUIRED_FIELD_COMPLETENESS"] : []),
      ...(dimensions.validity !== null && dimensions.validity < 0.98 ? ["REMEDIATE_SCHEMA_VALIDATION_FAILURES"] : []),
      ...(duplicateKeyGroups > 0 || missingKeyRows > 0 ? ["RECONCILE_PRIMARY_KEY_DUPLICATES_OR_GAPS"] : []),
      ...(stale || futureTimestamp || capturedAtMs === null ? ["REFRESH_AND_VERIFY_DATA_FRESHNESS"] : []),
      ...(lineageCoverage < 1 ? ["COMPLETE_DATA_SOURCE_LINEAGE"] : []),
      ...(evidenceReferences.length === 0 ? ["ATTACH_SOURCE_EVIDENCE_REFERENCES"] : [])
    ]),
    sourceMutationPerformed: false
  });
}

/** Measures data culture through observable, evidence-linked practices. */
export function assessDataCulture({ practices } = {}) {
  if (!Array.isArray(practices)) throw fail("CULTURE_EVIDENCE_REQUIRED", "A data-culture practice inventory is required.");
  const supplied = new Map();
  for (const practice of practices) {
    if (!isRecord(practice) || !CULTURE_PRACTICES.includes(practice.id) || supplied.has(practice.id)) {
      throw fail("INVALID_CULTURE_PRACTICE", "Each data-culture practice must be known and unique.");
    }
    supplied.set(practice.id, practice);
  }
  const results = CULTURE_PRACTICES.map((id) => {
    const item = supplied.get(id);
    const references = Array.isArray(item?.evidenceReferences)
      ? item.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim())
      : [];
    const verified = item?.implemented === true && references.length > 0 &&
      typeof item.ownerId === "string" && ID_PATTERN.test(item.ownerId);
    return Object.freeze({
      id,
      status: verified ? "EVIDENCED" : item?.implemented === true ? "UNVERIFIED" : "GAP",
      evidenceReferences: Object.freeze(references),
      ownerId: item?.ownerId ?? null
    });
  });
  const evidencedCount = results.filter((item) => item.status === "EVIDENCED").length;
  const score = Number((evidencedCount / CULTURE_PRACTICES.length * 100).toFixed(2));
  const maturity = score >= 90 ? "OPTIMIZING"
    : score >= 75 ? "MANAGED"
    : score >= 50 ? "DEFINED"
    : score >= 25 ? "DEVELOPING"
    : "INITIAL";
  return Object.freeze({
    status: results.some((item) => item.status === "UNVERIFIED") ? "EVIDENCE_GAPS" : "ASSESSED",
    maturity,
    score,
    evidencedPracticeCount: evidencedCount,
    totalPracticeCount: CULTURE_PRACTICES.length,
    practices: Object.freeze(results),
    recommendation: evidencedCount === CULTURE_PRACTICES.length
      ? "SUSTAIN_AND_REASSESS"
      : "ASSIGN_OWNERS_AND_COLLECT_EVIDENCE_FOR_GAPS"
  });
}

/** Weighted alternative scoring; it ranks options for review but never authorizes one. */
export function evaluateDecision(options, criteria, context = {}) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 32) {
    throw fail("OPTIONS_REQUIRED", "At least two and no more than 32 options are required.");
  }
  if (!Array.isArray(criteria) || criteria.length === 0 || criteria.length > 32) {
    throw fail("CRITERIA_REQUIRED", "At least one and no more than 32 decision criteria are required.");
  }
  const criteriaIds = new Set();
  let totalWeight = 0;
  for (const criterion of criteria) {
    if (!isRecord(criterion)) throw fail("INVALID_CRITERION", "Each criterion must be an object.");
    requireId(criterion.id, "criterion id");
    if (criteriaIds.has(criterion.id)) throw fail("DUPLICATE_CRITERION", "Criterion IDs must be unique.");
    criteriaIds.add(criterion.id);
    if (!Number.isFinite(criterion.weight) || criterion.weight <= 0 ||
        !["HIGHER", "LOWER"].includes(criterion.preference)) {
      throw fail("INVALID_CRITERION_WEIGHT", "Criteria require positive weights and an explicit preference.");
    }
    totalWeight += criterion.weight;
  }
  if (Math.abs(totalWeight - 1) > 0.0001) {
    throw fail("WEIGHTS_MUST_SUM_TO_ONE", "Decision criterion weights must sum to 1.");
  }

  const optionIds = new Set();
  const assessed = options.map((option) => {
    if (!isRecord(option)) throw fail("INVALID_OPTION", "Each option must be an object.");
    const id = requireId(option.id, "option id");
    if (optionIds.has(id)) throw fail("DUPLICATE_OPTION", "Option IDs must be unique.");
    optionIds.add(id);
    const evidenceReferences = Array.isArray(option.evidenceReferences)
      ? option.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim())
      : [];
    const scores = isRecord(option.scores) ? option.scores : {};
    const missingCriteria = criteria.filter((criterion) =>
      !Number.isFinite(scores[criterion.id]) || scores[criterion.id] < 0 || scores[criterion.id] > 100
    ).map((criterion) => criterion.id);
    const complete = evidenceReferences.length > 0 && missingCriteria.length === 0;
    const weightedScore = complete
      ? Number(criteria.reduce((sum, criterion) => {
        const raw = scores[criterion.id];
        const normalized = criterion.preference === "HIGHER" ? raw : 100 - raw;
        return sum + (normalized * criterion.weight);
      }, 0).toFixed(2))
      : null;
    return {
      id,
      description: typeof option.description === "string" ? option.description.slice(0, 500) : "",
      weightedScore,
      evidenceReferences: Object.freeze(evidenceReferences),
      missingCriteria: Object.freeze(missingCriteria),
      status: complete ? "SCORED_FOR_REVIEW" : "HOLD"
    };
  });

  const completeOptions = assessed.every((item) => item.status === "SCORED_FOR_REVIEW");
  const ranked = [...assessed].sort((left, right) =>
    (right.weightedScore ?? -Infinity) - (left.weightedScore ?? -Infinity)
  );
  const margin = completeOptions && ranked.length > 1
    ? Number((ranked[0].weightedScore - ranked[1].weightedScore).toFixed(2))
    : null;
  const contextEvidence = Array.isArray(context.evidenceReferences)
    ? context.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim())
    : [];
  return Object.freeze({
    decisionId: typeof context.decisionId === "string" && ID_PATTERN.test(context.decisionId)
      ? context.decisionId : "decision-unassigned",
    status: completeOptions && contextEvidence.length > 0 ? "REVIEW_REQUIRED" : "HOLD",
    rankedOptions: Object.freeze(ranked.map((item, rank) => Object.freeze({ ...item, rank: rank + 1 }))),
    frontRunnerId: completeOptions ? ranked[0].id : null,
    leadingMargin: margin,
    confidenceLabel: completeOptions && contextEvidence.length > 0
      ? (margin >= 10 ? "CLEARER_LEAD_REQUIRES_REVIEW" : "CLOSE_DECISION_REQUIRES_REVIEW")
      : "INSUFFICIENT_EVIDENCE",
    contextEvidenceReferences: Object.freeze(contextEvidence),
    decisionAuthorized: false,
    autoChoiceEnabled: false,
    executionAuthorized: false,
    recommendation: completeOptions && contextEvidence.length > 0
      ? "REVIEW_RANKING_ASSUMPTIONS_AND_EVIDENCE_BEFORE_HUMAN_DECISION"
      : "COLLECT_MISSING_CRITERIA_AND_EVIDENCE",
    methodology: "WEIGHTED_NORMALIZED_CRITERION_SCORE; LOWER_PREFERENCE_INVERTS_0_TO_100_SCORE"
  });
}

/** Knowledge records remain proposed until provenance and independent verification exist. */
export function createKnowledgeRecord(input) {
  if (!isRecord(input)) throw new TypeError("knowledge input must be an object.");
  const knowledgeId = requireId(input.knowledgeId, "knowledgeId");
  if (typeof input.claim !== "string" || !input.claim.trim() || input.claim.length > 4000) {
    throw fail("INVALID_KNOWLEDGE_CLAIM", "A bounded non-empty knowledge claim is required.");
  }
  const evidenceReferences = Array.isArray(input.evidenceReferences)
    ? input.evidenceReferences.filter((ref) => typeof ref === "string" && ref.trim())
    : [];
  const verification = isRecord(input.verification) ? input.verification : {};
  const verified = verification.status === "VERIFIED" &&
    verification.independentReview === "PASS" &&
    typeof verification.reviewerId === "string" && ID_PATTERN.test(verification.reviewerId) &&
    evidenceReferences.length > 0;
  return Object.freeze({
    knowledgeId,
    claim: input.claim.trim(),
    domain: typeof input.domain === "string" ? input.domain.slice(0, 96) : "UNCLASSIFIED",
    version: typeof input.version === "string" ? input.version : "0.1.0-proposed",
    status: verified ? "VERIFIED" : "PROPOSED",
    evidenceReferences: Object.freeze(evidenceReferences),
    reviewerId: verified ? verification.reviewerId : null,
    reviewedAtUtc: verified && parseTimestamp(verification.reviewedAtUtc) !== null
      ? verification.reviewedAtUtc : null,
    mayInformDecisionSupport: verified,
    autoPublicationAuthorized: false
  });
}
