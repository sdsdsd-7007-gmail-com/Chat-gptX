import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

type JsonObject = Record<string, unknown>;

function json(body: JsonObject, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function getPublishableKey(): string | null {
  const keyJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keyJson) {
    try {
      const parsed = JSON.parse(keyJson) as Record<string, string>;
      if (typeof parsed.default === "string" && parsed.default.length > 0) {
        return parsed.default;
      }
    } catch {
      return null;
    }
  }
  // Compatibility fallback for projects that have not migrated from legacy keys.
  return Deno.env.get("SUPABASE_ANON_KEY") ?? null;
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateProposal(card: unknown): string[] {
  if (!isObject(card)) return ["action_card must be a JSON object"];

  const errors: string[] = [];
  const actionId = card.action_id;
  const title = card.title;
  const decisionState = card.decision_state;
  const riskTier = card.risk_tier;
  const permissionTier = card.permission_tier;
  const approval = isObject(card.approval) ? card.approval : {};

  if (typeof actionId !== "string" || !/^QAI-ACT-[0-9]{3,}$/.test(actionId)) {
    errors.push("action_id must use QAI-ACT-NNN format");
  }
  if (typeof title !== "string" || title.trim().length < 1 || title.length > 200) {
    errors.push("title must contain 1-200 characters");
  }
  if (!["candidate", "needs_evidence", "proposed"].includes(String(decisionState))) {
    errors.push("decision_state must remain candidate, needs_evidence or proposed");
  }
  if (!["low", "medium", "high", "critical"].includes(String(riskTier))) {
    errors.push("risk_tier is invalid");
  }
  if (!["A0", "A1", "A2", "A3", "A4"].includes(String(permissionTier))) {
    errors.push("permission_tier is invalid");
  }
  if (!Array.isArray(card.evidence_refs) || card.evidence_refs.length < 1 || card.evidence_refs.length > 100) {
    errors.push("evidence_refs must contain 1-100 source references");
  }
  if (String(riskTier) === "high" || String(riskTier) === "critical" || String(permissionTier) === "A4") {
    if (approval.state !== "pending") {
      errors.push("high/critical risk and A4 proposals must remain pending human approval");
    }
  }
  if (String(permissionTier) === "A4" && card.autonomy_mode !== "human_approved_external") {
    errors.push("A4 requires human_approved_external autonomy_mode");
  }
  if (String(permissionTier) === "A0" && card.autonomy_mode !== "read_only") {
    errors.push("A0 requires read_only autonomy_mode");
  }
  return errors;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return json({ error: "unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  if (!supabaseUrl || !publishableKey) {
    return json({ error: "server_configuration_incomplete" }, 500);
  }

  // User-scoped client: every table operation is subject to the caller's RLS policies.
  const supabase = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: "unauthorized" }, 401);
    const userId = userData.user.id;

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("qqq_action_queue")
        .select("id, action_id, title, payload, queue_state, created_at")
        .eq("created_by", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return json({ error: "queue_read_failed" }, 500);
      return json({ ok: true, items: data ?? [], execution_enabled: false });
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > 32768) return json({ error: "payload_too_large" }, 413);

    const raw = await req.text();
    if (raw.length > 32768) return json({ error: "payload_too_large" }, 413);

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "invalid_json" }, 400);
    }
    if (!isObject(body) || !("action_card" in body)) {
      return json({ error: "action_card_required" }, 400);
    }

    const card = body.action_card;
    const validationErrors = validateProposal(card);
    if (validationErrors.length > 0) {
      return json({ error: "invalid_proposal", details: validationErrors }, 422);
    }

    const { data, error } = await supabase
      .from("qqq_action_queue")
      .insert({
        created_by: userId,
        action_id: card.action_id,
        title: card.title,
        payload: card,
        queue_state: "proposed",
      })
      .select("id, action_id, title, queue_state, created_at")
      .single();

    if (error?.code === "23505") {
      return json({ error: "duplicate_action_id_for_user" }, 409);
    }
    if (error || !data) return json({ error: "queue_write_failed" }, 500);

    return json({ ok: true, proposal: data, execution_enabled: false }, 201);
  } catch {
    // Avoid returning provider/database details to clients.
    return json({ error: "internal_error" }, 500);
  }
});
