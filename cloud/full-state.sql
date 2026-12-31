-- Full cloud state storage for Wathinwa (apply after schema.sql).
-- No browser-local shopping records are required once the cloud adapter is active.
begin;
create table if not exists public.wathinwa_snapshots (
  household_id uuid primary key references public.wathinwa_households(id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and octet_length(snapshot::text) <= 1000000
    and snapshot ?& array['__receipt','__items','__removed','__contributed']
    and jsonb_typeof(snapshot -> '__receipt') = 'string'
    and jsonb_typeof(snapshot -> '__items') = 'array'
    and jsonb_typeof(snapshot -> '__removed') = 'array'
    and jsonb_typeof(snapshot -> '__contributed') = 'number'
    and (snapshot ->> '__contributed')::numeric between 0 and 1000000000
  ),
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now()
);
alter table public.wathinwa_snapshots enable row level security;
revoke all on public.wathinwa_snapshots from public, anon, authenticated;
grant select on public.wathinwa_snapshots to authenticated;
grant update (snapshot) on public.wathinwa_snapshots to authenticated;
create policy wathinwa_snapshot_read on public.wathinwa_snapshots
for select to authenticated using (
  exists(select 1 from public.wathinwa_members m
    where m.household_id=wathinwa_snapshots.household_id and m.user_id=(select auth.uid()))
);
create policy wathinwa_snapshot_update on public.wathinwa_snapshots
for update to authenticated using (
  exists(select 1 from public.wathinwa_members m
    where m.household_id=wathinwa_snapshots.household_id and m.user_id=(select auth.uid()))
) with check (
  exists(select 1 from public.wathinwa_members m
    where m.household_id=wathinwa_snapshots.household_id and m.user_id=(select auth.uid()))
);
create or replace function public.wathinwa_snapshot_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.wathinwa_snapshot_revision() from public,anon,authenticated;
create trigger wathinwa_snapshot_revision_trigger before update on public.wathinwa_snapshots
for each row execute function public.wathinwa_snapshot_revision();
do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='wathinwa_snapshots') then
    alter publication supabase_realtime add table public.wathinwa_snapshots;
  end if;
end $$;
commit;
