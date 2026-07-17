alter table public.businesses
  add column if not exists meta_business_id text,
  add column if not exists meta_ad_account_id text,
  add column if not exists meta_page_id text,
  add column if not exists meta_access_token text,
  add column if not exists meta_token_expires_at timestamptz;

alter table public.campaigns
  add column if not exists meta_ad_set_id text,
  add column if not exists meta_ad_id text,
  add column if not exists impressions integer not null default 0 check (impressions >= 0),
  add column if not exists clicks integer not null default 0 check (clicks >= 0),
  add column if not exists spend_rupees numeric not null default 0 check (spend_rupees >= 0),
  add column if not exists last_synced_at timestamptz;

alter table public.job_queue
  add column if not exists locked_at timestamptz,
  add column if not exists completed_at timestamptz;
