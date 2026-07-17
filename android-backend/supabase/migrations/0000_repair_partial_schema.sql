create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typnamespace = 'public'::regnamespace and typname = 'meta_connection_status') then
    create type public.meta_connection_status as enum ('not_connected', 'connected', 'needs_attention');
  end if;

  if not exists (select 1 from pg_type where typnamespace = 'public'::regnamespace and typname = 'campaign_status') then
    create type public.campaign_status as enum ('draft', 'queued', 'live', 'paused', 'failed');
  end if;

  if not exists (select 1 from pg_type where typnamespace = 'public'::regnamespace and typname = 'job_status') then
    create type public.job_status as enum ('queued', 'processing', 'completed', 'failed');
  end if;
end $$;

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  phone text not null,
  meta_status public.meta_connection_status not null default 'not_connected',
  daily_budget_cap_rupees integer not null default 500 check (daily_budget_cap_rupees > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses
  add column if not exists meta_business_id text,
  add column if not exists meta_ad_account_id text,
  add column if not exists meta_page_id text,
  add column if not exists meta_access_token text,
  add column if not exists meta_token_expires_at timestamptz;

create table if not exists public.business_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists business_users_business_id_idx on public.business_users(business_id);

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  channel text not null check (channel in ('android', 'whatsapp')),
  author text not null check (author in ('user', 'assistant')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_business_created_idx
  on public.chat_messages(business_id, created_at);

create table if not exists public.campaign_drafts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  session_id uuid references public.chat_sessions(id) on delete set null,
  action_type text not null,
  title text not null,
  daily_budget_rupees integer check (daily_budget_rupees > 0),
  intent_snapshot jsonb not null default '{}'::jsonb,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  draft_id uuid references public.campaign_drafts(id) on delete set null,
  meta_campaign_id text,
  title text not null,
  status public.campaign_status not null default 'draft',
  daily_budget_rupees integer not null check (daily_budget_rupees > 0),
  lead_count integer not null default 0 check (lead_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.campaigns
  add column if not exists business_id uuid,
  add column if not exists draft_id uuid,
  add column if not exists meta_campaign_id text,
  add column if not exists title text,
  add column if not exists daily_budget_rupees integer,
  add column if not exists lead_count integer not null default 0,
  add column if not exists meta_ad_set_id text,
  add column if not exists meta_ad_id text,
  add column if not exists impressions integer not null default 0,
  add column if not exists clicks integer not null default 0,
  add column if not exists spend_rupees numeric not null default 0,
  add column if not exists last_synced_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists campaigns_business_created_idx
  on public.campaigns(business_id, created_at desc);

create unique index if not exists campaigns_draft_id_unique_idx
  on public.campaigns(draft_id)
  where draft_id is not null;

create index if not exists campaigns_meta_campaign_id_idx
  on public.campaigns(meta_campaign_id)
  where meta_campaign_id is not null;

create index if not exists campaigns_meta_ad_id_idx
  on public.campaigns(meta_ad_id)
  where meta_ad_id is not null;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  name text,
  phone text,
  email text,
  source text,
  meta_lead_id text unique,
  created_at timestamptz not null default now()
);

alter table public.leads
  add column if not exists business_id uuid,
  add column if not exists campaign_id uuid,
  add column if not exists name text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists source text,
  add column if not exists meta_lead_id text,
  add column if not exists raw_payload jsonb not null default '{}'::jsonb,
  add column if not exists created_at timestamptz not null default now();

create index if not exists leads_business_created_idx
  on public.leads(business_id, created_at desc);

create table if not exists public.job_queue (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_type text not null,
  payload jsonb not null,
  status public.job_status not null default 'queued',
  retry_count integer not null default 0 check (retry_count >= 0),
  idempotency_key text not null unique,
  last_error text,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  locked_at timestamptz,
  completed_at timestamptz
);

create index if not exists job_queue_available_idx on public.job_queue(status, available_at);

create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null check (platform = 'android'),
  updated_at timestamptz not null default now()
);

alter table public.businesses enable row level security;
alter table public.business_users enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.campaign_drafts enable row level security;
alter table public.campaigns enable row level security;
alter table public.leads enable row level security;
alter table public.job_queue enable row level security;
alter table public.device_tokens enable row level security;

create or replace function public.current_business_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select business_id
  from public.business_users
  where user_id = auth.uid()
$$;

drop policy if exists "members can read their business" on public.businesses;
create policy "members can read their business" on public.businesses
  for select using (id = public.current_business_id());

drop policy if exists "members can read their membership" on public.business_users;
create policy "members can read their membership" on public.business_users
  for select using (user_id = auth.uid());

drop policy if exists "members can read their chat sessions" on public.chat_sessions;
create policy "members can read their chat sessions" on public.chat_sessions
  for select using (business_id = public.current_business_id());

drop policy if exists "members can read their chat messages" on public.chat_messages;
create policy "members can read their chat messages" on public.chat_messages
  for select using (business_id = public.current_business_id());

drop policy if exists "members can read their campaign drafts" on public.campaign_drafts;
create policy "members can read their campaign drafts" on public.campaign_drafts
  for select using (business_id = public.current_business_id());

drop policy if exists "members can read their campaigns" on public.campaigns;
create policy "members can read their campaigns" on public.campaigns
  for select using (business_id = public.current_business_id());

drop policy if exists "members can read their leads" on public.leads;
create policy "members can read their leads" on public.leads
  for select using (business_id = public.current_business_id());

revoke all on public.job_queue from anon, authenticated;
revoke all on public.device_tokens from anon, authenticated;

alter type public.campaign_status add value if not exists 'in_review';
