-- Migration 202611241016xx / qqq_proposal_intake_authenticated_owner_read_policy_v3
-- Create a future-safe authenticated-owner SELECT policy. No table privileges
-- are granted to authenticated; this is defense-in-depth if a read grant is
-- explicitly introduced later. All current read/write calls use scoped RPCs.

alter table omega.ai_agent_proposal_intake enable row level security;
drop policy if exists tenant_isolation on omega.ai_agent_proposal_intake;
drop policy if exists qqq_proposal_owner_select on omega.ai_agent_proposal_intake;

create policy qqq_proposal_owner_select
on omega.ai_agent_proposal_intake
for select
to authenticated
using (
  exists (
    select 1
    from omega.principal p
    join omega.tenant_membership m
      on m.principal_id = p.principal_id
     and m.tenant_id = omega.ai_agent_proposal_intake.tenant_id
    join omega.tenant_system_access a
      on a.principal_id = p.principal_id
     and a.tenant_id = omega.ai_agent_proposal_intake.tenant_id
     and a.system_code = 'QQQ'
    where p.principal_id = omega.ai_agent_proposal_intake.submitted_by
      and p.identity_provider = 'supabase'
      and p.subject_key = (select auth.uid())::text
      and p.is_active = true
      and m.membership_status = 'ACTIVE'
      and m.valid_from <= clock_timestamp()
      and (m.valid_to is null or m.valid_to > clock_timestamp())
      and a.access_status = 'ACTIVE'
      and a.access_role in ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR')
      and a.valid_from <= clock_timestamp()
      and (a.valid_to is null or a.valid_to > clock_timestamp())
  )
);

revoke all on omega.ai_agent_proposal_intake from public, anon, authenticated;
grant all on omega.ai_agent_proposal_intake to service_role;
