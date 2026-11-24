-- Migration 202611241015xx / qqq_proposal_intake_service_role_only_v2
-- Remove the broad PUBLIC policy from the proposal-intake table. Client roles
-- have no direct grants; access remains through authenticated and scoped RPCs.

alter table omega.ai_agent_proposal_intake enable row level security;
drop policy if exists tenant_isolation on omega.ai_agent_proposal_intake;
revoke all on omega.ai_agent_proposal_intake from public, anon, authenticated;
grant all on omega.ai_agent_proposal_intake to service_role;
