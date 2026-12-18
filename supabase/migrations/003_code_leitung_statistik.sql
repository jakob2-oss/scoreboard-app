-- Ergänzungen: kurzer Code, Leitung abgeben, Kennzahlen für Freunde
begin;

-- ---------- Kurzer Code zum Abtippen ----------
-- 7 Zeichen ohne leicht verwechselbare (0 O 1 I L), die App zeigt sie als 3 + 4, z. B. „K7M 4QPX“.
-- Rund 27 Milliarden Möglichkeiten, gültig 7 Tage, nur einmal nutzbar.
create function private.new_short_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(7);
  code text := '';
begin
  for i in 0..6 loop
    code := code || substr(alphabet, 1 + (get_byte(b, i) % length(alphabet)), 1);
  end loop;
  return code;
end; $$;

alter table public.invites add column short_code text;
update public.invites set short_code = private.new_short_code() where short_code is null;
alter table public.invites alter column short_code set default private.new_short_code();
alter table public.invites alter column short_code set not null;
create unique index invites_short_code on public.invites (short_code);

-- Annehmen per langem Link-Code oder kurzem Code (Leerzeichen und Kleinschreibung egal).
create or replace function public.accept_invite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me   uuid := auth.uid();
  inv  public.invites;
  s    public.seats;
  code text := upper(regexp_replace(coalesce(p_token, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null then raise exception 'nicht angemeldet'; end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'kein Profil';
  end if;

  select * into inv from public.invites
   where token = p_token or (length(code) = 7 and short_code = code)
   for update;
  if not found or inv.used_at is not null or inv.expires_at < now() then
    raise exception 'Einladung ungültig';
  end if;
  if inv.created_by = me then raise exception 'eigene Einladung'; end if;

  insert into public.friends (user_a, user_b)
  values (least(me, inv.created_by), greatest(me, inv.created_by))
  on conflict do nothing;

  if inv.kind = 'seat' then
    select * into s from public.seats where id = inv.seat_id for update;
    if s.user_id is not null then raise exception 'Platz schon vergeben'; end if;
    if exists (select 1 from public.seats where game_id = s.game_id and user_id = me) then
      raise exception 'schon in dieser Partie';
    end if;
    update public.seats set user_id = me where id = s.id;
  end if;

  update public.invites set used_by = me, used_at = now() where id = inv.id;

  return jsonb_build_object('kind', inv.kind, 'friend', inv.created_by,
                            'game_id', s.game_id, 'seat_id', s.id);
end; $$;

-- ---------- Serien und Turniere: Art, Aufbau, Leitung abgeben ----------
alter table public.series
  add column kind text not null default 'series' check (kind in ('series', 'tournament')),
  add column settings jsonb not null default '{}'::jsonb;

-- Leitung (owner_id) wechselt nur durch die bisherige Leitung und nur an ein Mitglied.
create or replace function public.series_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.owner_id is distinct from old.owner_id then
    if old.owner_id is distinct from auth.uid()
       or new.owner_id is null
       or not exists (select 1 from public.series_members m
                      where m.series_id = new.id and m.user_id = new.owner_id) then
      raise exception 'Leitung nur an ein Mitglied abgeben';
    end if;
  end if;
  return new;
end; $$;

create function public.hand_over_series(p_series uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_series_owner(p_series) then raise exception 'nicht die Leitung'; end if;
  -- Die bisherige Leitung bleibt Mitglied.
  insert into public.series_members (series_id, user_id) values (p_series, auth.uid())
  on conflict do nothing;
  update public.series set owner_id = p_user where id = p_series;
end; $$;

-- Die Leitung kann auch ohne Konto übrig bleiben (Konto gelöscht): dann übernimmt ein Mitglied.
create function public.take_over_series(p_series uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.series_members m
                 where m.series_id = p_series and m.user_id = auth.uid()) then
    raise exception 'kein Mitglied';
  end if;
  if exists (select 1 from public.series where id = p_series and owner_id is not null) then
    raise exception 'Leitung ist besetzt';
  end if;
  update public.series set owner_id = auth.uid() where id = p_series;
end; $$;

-- ---------- Kennzahlen für Freunde ----------
alter table public.profiles add column share_stats boolean not null default true;

create table public.profile_stats (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  period       text not null check (period in ('all', '30d', 'year')),
  performance  numeric(4, 2),
  avg_place    numeric(4, 2),
  game_shares  jsonb not null default '[]'::jsonb check (jsonb_typeof(game_shares) = 'array'),
  form         jsonb not null default '[]'::jsonb check (jsonb_typeof(form) = 'array'),
  updated_at   timestamptz not null default now(),
  primary key (user_id, period)
);
comment on column public.profile_stats.game_shares is
  'Anteile je Spiel ohne Anzahl, z. B. [{"game":"kniffel","share":0.38}]';
comment on column public.profile_stats.form is
  'Leistung der letzten Partien, z. B. [1.0, 1.4, 1.2]';

create trigger touch before update on public.profile_stats
  for each row execute function public.touch_updated_at();

alter table public.profile_stats enable row level security;

create function private.stats_visible(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select uid = auth.uid()
      or (private.are_friends(auth.uid(), uid)
          and exists (select 1 from public.profiles p where p.id = uid and p.share_stats));
$$;

create policy "sehen" on public.profile_stats for select to authenticated
  using (private.stats_visible(user_id));
create policy "anlegen" on public.profile_stats for insert to authenticated
  with check (user_id = auth.uid());
create policy "ändern" on public.profile_stats for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "löschen" on public.profile_stats for delete to authenticated
  using (user_id = auth.uid());

-- ---------- Freigaben ----------
grant select, insert, update, delete on public.profile_stats to authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.accept_invite(text), public.take_over(uuid), public.delete_account(),
  public.hand_over_series(uuid, uuid), public.take_over_series(uuid)
  to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

commit;
