-- Trade desk storage: one row per app item (plan, trade, lot, sale, idea, event, note, settings...).
-- Each row belongs to the signed-in user; Row Level Security keeps every user to their own rows.

create table public.items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  type       text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index items_user_type_idx on public.items (user_id, type);

alter table public.items enable row level security;

create policy "Users read their own items"
  on public.items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own items"
  on public.items for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own items"
  on public.items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own items"
  on public.items for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.items from anon;
grant select, insert, update, delete on public.items to authenticated;

-- Live sync between phone and laptop.
alter publication supabase_realtime add table public.items;
