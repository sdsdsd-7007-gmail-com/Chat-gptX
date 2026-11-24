-- QQQ staging proposal queue v1.
-- This queue stores proposals only. It has no execution, approval, payment, deployment,
-- credential-management, or external-integration capability.

create table if not exists public.qqq_action_queue (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  action_id text not null
    check (action_id ~ '^QAI-ACT-[0-9]{3,}$'),
  title text not null
    check (char_length(title) between 1 and 200),
  payload jsonb not null
    check (jsonb_typeof(payload) = 'object'),
  queue_state text not null default 'proposed'
    check (queue_state = 'proposed'),
  created_at timestamptz not null default now(),
  constraint qqq_action_queue_owner_action_unique unique (created_by, action_id),
  constraint qqq_action_queue_payload_id_matches check (payload->>'action_id' = action_id),
  constraint qqq_action_queue_payload_title_matches check (payload->>'title' = title),
  constraint qqq_action_queue_proposal_state_only check (
    payload->>'decision_state' in ('candidate', 'needs_evidence', 'proposed')
  ),
  constraint qqq_action_queue_evidence_required check (
    jsonb_typeof(payload->'evidence_refs') = 'array'
    and jsonb_array_length(payload->'evidence_refs') > 0
  ),
  constraint qqq_action_queue_high_risk_pending check (
    (
      payload->>'risk_tier' not in ('high', 'critical')
      and payload->>'permission_tier' <> 'A4'
    )
    or payload #>> '{approval,state}' = 'pending'
  )
);

create index if not exists qqq_action_queue_owner_created_idx
  on public.qqq_action_queue (created_by, created_at desc);

alter table public.qqq_action_queue enable row level security;

revoke all on table public.qqq_action_queue from anon;
revoke all on table public.qqq_action_queue from public;
grant select, insert on table public.qqq_action_queue to authenticated;

drop policy if exists qqq_action_queue_select_own on public.qqq_action_queue;
create policy qqq_action_queue_select_own
  on public.qqq_action_queue
  for select
  to authenticated
  using ((select auth.uid()) = created_by);

drop policy if exists qqq_action_queue_insert_own_proposal on public.qqq_action_queue;
create policy qqq_action_queue_insert_own_proposal
  on public.qqq_action_queue
  for insert
  to authenticated
  with check (
    (select auth.uid()) = created_by
    and queue_state = 'proposed'
  );

comment on table public.qqq_action_queue is
  'QQQ proposal intake only. Rows are user-owned proposals and are not executable commands.';
comment on column public.qqq_action_queue.payload is
  'Versioned QQQ Action Card JSON. Treat as untrusted input until separately evaluated.';
comment on column public.qqq_action_queue.queue_state is
  'Fixed to proposed in v1. No worker or automation may advance this state without a separate approved design.';
