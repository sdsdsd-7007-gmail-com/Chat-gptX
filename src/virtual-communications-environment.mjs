import { createHash } from "node:crypto";

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const SECRET_FIELD = /(?:password|passwd|secret|token|authorization|cookie|api[_-]?key|private[_-]?key|access[_-]?key)/i;
const INLINE_SECRET = /\b(Bearer)\s+[A-Za-z0-9._~+/-]+=*/gi;
const ASSIGNMENT_SECRET = /\b(password|passwd|secret|token|api[_-]?key|access[_-]?key)\s*[:=]\s*([^\s,;]+)/gi;
const SEVERITIES = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL", "UNKNOWN"]);
const DEFAULT_POLICY = Object.freeze({
  mode: "SIMULATION_ONLY",
  allowNetworkEgress: false,
  externalTransportEnabled: false,
  allowedPeers: ["audit-ledger", "security-monitor", "telemetry-relay", "operations-console"],
  allowedChannels: ["telemetry", "alerts", "audit", "sync"],
  maxEnvelopeBytes: 65536,
  maxStringLength: 4096,
  maxQueueItems: 256,
  maxParallelDispatch: 16,
  maxSyncBatch: 128
});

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

function safeIdentifier(value, field) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw fail("INVALID_IDENTIFIER", field + " must be a bounded safe identifier.");
  }
  return value;
}

function sanitizeString(value, maxStringLength) {
  if (value.length > maxStringLength) {
    throw fail("STRING_TOO_LONG", "A message string exceeds the configured limit.");
  }
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(INLINE_SECRET, "$1 [REDACTED]")
    .replace(ASSIGNMENT_SECRET, "$1=[REDACTED]");
}

function sanitizeValue(value, options, seen = new WeakSet(), depth = 0) {
  if (depth > 12) throw fail("PAYLOAD_TOO_DEEP", "Message payload exceeds the nesting limit.");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw fail("INVALID_NUMBER", "Message payload contains a non-finite number.");
    return value;
  }
  if (typeof value === "string") return sanitizeString(value, options.maxStringLength);
  if (typeof value !== "object") throw fail("UNSUPPORTED_PAYLOAD_TYPE", "Message payload must contain JSON-safe values.");
  if (seen.has(value)) throw fail("CYCLIC_PAYLOAD", "Message payload must not contain circular references.");
  seen.add(value);

  let result;
  if (Array.isArray(value)) {
    if (value.length > 256) throw fail("ARRAY_TOO_LARGE", "Message payload array exceeds the item limit.");
    result = value.map((item) => sanitizeValue(item, options, seen, depth + 1));
  } else {
    if (!isRecord(value)) throw fail("UNSUPPORTED_OBJECT", "Message payload must contain plain objects only.");
    const entries = Object.entries(value);
    if (entries.length > 128) throw fail("OBJECT_TOO_LARGE", "Message payload object exceeds the field limit.");
    result = {};
    for (const [key, item] of entries) {
      if (["__proto__", "prototype", "constructor"].includes(key)) {
        throw fail("UNSAFE_OBJECT_KEY", "Message payload contains a disallowed object key.");
      }
      const safeKey = sanitizeString(key, 128);
      result[safeKey] = SECRET_FIELD.test(key)
        ? "[REDACTED]"
        : sanitizeValue(item, options, seen, depth + 1);
    }
  }
  seen.delete(value);
  return result;
}

function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (isRecord(value)) {
    return "{" + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function validatePolicy(policy) {
  const merged = { ...DEFAULT_POLICY, ...policy };
  if (merged.mode !== "SIMULATION_ONLY" || merged.allowNetworkEgress !== false ||
      merged.externalTransportEnabled !== false) {
    throw fail("UNSAFE_TRANSPORT_POLICY", "Only simulation-only policy with network egress disabled is supported.");
  }
  for (const key of ["maxEnvelopeBytes", "maxStringLength", "maxQueueItems", "maxParallelDispatch", "maxSyncBatch"]) {
    if (!Number.isInteger(merged[key]) || merged[key] < 1) {
      throw fail("INVALID_POLICY_LIMIT", key + " must be a positive integer.");
    }
  }
  if (!Array.isArray(merged.allowedPeers) || !merged.allowedPeers.length ||
      merged.allowedPeers.some((item) => typeof item !== "string" || !ID_PATTERN.test(item))) {
    throw fail("INVALID_PEER_ALLOWLIST", "Policy must contain a non-empty safe peer allowlist.");
  }
  if (!Array.isArray(merged.allowedChannels) || !merged.allowedChannels.length ||
      merged.allowedChannels.some((item) => typeof item !== "string" || !ID_PATTERN.test(item))) {
    throw fail("INVALID_CHANNEL_ALLOWLIST", "Policy must contain a non-empty safe channel allowlist.");
  }
  return Object.freeze({
    ...merged,
    allowedPeers: Object.freeze([...new Set(merged.allowedPeers)]),
    allowedChannels: Object.freeze([...new Set(merged.allowedChannels)])
  });
}

/**
 * In-memory, simulation-only message plane.
 * It imports no HTTP, DNS, socket, process-spawn or cloud SDK modules.
 * Every dispatch is recorded locally and marked externalDelivery=false.
 */
export class VirtualCommunicationsEnvironment {
  #policy;
  #now;
  #queue = [];
  #sequence = 0;
  #lastDigest = "GENESIS";
  #idempotencyKeys = new Set();

  constructor({ policy = {}, now = () => new Date() } = {}) {
    if (typeof now !== "function") throw new TypeError("now must be a function");
    this.#policy = validatePolicy(policy);
    this.#now = now;
  }

  get policy() {
    return this.#policy;
  }

  get size() {
    return this.#queue.length;
  }

  #prepareBatch(messages, correlationIdOverride = null) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw fail("EMPTY_BATCH", "At least one message is required.");
    }
    if (this.#queue.length + messages.length > this.#policy.maxQueueItems) {
      throw fail("QUEUE_LIMIT_REACHED", "Virtual message queue is full; no messages were added.");
    }

    const batchKeys = new Set();
    let previousDigest = this.#lastDigest;
    const prepared = messages.map((message, index) => {
      if (!isRecord(message)) throw fail("INVALID_MESSAGE", "Message " + index + " must be an object.");
      const to = safeIdentifier(message.to, "to");
      const channel = safeIdentifier(message.channel, "channel");
      if (!this.#policy.allowedPeers.includes(to)) {
        throw fail("PEER_NOT_ALLOWLISTED", "Peer '" + to + "' is not allowlisted.");
      }
      if (!this.#policy.allowedChannels.includes(channel)) {
        throw fail("CHANNEL_NOT_ALLOWLISTED", "Channel '" + channel + "' is not allowlisted.");
      }

      const idempotencyKey = message.idempotencyKey === undefined
        ? null : safeIdentifier(message.idempotencyKey, "idempotencyKey");
      if (idempotencyKey && (this.#idempotencyKeys.has(idempotencyKey) || batchKeys.has(idempotencyKey))) {
        throw fail("DUPLICATE_IDEMPOTENCY_KEY", "Duplicate idempotency key rejected.");
      }
      if (idempotencyKey) batchKeys.add(idempotencyKey);

      const correlationId = correlationIdOverride ?? (
        message.correlationId === undefined ? null : safeIdentifier(message.correlationId, "correlationId")
      );
      const payload = sanitizeValue(message.payload ?? {}, this.#policy);
      const nowValue = this.#now();
      const createdAtUtc = nowValue instanceof Date && !Number.isNaN(nowValue.getTime())
        ? nowValue.toISOString() : null;
      if (!createdAtUtc) throw fail("INVALID_CLOCK", "Clock must return a valid Date.");

      const core = {
        messageId: "vmsg-" + String(this.#sequence + index + 1).padStart(8, "0"),
        sequence: this.#sequence + index + 1,
        createdAtUtc,
        from: "qqq-virtual-plane",
        to,
        channel,
        correlationId,
        payload,
        mode: "SIMULATION_ONLY",
        externalDelivery: false,
        previousDigest
      };
      const serialized = stableStringify(core);
      if (Buffer.byteLength(serialized, "utf8") > this.#policy.maxEnvelopeBytes) {
        throw fail("ENVELOPE_TOO_LARGE", "Message envelope exceeds the configured byte limit.");
      }
      const digest = createHash("sha256").update(serialized).digest("hex");
      const envelope = deepFreeze({ ...core, digest });
      previousDigest = digest;
      return { envelope, idempotencyKey };
    });

    return prepared;
  }

  #commit(prepared) {
    for (const item of prepared) {
      this.#queue.push(item.envelope);
      if (item.idempotencyKey) this.#idempotencyKeys.add(item.idempotencyKey);
      this.#lastDigest = item.envelope.digest;
      this.#sequence = item.envelope.sequence;
    }
    return prepared.map((item) => item.envelope);
  }

  dispatch(message) {
    const prepared = this.#prepareBatch([message]);
    return this.#commit(prepared)[0];
  }

  /** Bounded parallel fan-out. All recipients are virtual peers; result order matches input order. */
  async dispatchParallel(messages) {
    if (!Array.isArray(messages) || messages.length > this.#policy.maxParallelDispatch) {
      throw fail("PARALLEL_LIMIT_EXCEEDED", "Parallel batch exceeds the configured limit.");
    }
    const prepared = this.#prepareBatch(messages);
    const committed = this.#commit(prepared);
    return Promise.all(committed.map(async (envelope) => envelope));
  }

  /** Ordered synchronization barrier. Requires unique, contiguous sequence values starting at 1. */
  synchronize({ groupId, messages }) {
    const safeGroupId = safeIdentifier(groupId, "groupId");
    if (!Array.isArray(messages) || messages.length > this.#policy.maxSyncBatch || messages.length === 0) {
      throw fail("SYNC_BATCH_INVALID", "Synchronization batch is empty or exceeds the configured limit.");
    }
    const ordered = [...messages].sort((left, right) => left.syncSequence - right.syncSequence);
    for (let index = 0; index < ordered.length; index += 1) {
      if (!Number.isInteger(ordered[index]?.syncSequence) || ordered[index].syncSequence !== index + 1) {
        throw fail("SYNC_SEQUENCE_GAP", "Synchronization requires unique contiguous sequence values starting at 1.");
      }
    }
    const prepared = this.#prepareBatch(
      ordered.map(({ syncSequence, ...message }) => message),
      safeGroupId
    );
    return Object.freeze({
      groupId: safeGroupId,
      ordered: true,
      committedAtomically: true,
      envelopes: Object.freeze(this.#commit(prepared))
    });
  }

  /** Explicitly refuses real outbound transport, even when callers supply a URL. */
  sendExternal() {
    throw fail("EXTERNAL_TRANSPORT_DISABLED", "Real external communications are disabled in this environment.");
  }

  /** Evidence view is immutable; digests are unkeyed integrity checks, not signatures. */
  getEvidence() {
    return Object.freeze({
      mode: this.#policy.mode,
      networkEgressAllowed: false,
      externalTransportEnabled: false,
      messageCount: this.#queue.length,
      lastDigest: this.#lastDigest,
      messages: Object.freeze([...this.#queue])
    });
  }
}

export function evaluateThreatSignal(signal) {
  if (!isRecord(signal)) throw new TypeError("signal must be an object");
  const eventId = safeIdentifier(signal.eventId, "eventId");
  if (typeof signal.eventType !== "string" || !signal.eventType.trim() || signal.eventType.length > 96) {
    throw fail("INVALID_THREAT_EVENT", "eventType must be a bounded non-empty string.");
  }
  const severity = SEVERITIES.has(signal.severity) ? signal.severity : "UNKNOWN";
  const observedAtUtc = typeof signal.observedAtUtc === "string" &&
    !Number.isNaN(Date.parse(signal.observedAtUtc)) ? signal.observedAtUtc : null;

  let status;
  let recommendedActions;
  if (severity === "CRITICAL" || severity === "HIGH") {
    status = "SECURITY_HOLD";
    recommendedActions = [
      "ALERT_SECURITY_OWNER",
      "PRESERVE_EVIDENCE",
      "REQUEST_INDEPENDENT_REVIEW",
      "SIMULATE_QUARANTINE_IN_SANDBOX"
    ];
  } else if (severity === "MEDIUM") {
    status = "REVIEW_REQUIRED";
    recommendedActions = ["ALERT_SECURITY_OWNER", "PRESERVE_EVIDENCE", "RUN_READ_ONLY_DIAGNOSTIC"];
  } else if (severity === "LOW") {
    status = "OBSERVE";
    recommendedActions = ["RECORD_SECURITY_EVENT", "CONTINUE_READ_ONLY_MONITORING"];
  } else {
    status = "SECURITY_REVIEW_REQUIRED";
    recommendedActions = ["PRESERVE_EVIDENCE", "REQUEST_INDEPENDENT_REVIEW"];
  }

  return Object.freeze({
    eventId,
    eventType: sanitizeString(signal.eventType.trim(), 96),
    severity,
    observedAtUtc,
    status,
    operatingMode: "DEFENSIVE_TRIAGE_ONLY",
    recommendedActions: Object.freeze(recommendedActions),
    actionsExecuted: Object.freeze([]),
    externalTargetsContacted: Object.freeze([]),
    productionChangesAuthorized: false,
    offensiveActionsEnabled: false
  });
}

/**
 * Automatically classifies and routes a minimized alert inside the virtual plane.
 * It does not scan, exploit, retaliate, block real users, or change production systems.
 */
export function runDefensiveThreatAutopilot(signal, { environment } = {}) {
  if (!(environment instanceof VirtualCommunicationsEnvironment)) {
    throw new TypeError("A VirtualCommunicationsEnvironment instance is required.");
  }
  const assessment = evaluateThreatSignal(signal);
  const alert = environment.dispatch({
    to: "security-monitor",
    channel: "alerts",
    correlationId: assessment.eventId,
    payload: {
      eventId: assessment.eventId,
      eventType: assessment.eventType,
      severity: assessment.severity,
      status: assessment.status,
      observedAtUtc: assessment.observedAtUtc,
      recommendedActions: assessment.recommendedActions
    }
  });
  return Object.freeze({
    ...assessment,
    alertRoute: "VIRTUAL_ONLY",
    virtualAlertMessageId: alert.messageId,
    realSystemContainmentApplied: false
  });
}
