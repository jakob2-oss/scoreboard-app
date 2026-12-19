-- Kontosicherung: alle eigenen Daten eines Geräts (Partien, Spieler, Serien, eigene Spiele, Strichlisten),
-- damit jedes Gerät mit demselben Konto denselben Stand hat. Nur das Konto selbst sieht seine Zeilen.
-- kind = Tabelle auf dem Gerät, row_id = Schlüssel dort, data = der Datensatz wie auf dem Gerät.
begin;
create table if not exists public.user_backup (
  user_id           uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind              text not null check (kind in ('players','games','rounds','entries','templates','results','events','tallies')),
  row_id            text not null check (length(row_id) between 1 and 200),
  data              jsonb not null check (pg_column_size(data) <= 1000000),
  client_updated_at text not null,
  updated_at        timestamptz not null default now(),
  primary key (user_id, kind, row_id)
);
create index if not exists user_backup_since on public.user_backup (user_id, updated_at);

alter table public.user_backup enable row level security;
create policy "eigene Sicherung lesen"   on public.user_backup for select using (user_id = auth.uid());
create policy "eigene Sicherung anlegen" on public.user_backup for insert with check (user_id = auth.uid());
create policy "eigene Sicherung ändern"  on public.user_backup for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene Sicherung löschen" on public.user_backup for delete using (user_id = auth.uid());

-- Zeit vom Server (für das Abholen ab einem Merker); ein älterer Stand vom Gerät überschreibt keinen neueren
create function public.user_backup_newer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then return null; end if;
  new.updated_at := now(); return new;
end; $$;
create trigger newer before insert or update on public.user_backup for each row execute function public.user_backup_newer();

grant select, insert, update, delete on public.user_backup to authenticated;
commit;

-- Sofort abholen, wenn ein anderes Gerät desselben Kontos etwas sichert (RLS gilt auch hier)
alter publication supabase_realtime add table public.user_backup;
