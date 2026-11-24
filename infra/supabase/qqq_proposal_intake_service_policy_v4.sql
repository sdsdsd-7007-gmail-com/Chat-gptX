-- Migration 202611241022xx / qqq_proposal_intake_service_policy_v4
-- Remove client-role policy because direct access remains denied. Retain one
-- backend-only policy as an explicit RLS boundary. The Edge Function still
-- authenticates the user and the SQL RPC validates tenant and agent scope.

alter table omega.ai_agent_proposal_intake enable row level security;
drop policy if exists qqq_proposal_owner_select on omega.ai_agent_proposal_intake;
drop policy if exists qqq_proposal_service_only on omega.ai_agent_proposal_intake;

create policy qqq_proposal_service_only
on omega.ai_agent_proposal_intake
for all
to service_role
using (true)
with check (true);

revoke all on omega.ai_agent_proposal_intake from public, anon, authenticated;
grant all on omega.ai_agent_proposal_intake to service_role;
