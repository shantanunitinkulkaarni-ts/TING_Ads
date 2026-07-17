create extension if not exists pgcrypto;

create type public.meta_connection_status as enum ('not_connected', 'connected', 'needs_attention');
create type public.campaign_status as enum ('draft', 'queued', 'live', 'paused', 'failed');
create type public.job_status as enum ('queued', 'processing', 'completed', 'failed');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  phone text not null,
  meta_status public.meta_connection_status not null default 'not_connected',
  daily_budget_cap_rupees integer not null default 500 check (daily_budget_cap_rupees > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  pin_hash text not null,
  created_at timestamptz not null default now()
);
create index business_users_business_id_idx on public.business_users(business_id);

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  channel text not null check (channel in ('android', 'whatsapp')),
  author text not null check (author in ('user', 'assistant')),
  body text not null,
  created_at timestamptz not null default now()
);
create index chat_messages_business_created_idx
  on public.chat_messages(business_id, created_at);

create table public.campaign_drafts (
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

create table public.campaigns (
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
create index campaigns_business_created_idx
  on public.campaigns(business_id, created_at desc);

create table public.leads (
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
create index leads_business_created_idx
  on public.leads(business_id, created_at desc);

create table public.job_queue (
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
  updated_at timestamptz not null default now()
);
create index job_queue_available_idx on public.job_queue(status, available_at);

create table public.device_tokens (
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

create function public.current_business_id()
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

create policy "members can read their business" on public.businesses
  for select using (id = public.current_business_id());
create policy "members can read their membership" on public.business_users
  for select using (user_id = auth.uid());
create policy "members can read their chat sessions" on public.chat_sessions
  for select using (business_id = public.current_business_id());
create policy "members can read their chat messages" on public.chat_messages
  for select using (business_id = public.current_business_id());
create policy "members can read their campaign drafts" on public.campaign_drafts
  for select using (business_id = public.current_business_id());
create policy "members can read their campaigns" on public.campaigns
  for select using (business_id = public.current_business_id());
create policy "members can read their leads" on public.leads
  for select using (business_id = public.current_business_id());

revoke all on public.job_queue from anon, authenticated;
revoke all on public.device_tokens from anon, authenticated;
