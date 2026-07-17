create unique index if not exists campaigns_draft_id_unique_idx
  on public.campaigns(draft_id)
  where draft_id is not null;
