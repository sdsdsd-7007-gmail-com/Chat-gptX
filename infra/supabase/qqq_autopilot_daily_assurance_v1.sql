-- QQQ Cloud Autopilot Daily Assurance v1
-- Internal-only daily posture check. It records state; it never runs tools or changes approvals.

create extension if not exists pg_cron;

create table if not exists omega.qqq_autopilot_health_check (
  check_id uuid primary key default gen_random_uuid(),
  project_ref text not null default 'zwtgjmlfojeapihwkkvt',
  checked_at timestamptz not null default clock_timestamp(),
  overall_status text not null check (overall_status in ('PASS','HOLD','FAIL')),
  checks jsonb not null check (jsonb_typeof(checks)='object'),
  counts jsonb not null check (jsonb_typeof(counts)='object'),
  notes text[] not null default '{}'
);

create index if not exists ix_qqq_autopilot_health_check_checked_at
  on omega.qqq_autopilot_health_check(checked_at desc);

alter table omega.qqq_autopilot_health_check enable row level security;
drop policy if exists qqq_autopilot_health_check_backend_only on omega.qqq_autopilot_health_check;
create policy qqq_autopilot_health_check_backend_only
  on omega.qqq_autopilot_health_check
  for all to service_role
  using (true)
  with check (true);

revoke all on omega.qqq_autopilot_health_check from public, anon, authenticated;
grant all on omega.qqq_autopilot_health_check to service_role;

create or replace function omega.record_qqq_autopilot_health_check()
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, omega
as $function$
declare
  v_check_id uuid;
  v_tenant_id uuid;
  v_agent_id uuid;
  v_table_rls boolean := false;
  v_backend_policy boolean := false;
  v_policy_ok boolean := false;
  v_agent_ok boolean := false;
  v_proposal_count bigint := 0;
  v_grant_count bigint := 0;
  v_run_count bigint := 0;
  v_recommendation_count bigint := 0;
  v_approval_count bigint := 0;
  v_checks jsonb;
  v_counts jsonb;
  v_status text := 'PASS';
  v_notes text[] := '{}';
begin
  select tenant_id into v_tenant_id
  from omega.organization
  where tenant_code is not null and lifecycle_status='ACTIVE'
  order by created_at
  limit 1;

  select e.entity_id into v_agent_id
  from omega.entity e
  join omega.ai_agent a on a.entity_id=e.entity_id and a.tenant_id=e.tenant_id
  where e.tenant_id=v_tenant_id
    and e.entity_code='QQQ-AUTOALL-PROPOSAL-INTAKE-V1'
    and e.deleted_at is null
    and a.agent_status='PROPOSED'
    and a.autonomy_level='RECOMMEND_ONLY'
  limit 1;

  select c.relrowsecurity into v_table_rls
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='omega' and c.relname='ai_agent_proposal_intake';

  select exists (
    select 1 from pg_policies
    where schemaname='omega'
      and tablename='ai_agent_proposal_intake'
      and policyname='qqq_proposal_service_only'
      and roles::text like '%service_role%'
  ) into v_backend_policy;

  if v_agent_id is not null then
    select exists (
      select 1 from omega.ai_agent_policy p
      where p.tenant_id=v_tenant_id
        and p.agent_id=v_agent_id
        and p.policy_version='1.0.0'
        and p.maximum_autonomy='RECOMMEND_ONLY'
        and p.active_flag=false
        and p.high_impact_approval_required=true
        and p.external_data_allowed=false
        and p.personal_data_allowed=false
        and p.max_tool_calls_per_run=0
        and p.approved_by is null
        and p.approved_at is null
    ) into v_policy_ok;

    select count(*) into v_grant_count from omega.ai_tool_grant
    where tenant_id=v_tenant_id and agent_id=v_agent_id and grant_status='ACTIVE';

    select count(*) into v_run_count from omega.ai_agent_run
    where tenant_id=v_tenant_id and agent_id=v_agent_id;

    select count(*) into v_recommendation_count from omega.recommendation_record
    where tenant_id=v_tenant_id and proposed_by is not null
      and recommendation_status in ('APPROVED','IMPLEMENTING','IMPLEMENTED');
  end if;

  v_agent_ok := (v_agent_id is not null);

  select count(*) into v_proposal_count
  from omega.ai_agent_proposal_intake
  where tenant_id=v_tenant_id;

  select count(*) into v_approval_count
  from omega.human_approval
  where tenant_id=v_tenant_id
    and subject_type='AI_AGENT_PROPOSAL_INTAKE';

  v_checks := jsonb_build_object(
    'tenant_available', v_tenant_id is not null,
    'proposal_table_rls_enabled', coalesce(v_table_rls,false),
    'service_role_only_policy', v_backend_policy,
    'proposal_agent_proposed_recommend_only', v_agent_ok,
    'agent_policy_inactive_zero_tool', v_policy_ok,
    'active_tool_grants_zero', v_grant_count=0,
    'agent_runs_zero', v_run_count=0
  );

  v_counts := jsonb_build_object(
    'proposals', v_proposal_count,
    'active_tool_grants', v_grant_count,
    'agent_runs', v_run_count,
    'approved_or_implementing_recommendations', v_recommendation_count,
    'agent_proposal_approvals', v_approval_count
  );

  if v_tenant_id is null then
    v_status := 'FAIL';
    v_notes := array_append(v_notes,'No active QQQ tenant was found');
  elsif not (coalesce(v_table_rls,false) and v_backend_policy and v_agent_ok and v_policy_ok)
        or v_grant_count>0 or v_run_count>0 then
    v_status := 'HOLD';
    v_notes := array_append(v_notes,'One or more restricted autonomy invariants require review');
  end if;

  insert into omega.qqq_autopilot_health_check
    (overall_status,checks,counts,notes)
  values
    (v_status,v_checks,v_counts,v_notes)
  returning check_id into v_check_id;

  return v_check_id;
end;
$function$;

revoke all on function omega.record_qqq_autopilot_health_check() from public, anon, authenticated;
grant execute on function omega.record_qqq_autopilot_health_check() to postgres, service_role;

do $schedule$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname='qqq-autopilot-daily-health-check';
  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
  perform cron.schedule(
    'qqq-autopilot-daily-health-check',
    '0 5 * * *',
    'select omega.record_qqq_autopilot_health_check();'
  );
end;
$schedule$;
