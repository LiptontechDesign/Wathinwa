-- Dedicated Wathinwa resources only. Existing project tables are unchanged.
-- Members are provisioned by an administrator after verifying their Supabase Auth user IDs.
begin;
create table if not exists public.wathinwa_households (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.wathinwa_members (
  household_id uuid not null references public.wathinwa_households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key(household_id,user_id)
);
create index if not exists wathinwa_members_user_idx on public.wathinwa_members(user_id,household_id);
create table if not exists public.wathinwa_items (
  household_id uuid not null references public.wathinwa_households(id) on delete cascade,
  item_id text not null check (item_id ~ '^[A-H][0-9]{1,2}$'),
  bought boolean not null default false,
  mode text not null default 'total' check (mode in ('unit','total')),
  value numeric check (value >= 0 and value <= 10000000),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key(household_id,item_id)
);
alter table public.wathinwa_households enable row level security;
alter table public.wathinwa_members enable row level security;
alter table public.wathinwa_items enable row level security;
revoke all on public.wathinwa_households, public.wathinwa_members, public.wathinwa_items from public,anon,authenticated;
grant select on public.wathinwa_households, public.wathinwa_members, public.wathinwa_items to authenticated;
grant update (bought,mode,value) on public.wathinwa_items to authenticated;
create policy wathinwa_members_self on public.wathinwa_members for select to authenticated
using (user_id=(select auth.uid()));
create policy wathinwa_household_read on public.wathinwa_households for select to authenticated
using (exists(select 1 from public.wathinwa_members m where m.household_id=wathinwa_households.id and m.user_id=(select auth.uid())));
create policy wathinwa_items_read on public.wathinwa_items for select to authenticated
using (exists(select 1 from public.wathinwa_members m where m.household_id=wathinwa_items.household_id and m.user_id=(select auth.uid())));
create policy wathinwa_items_update on public.wathinwa_items for update to authenticated
using (exists(select 1 from public.wathinwa_members m where m.household_id=wathinwa_items.household_id and m.user_id=(select auth.uid())))
with check (exists(select 1 from public.wathinwa_members m where m.household_id=wathinwa_items.household_id and m.user_id=(select auth.uid())));
create or replace function public.wathinwa_item_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision+1;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.wathinwa_item_revision() from public,anon,authenticated;
create trigger wathinwa_revision before update on public.wathinwa_items
for each row execute function public.wathinwa_item_revision();
-- Enable Supabase Realtime for the new items table only.
do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wathinwa_items') then
    alter publication supabase_realtime add table public.wathinwa_items;
  end if;
end;
$$;
commit;
