alter table public.leads
  add column if not exists raw_payload jsonb not null default '{}'::jsonb;

create index if not exists campaigns_meta_campaign_id_idx
  on public.campaigns(meta_campaign_id)
  where meta_campaign_id is not null;

create index if not exists campaigns_meta_ad_id_idx
  on public.campaigns(meta_ad_id)
  where meta_ad_id is not null;

