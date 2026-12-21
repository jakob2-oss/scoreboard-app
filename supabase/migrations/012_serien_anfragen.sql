-- Anfragen an die Leitung einer Serie: ein Mitglied möchte eine Partie aus der Serie nehmen, darf die Serie aber
-- nicht selbst ändern. Die Leitung sieht die Anfrage, entscheidet und löscht sie danach.
-- Keine Echtzeit-Veröffentlichung: die App holt Anfragen beim regelmäßigen Abgleich.
begin;
create table if not exists public.series_requests (
  id         uuid primary key default gen_random_uuid(),
  series_id  uuid not null references public.series(id) on delete cascade,
  game_id    uuid not null,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind       text not null default 'remove' check (kind in ('remove')),
  created_at timestamptz not null default now(),
  unique (series_id, game_id, user_id, kind)
);
create index if not exists series_requests_series on public.series_requests (series_id);

alter table public.series_requests enable row level security;
create policy "anfragen" on public.series_requests for insert
  with check (user_id = auth.uid() and private.is_series_member(series_id));
create policy "anfragen sehen" on public.series_requests for select
  using (user_id = auth.uid() or private.is_series_owner(series_id));
create policy "anfragen erledigen" on public.series_requests for delete
  using (user_id = auth.uid() or private.is_series_owner(series_id));

grant select, insert, delete on public.series_requests to authenticated;
commit;
