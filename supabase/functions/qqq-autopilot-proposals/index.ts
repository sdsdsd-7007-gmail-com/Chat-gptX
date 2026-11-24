import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedOrigins = new Set(
  (Deno.env.get("QQQ_ALLOWED_ORIGINS") ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean),
);

function headers(origin?: string): Headers {
  const result = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "vary": "Origin",
  });
  if (origin && allowedOrigins.has(origin)) {
    result.set("access-control-allow-origin", origin);
    result.set("access-control-allow-methods", "GET, POST, OPTIONS");
    result.set("access-control-allow-headers", "authorization, apikey, content-type, x-client-info");
    result.set("access-control-max-age", "600");
  }
  return result;
}

function json(body: unknown, status = 200, origin?: string): Response {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCard(card: unknown): string[] {
  if (!isObject(card)) return ["action_card must be an object"];
  const errors: string[] = [];
  const approval = isObject(card.approval) ? card.approval : {};

  if (card.schema_version !== "1.0") errors.push("schema_version must be 1.0");
  if (typeof card.action_id !== "string" || !/^QAI-ACT-[0-9]{3,}$/.test(card.action_id)) {
    errors.push("action_id must match QAI-ACT-NNN");
  }
  if (typeof card.title !== "string" || card.title.trim().length < 1 || card.title.length > 200) {
    errors.push("title must contain 1-200 characters");
  }
  if (typeof card.description !== "string" || card.description.trim().length < 1) {
    errors.push("description is required");
  }
  if (!["candidate", "needs_evidence", "proposed"].includes(String(card.decision_state))) {
    errors.push("only candidate, needs_evidence or proposed action cards may be submitted");
  }
  if (!["low", "medium", "high", "critical"].includes(String(card.risk_tier))) {
    errors.push("risk_tier is invalid");
  }
  if (!["A0", "A1", "A2", "A3", "A4"].includes(String(card.permission_tier))) {
    errors.push("permission_tier is invalid");
  }
  if (typeof card.target_version !== "string" || card.target_version.trim().length < 1 || card.target_version.length > 200) {
    errors.push("target_version is required");
  }
  if (!Array.isArray(card.evidence_refs) || card.evidence_refs.length < 1 || card.evidence_refs.length > 100) {
    errors.push("evidence_refs must contain 1-100 references");
  }
  if (!Array.isArray(card.acceptance_criteria) || card.acceptance_criteria.length < 1) {
    errors.push("acceptance_criteria is required");
  }
  if (!Array.isArray(card.stop_conditions) || card.stop_conditions.length < 1) {
    errors.push("stop_conditions is required");
  }
  if (typeof card.rollback_plan !== "string" || card.rollback_plan.trim().length < 1) {
    errors.push("rollback_plan is required");
  }
  if (["high", "critical"].includes(String(card.risk_tier)) || card.permission_tier === "A4") {
    if (approval.state !== "pending") {
      errors.push("high/critical risk or A4 proposals must remain pending human approval");
    }
  }
  if (approval.state === "approved") {
    errors.push("proposal intake cannot accept pre-approved actions");
  }
  if (card.permission_tier === "A4" && card.autonomy_mode !== "human_approved_external") {
    errors.push("A4 requires human_approved_external autonomy_mode");
  }
  if (card.permission_tier === "A0" && card.autonomy_mode !== "read_only") {
    errors.push("A0 requires read_only autonomy_mode");
  }
  if (card.recommendation_type !== undefined && ![
    "STRATEGIC","OPERATIONAL","RISK_TREATMENT","CAPABILITY_GAP",
    "COST_EFFICIENCY","KNOWLEDGE","INNOVATION","RESILIENCE"
  ].includes(String(card.recommendation_type))) {
    errors.push("recommendation_type is invalid");
  }
  if (card.priority_score !== undefined &&
      (typeof card.priority_score !== "number" || card.priority_score < 0 || card.priority_score > 100)) {
    errors.push("priority_score must be between 0 and 100");
  }
  if (card.confidence_pct !== undefined &&
      (typeof card.confidence_pct !== "number" || card.confidence_pct < 0 || card.confidence_pct > 100)) {
    errors.push("confidence_pct must be between 0 and 100");
  }
  return errors;
}

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  const origin = req.headers.get("origin") ?? undefined;

  if (origin && !allowedOrigins.has(origin)) {
    return json({ error: "origin_not_allowed", request_id: requestId }, 403);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: headers(origin) });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method_not_allowed", request_id: requestId }, 405, origin);
  }

  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "unauthorized", request_id: requestId }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: "service_unavailable", request_id: requestId }, 503, origin);
  }

  // Server-only key. All user requests are authenticated first and scoped again by the database RPC.
  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  try {
    const { data: authData, error: authError } = await db.auth.getUser(token);
    if (authError || !authData.user || authData.user.is_anonymous) {
      return json({ error: "unauthorized", request_id: requestId }, 401, origin);
    }

    if (req.method === "GET") {
      const url = new URL(req.url);
      const tenantId = url.searchParams.get("tenant_id") ?? "";
      const systemCode = url.searchParams.get("system") ?? "QQQ";
      if (!UUID.test(tenantId) || !["Q", "Z", "QZ", "QQQ"].includes(systemCode)) {
        return json({ error: "invalid_request", request_id: requestId }, 400, origin);
      }
      const { data, error } = await db.rpc("qqq_list_action_proposals", {
        p_auth_user_id: authData.user.id,
        p_tenant_id: tenantId,
        p_system_code: systemCode,
        p_limit: 50,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "22023" ? 400 : 500;
        return json({ error: status === 500 ? "proposal_list_failed" : "access_denied", request_id: requestId }, status, origin);
      }
      return json({ request_id: requestId, ...data }, 200, origin);
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > 32768) return json({ error: "request_too_large", request_id: requestId }, 413, origin);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 32768) {
      return json({ error: "request_too_large", request_id: requestId }, 413, origin);
    }

    let body: unknown;
    try { body = JSON.parse(raw); } catch {
      return json({ error: "invalid_json", request_id: requestId }, 400, origin);
    }
    if (!isObject(body)) return json({ error: "invalid_request", request_id: requestId }, 400, origin);

    const tenantId = String(body.tenant_id ?? "");
    const agentId = String(body.agent_id ?? "");
    const subjectEntityId = String(body.subject_entity_id ?? "");
    const systemCode = String(body.system ?? "QQQ");
    if (!UUID.test(tenantId) || !UUID.test(agentId) || !UUID.test(subjectEntityId)
        || !["Q", "Z", "QZ", "QQQ"].includes(systemCode)) {
      return json({ error: "invalid_request", request_id: requestId }, 400, origin);
    }

    const cardErrors = validateCard(body.action_card);
    if (cardErrors.length) {
      return json({ error: "invalid_action_card", details: cardErrors, request_id: requestId }, 422, origin);
    }

    const { data, error } = await db.rpc("qqq_submit_action_proposal", {
      p_auth_user_id: authData.user.id,
      p_tenant_id: tenantId,
      p_system_code: systemCode,
      p_agent_id: agentId,
      p_subject_entity_id: subjectEntityId,
      p_action_card: body.action_card,
    });

    if (error) {
      if (error.code === "23505") return json({ error: "duplicate_action_id", request_id: requestId }, 409, origin);
      if (error.code === "42501") return json({ error: "proposal_not_authorized", request_id: requestId }, 403, origin);
      if (error.code === "22023") return json({ error: "invalid_action_card", request_id: requestId }, 422, origin);
      console.error(JSON.stringify({ event: "proposal_intake_failed", request_id: requestId, code: error.code }));
      return json({ error: "proposal_intake_failed", request_id: requestId }, 500, origin);
    }

    return json({
      request_id: requestId,
      ok: true,
      result: data,
      execution_enabled: false,
      message: "Proposal stored for review. No action was executed."
    }, 201, origin);
  } catch {
    return json({ error: "internal_error", request_id: requestId }, 500, origin);
  }
});
