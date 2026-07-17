alter table public.campaigns
  add column if not exists name text,
  add column if not exists title text,
  add column if not exists daily_budget_rupees integer,
  add column if not exists lead_count integer not null default 0,
  add column if not exists impressions integer not null default 0,
  add column if not exists clicks integer not null default 0,
  add column if not exists spend_rupees numeric not null default 0;

update public.campaigns
set
  title = coalesce(title, name),
  name = coalesce(name, title)
where title is null or name is null;

alter table public.campaigns
  alter column name drop not null;

alter table public.campaigns
  drop constraint if exists campaigns_status_check;

alter table public.campaigns
  add constraint campaigns_status_check
  check (status::text in ('draft', 'queued', 'live', 'paused', 'failed', 'in_review'));
