-- Applied Supabase migration: 20261124101223 / qqq_cloud_autopilot_proposal_intake_v1
-- Environment: QQQ OMEGA X - STAGING. Extends existing omega schema.

create table if not exists omega.ai_agent_proposal_intake (
  proposal_id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  agent_id uuid not null,
  recommendation_id uuid not null,
  action_id text not null check (action_id ~ '^QAI-ACT-[0-9]{3,}$'),
  target_version text not null check (length(btrim(target_version)) between 1 and 200),
  action_card jsonb not null check (jsonb_typeof(action_card) = 'object'),
  submitted_by uuid not null,
  proposal_status varchar(20) not null default 'PROPOSED' check (proposal_status = 'PROPOSED'),
  created_at timestamptz not null default clock_timestamp(),
  constraint ai_agent_proposal_intake_tenant_action_key unique (tenant_id, action_id),
  constraint ai_agent_proposal_intake_tenant_recommendation_key unique (tenant_id, recommendation_id),
  constraint ai_agent_proposal_intake_tenant_fkey foreign key (tenant_id) references omega.organization(tenant_id),
  constraint ai_agent_proposal_intake_agent_fkey foreign key (tenant_id, agent_id) references omega.entity(tenant_id, entity_id),
  constraint ai_agent_proposal_intake_recommendation_fkey foreign key (tenant_id, recommendation_id) references omega.recommendation_record(tenant_id, recommendation_id),
  constraint ai_agent_proposal_intake_submitter_fkey foreign key (submitted_by) references omega.principal(principal_id)
);
create index if not exists ix_ai_agent_proposal_intake_tenant_created on omega.ai_agent_proposal_intake(tenant_id, created_at desc);
create index if not exists ix_ai_agent_proposal_intake_tenant_submitter on omega.ai_agent_proposal_intake(tenant_id, submitted_by, created_at desc);

alter table omega.ai_agent_proposal_intake enable row level security;
drop policy if exists tenant_isolation on omega.ai_agent_proposal_intake;
create policy tenant_isolation on omega.ai_agent_proposal_intake
  for all to public using (tenant_id = omega.current_tenant_id())
  with check (tenant_id = omega.current_tenant_id());
revoke all on omega.ai_agent_proposal_intake from public, anon, authenticated;
grant all on omega.ai_agent_proposal_intake to service_role;
CREATE OR REPLACE FUNCTION public.qqq_submit_action_proposal(p_auth_user_id uuid, p_tenant_id uuid, p_system_code text, p_agent_id uuid, p_subject_entity_id uuid, p_action_card jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'omega'
AS $function$
declare
  v_principal_id uuid;
  v_access_role text;
  v_agent_status text;
  v_agent_autonomy text;
  v_policy_autonomy text;
  v_policy_high_impact boolean;
  v_policy_external boolean;
  v_policy_personal boolean;
  v_policy_tool_limit integer;
  v_recommendation_id uuid;
  v_proposal_id uuid;
  v_action_id text;
  v_title text;
  v_description text;
  v_risk text;
  v_permission text;
  v_autonomy_mode text;
  v_target_version text;
  v_decision_state text;
  v_recommendation_type text;
  v_priority numeric;
  v_confidence numeric;
  v_effort numeric;
  v_effort_band text;
  v_impact_class text;
  v_expected_outcome text;
  v_evidence_summary text;
  v_potential_consequences text;
  v_expected_result text;
  v_approval_state text;
begin
  if p_auth_user_id is null or p_tenant_id is null or p_agent_id is null
     or p_subject_entity_id is null or p_action_card is null
     or jsonb_typeof(p_action_card) <> 'object'
     or p_system_code not in ('Q','Z','QZ','QQQ') then
    raise exception 'invalid proposal request' using errcode = '22023';
  end if;

  v_action_id := p_action_card->>'action_id';
  v_title := p_action_card->>'title';
  v_description := p_action_card->>'description';
  v_risk := p_action_card->>'risk_tier';
  v_permission := p_action_card->>'permission_tier';
  v_autonomy_mode := p_action_card->>'autonomy_mode';
  v_target_version := p_action_card->>'target_version';
  v_decision_state := p_action_card->>'decision_state';
  v_recommendation_type := coalesce(p_action_card->>'recommendation_type', 'OPERATIONAL');
  v_approval_state := p_action_card #>> '{approval,state}';

  if p_action_card->>'schema_version' <> '1.0'
     or v_action_id is null or v_action_id !~ '^QAI-ACT-[0-9]{3,}$'
     or v_title is null or length(btrim(v_title)) not between 1 and 200
     or v_description is null or length(btrim(v_description)) = 0
     or v_risk not in ('low','medium','high','critical')
     or v_permission not in ('A0','A1','A2','A3','A4')
     or v_decision_state not in ('candidate','needs_evidence','proposed')
     or v_target_version is null or length(btrim(v_target_version)) not between 1 and 200
     or jsonb_typeof(p_action_card->'evidence_refs') <> 'array'
     or jsonb_array_length(p_action_card->'evidence_refs') < 1
     or jsonb_typeof(p_action_card->'acceptance_criteria') <> 'array'
     or jsonb_array_length(p_action_card->'acceptance_criteria') < 1
     or jsonb_typeof(p_action_card->'stop_conditions') <> 'array'
     or jsonb_array_length(p_action_card->'stop_conditions') < 1
     or coalesce(length(btrim(p_action_card->>'rollback_plan')),0) = 0
     or v_recommendation_type not in (
       'STRATEGIC','OPERATIONAL','RISK_TREATMENT','CAPABILITY_GAP',
       'COST_EFFICIENCY','KNOWLEDGE','INNOVATION','RESILIENCE'
     ) then
    raise exception 'invalid action card' using errcode = '22023';
  end if;

  if v_decision_state not in ('candidate','needs_evidence','proposed')
     or coalesce(p_action_card->>'result_evidence','[]') <> '[]' then
    raise exception 'proposal intake accepts candidate proposals only' using errcode = '22023';
  end if;

  if (v_risk in ('high','critical') or v_permission = 'A4')
     and v_approval_state <> 'pending' then
    raise exception 'high-impact or A4 proposal must remain pending human approval'
      using errcode = '42501';
  end if;

  if v_approval_state = 'approved' then
    raise exception 'proposal intake cannot accept pre-approved actions' using errcode = '42501';
  end if;

  if (v_permission = 'A4' and v_autonomy_mode <> 'human_approved_external')
     or (v_permission = 'A0' and v_autonomy_mode <> 'read_only') then
    raise exception 'permission tier and autonomy mode do not match' using errcode = '22023';
  end if;

  if not exists (
    select 1 from omega.organization
    where tenant_id = p_tenant_id and lifecycle_status = 'ACTIVE'
  ) or not exists (
    select 1 from omega.system_scope
    where system_code = p_system_code and lifecycle_status = 'ACTIVE'
  ) then
    raise exception 'tenant or system scope unavailable' using errcode = '42501';
  end if;

  select principal_id into v_principal_id
  from omega.principal
  where identity_provider = 'supabase'
    and subject_key = p_auth_user_id::text
    and is_active = true;

  if v_principal_id is null then
    raise exception 'authenticated user is not mapped to an active QQQ principal'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from omega.tenant_membership
    where tenant_id = p_tenant_id
      and principal_id = v_principal_id
      and membership_status = 'ACTIVE'
      and valid_from <= clock_timestamp()
      and (valid_to is null or valid_to > clock_timestamp())
  ) then
    raise exception 'active tenant membership required' using errcode = '42501';
  end if;

  select access_role into v_access_role
  from omega.tenant_system_access
  where tenant_id = p_tenant_id
    and principal_id = v_principal_id
    and system_code = p_system_code
    and access_status = 'ACTIVE'
    and valid_from <= clock_timestamp()
    and (valid_to is null or valid_to > clock_timestamp());

  if v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST') then
    raise exception 'write-capable system access required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from omega.entity
    where tenant_id = p_tenant_id
      and entity_id = p_subject_entity_id
      and deleted_at is null
  ) then
    raise exception 'subject entity not found in tenant' using errcode = '42501';
  end if;

  select a.agent_status, a.autonomy_level, p.maximum_autonomy,
         p.high_impact_approval_required, p.external_data_allowed,
         p.personal_data_allowed, p.max_tool_calls_per_run
    into v_agent_status, v_agent_autonomy, v_policy_autonomy,
         v_policy_high_impact, v_policy_external, v_policy_personal,
         v_policy_tool_limit
  from omega.ai_agent a
  join omega.ai_agent_policy p
    on p.tenant_id = a.tenant_id and p.agent_id = a.entity_id
  where a.tenant_id = p_tenant_id
    and a.entity_id = p_agent_id
    and a.service_owner_id = v_principal_id
    and a.agent_status in ('PROPOSED','TESTING','APPROVED','ACTIVE')
    and a.autonomy_level in ('READ_ONLY','RECOMMEND_ONLY')
    and p.policy_version = '1.0.0'
    and p.active_flag = false
    and p.maximum_autonomy in ('READ_ONLY','RECOMMEND_ONLY')
    and p.high_impact_approval_required = true
    and p.external_data_allowed = false
    and p.personal_data_allowed = false
    and p.max_tool_calls_per_run = 0
  limit 1;

  if v_agent_status is null or v_agent_autonomy <> v_policy_autonomy
     or v_policy_high_impact is distinct from true
     or v_policy_external is distinct from false
     or v_policy_personal is distinct from false
     or v_policy_tool_limit <> 0 then
    raise exception 'agent is not registered under the restricted proposal-only policy'
      using errcode = '42501';
  end if;

  v_effort := coalesce((p_action_card->>'estimated_effort_hours')::numeric, 0);
  v_effort_band := case
    when v_effort <= 2 then 'LOW'
    when v_effort <= 8 then 'MEDIUM'
    when v_effort <= 40 then 'HIGH'
    else 'VERY_HIGH'
  end;

  v_priority := case
    when jsonb_typeof(p_action_card->'priority_score') = 'number'
      then (p_action_card->>'priority_score')::numeric
    else 50
  end;
  v_confidence := case
    when jsonb_typeof(p_action_card->'confidence_pct') = 'number'
      then (p_action_card->>'confidence_pct')::numeric
    else null
  end;

  if v_priority < 0 or v_priority > 100
     or (v_confidence is not null and (v_confidence < 0 or v_confidence > 100)) then
    raise exception 'priority or confidence score outside permitted range'
      using errcode = '22023';
  end if;

  v_impact_class := case v_risk
    when 'critical' then 'CRITICAL'
    when 'high' then 'HIGH'
    when 'medium' then 'MEDIUM'
    else 'LOW'
  end;
  v_expected_outcome := coalesce(p_action_card->>'expected_outcome','');
  v_evidence_summary := p_action_card->'evidence_refs'::text;
  v_potential_consequences := jsonb_build_object(
    'risk_tier', v_risk,
    'permission_tier', v_permission,
    'autonomy_mode', v_autonomy_mode,
    'approval_state', v_approval_state,
    'stop_conditions', p_action_card->'stop_conditions',
    'rollback_plan', p_action_card->>'rollback_plan'
  )::text;
  select string_agg(value, E'\n' order by ordinality)
    into v_expected_result
  from jsonb_array_elements_text(p_action_card->'acceptance_criteria')
       with ordinality as criteria(value, ordinality);

  insert into omega.recommendation_record (
    tenant_id, subject_entity_id, recommendation_title, recommendation_text,
    recommendation_type, expected_impact, potential_consequences, expected_result,
    effort_estimate, priority_score, confidence_pct, evidence_summary,
    approval_required, recommendation_status, proposed_by
  ) values (
    p_tenant_id, p_subject_entity_id, v_title, v_description,
    v_recommendation_type, v_expected_outcome, v_potential_consequences,
    coalesce(v_expected_result,''), v_effort_band, v_priority, v_confidence,
    v_evidence_summary, true, 'PROPOSED', v_principal_id
  ) returning recommendation_id into v_recommendation_id;

  insert into omega.ai_agent_proposal_intake (
    tenant_id, agent_id, recommendation_id, action_id, target_version,
    action_card, submitted_by
  ) values (
    p_tenant_id, p_agent_id, v_recommendation_id, v_action_id, v_target_version,
    p_action_card, v_principal_id
  ) returning proposal_id into v_proposal_id;

  return jsonb_build_object(
    'proposal_id', v_proposal_id,
    'recommendation_id', v_recommendation_id,
    'action_id', v_action_id,
    'proposal_status', 'PROPOSED',
    'approval_required', true,
    'execution_enabled', false
  );
exception
  when unique_violation then
    raise exception 'duplicate action_id for this tenant' using errcode = '23505';
end;
$function$


CREATE OR REPLACE FUNCTION public.qqq_list_action_proposals(p_auth_user_id uuid, p_tenant_id uuid, p_system_code text, p_limit integer DEFAULT 25)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'omega'
AS $function$
declare
  v_principal_id uuid;
  v_access_role text;
  v_items jsonb;
  v_limit integer := least(greatest(coalesce(p_limit,25),1),50);
begin
  if p_auth_user_id is null or p_tenant_id is null
     or p_system_code not in ('Q','Z','QZ','QQQ') then
    raise exception 'invalid list request' using errcode = '22023';
  end if;

  select principal_id into v_principal_id
  from omega.principal
  where identity_provider = 'supabase'
    and subject_key = p_auth_user_id::text
    and is_active = true;

  if v_principal_id is null then
    raise exception 'authenticated user is not mapped to an active QQQ principal'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from omega.tenant_membership
    where tenant_id = p_tenant_id
      and principal_id = v_principal_id
      and membership_status = 'ACTIVE'
      and valid_from <= clock_timestamp()
      and (valid_to is null or valid_to > clock_timestamp())
  ) then
    raise exception 'active tenant membership required' using errcode = '42501';
  end if;

  select access_role into v_access_role
  from omega.tenant_system_access
  where tenant_id = p_tenant_id
    and principal_id = v_principal_id
    and system_code = p_system_code
    and access_status = 'ACTIVE'
    and valid_from <= clock_timestamp()
    and (valid_to is null or valid_to > clock_timestamp());

  if v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR') then
    raise exception 'system access required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb)
  into v_items
  from (
    select proposal_id, action_id, recommendation_id, target_version,
           proposal_status, created_at, action_card
    from omega.ai_agent_proposal_intake
    where tenant_id = p_tenant_id
      and submitted_by = v_principal_id
    order by created_at desc
    limit v_limit
  ) q;

  return jsonb_build_object(
    'tenant_id', p_tenant_id,
    'system', p_system_code,
    'count', jsonb_array_length(v_items),
    'items', v_items,
    'execution_enabled', false
  );
end;
$function$


revoke all on function public.qqq_submit_action_proposal(uuid,uuid,text,uuid,uuid,jsonb) from public, anon, authenticated;
revoke all on function public.qqq_list_action_proposals(uuid,uuid,text,integer) from public, anon, authenticated;
grant execute on function public.qqq_submit_action_proposal(uuid,uuid,text,uuid,uuid,jsonb) to service_role;
grant execute on function public.qqq_list_action_proposals(uuid,uuid,text,integer) to service_role;

-- Idempotent registration of a proposed and inactive zero-tool agent profile.
do $seed$
declare
  v_tenant_id uuid; v_principal_id uuid; v_root_entity_id uuid; v_agent_entity_id uuid;
  v_tenant_count integer; v_principal_count integer;
begin
  select count(*) into v_tenant_count from omega.organization where lifecycle_status='ACTIVE';
  if v_tenant_count <> 1 then raise exception 'Expected exactly one active staging tenant'; end if;
  select tenant_id into v_tenant_id from omega.organization where lifecycle_status='ACTIVE';

  select count(*) into v_principal_count from omega.principal p
    where p.identity_provider='supabase' and p.is_active
      and exists (select 1 from auth.users u where u.id::text=p.subject_key);
  if v_principal_count <> 1 then raise exception 'Expected exactly one active Supabase-mapped QQQ principal'; end if;
  select principal_id into v_principal_id from omega.principal p
    where p.identity_provider='supabase' and p.is_active
      and exists (select 1 from auth.users u where u.id::text=p.subject_key);

  if not exists (
    select 1 from omega.tenant_membership
    where tenant_id=v_tenant_id and principal_id=v_principal_id and membership_status='ACTIVE'
      and valid_from<=clock_timestamp() and (valid_to is null or valid_to>clock_timestamp())
  ) or not exists (
    select 1 from omega.tenant_system_access
    where tenant_id=v_tenant_id and principal_id=v_principal_id and system_code='QQQ'
      and access_status='ACTIVE' and access_role in ('OWNER','ADMIN')
      and valid_from<=clock_timestamp() and (valid_to is null or valid_to>clock_timestamp())
  ) then raise exception 'Active QQQ membership and OWNER/ADMIN grant required'; end if;

  insert into omega.entity (
    tenant_id,entity_type_code,entity_code,entity_name,description,purpose_statement,
    owner_principal_id,lifecycle_status,data_classification,created_by,modified_by
  ) values (
    v_tenant_id,'PORTFOLIO','QQQ-CLOUD-AUTOPILOT-ROOT','QQQ Cloud Autopilot Portfolio',
    'Staging portfolio for proposal-only cloud autopilot foundations.',
    'Govern discovery, evaluation and proposal intake without enabling autonomous external actions.',
    v_principal_id,'PLANNED','INTERNAL',v_principal_id,v_principal_id
  ) on conflict (tenant_id,entity_code) do nothing;
  select entity_id into v_root_entity_id from omega.entity
    where tenant_id=v_tenant_id and entity_code='QQQ-CLOUD-AUTOPILOT-ROOT' and deleted_at is null;

  insert into omega.entity (
    tenant_id,entity_type_code,entity_code,entity_name,description,purpose_statement,
    owner_principal_id,lifecycle_status,data_classification,parent_entity_id,created_by,modified_by
  ) values (
    v_tenant_id,'AI_AGENT','QQQ-AUTOALL-PROPOSAL-INTAKE-V1','QQQ AUTO-ALL Proposal Intake',
    'Proposed restricted agent profile. No model execution, tool grants or autonomous actions are enabled.',
    'Accept authenticated, evidence-backed action proposals for human review; never execute tools or approve itself.',
    v_principal_id,'PLANNED','INTERNAL',v_root_entity_id,v_principal_id,v_principal_id
  ) on conflict (tenant_id,entity_code) do nothing;
  select entity_id into v_agent_entity_id from omega.entity
    where tenant_id=v_tenant_id and entity_code='QQQ-AUTOALL-PROPOSAL-INTAKE-V1' and deleted_at is null;

  insert into omega.ai_agent (
    entity_id,tenant_id,agent_role,autonomy_level,business_purpose,service_owner_id,agent_status
  ) values (
    v_agent_entity_id,v_tenant_id,'INTELLIGENCE','RECOMMEND_ONLY',
    'Authenticated proposal intake and evidence-linked recommendation recording. No tool execution, external data access, personal data access or self-approval.',
    v_principal_id,'PROPOSED'
  ) on conflict (entity_id) do nothing;
  insert into omega.ai_agent_policy (
    tenant_id,agent_id,policy_version,maximum_autonomy,high_impact_approval_required,
    external_data_allowed,personal_data_allowed,max_tool_calls_per_run,max_run_seconds,
    policy_document_uri,active_flag,approved_by,approved_at
  ) values (
    v_tenant_id,v_agent_entity_id,'1.0.0','RECOMMEND_ONLY',true,false,false,0,60,
    'https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/main/docs/QQQ-CLOUD-AUTOPILOT-STAGING.md',
    false,null,null
  ) on conflict (tenant_id,agent_id,policy_version) do nothing;
end;
$seed$;
