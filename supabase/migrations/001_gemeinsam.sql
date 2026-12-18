-- Oina no? – Konten, Freunde, gemeinsame Partien und Serien
begin;

-- ---------- Tabellen ----------

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  color       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.friends (
  user_a      uuid not null references public.profiles(id) on delete cascade,
  user_b      uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index on public.friends (user_b);

create table public.series (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references public.profiles(id) on delete set null default auth.uid(),
  name        text not null check (char_length(name) between 1 and 80),
  game_key    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.series_members (
  series_id   uuid not null references public.series(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  added_at    timestamptz not null default now(),
  primary key (series_id, user_id)
);
create index on public.series_members (user_id);

create table public.games (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references public.profiles(id) on delete set null default auth.uid(),
  scorer_id   uuid references public.profiles(id) on delete set null default auth.uid(),
  series_id   uuid references public.series(id) on delete set null,
  game_key    text not null,
  title       text,
  settings    jsonb not null default '{}'::jsonb,
  status      text not null default 'running' check (status in ('running', 'finished')),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  updated_at  timestamptz not null default now()
);
create index on public.games (owner_id);
create index on public.games (series_id);

create table public.seats (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references public.games(id) on delete cascade,
  position    int  not null default 0,
  name        text not null check (char_length(name) between 1 and 40),
  color       text,
  user_id     uuid references public.profiles(id) on delete set null,
  updated_at  timestamptz not null default now(),
  unique (id, game_id)
);
create index on public.seats (game_id);
create index on public.seats (user_id);
create unique index seats_one_per_user on public.seats (game_id, user_id) where user_id is not null;

create table public.entries (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null,
  seat_id     uuid not null,
  round       int  not null,
  field       text not null default '',
  value       jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  foreign key (seat_id, game_id) references public.seats(id, game_id) on delete cascade,
  unique (seat_id, round, field)
);
create index on public.entries (game_id);

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  token       text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_by  uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  kind        text not null check (kind in ('friend', 'seat')),
  seat_id     uuid references public.seats(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  used_by     uuid references public.profiles(id) on delete set null,
  used_at     timestamptz,
  created_at  timestamptz not null default now(),
  check ((kind = 'seat') = (seat_id is not null))
);
create index on public.invites (created_by);

-- ---------- Hilfsfunktionen (umgehen RLS, nur lesend) ----------

create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends
                 where user_a = least(a, b) and user_b = greatest(a, b));
$$;

create function public.is_series_member(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.series s where s.id = sid and s.owner_id = auth.uid())
      or exists (select 1 from public.series_members m where m.series_id = sid and m.user_id = auth.uid());
$$;

create function public.is_series_owner(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.series s where s.id = sid and s.owner_id = auth.uid());
$$;

create function public.is_game_player(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games g where g.id = gid and g.owner_id = auth.uid())
      or exists (select 1 from public.seats s where s.game_id = gid and s.user_id = auth.uid());
$$;

create function public.is_game_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_game_player(gid)
      or exists (select 1 from public.games g
                 where g.id = gid and g.series_id is not null and public.is_series_member(g.series_id));
$$;

create function public.is_scorer(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games g where g.id = gid and g.scorer_id = auth.uid());
$$;

create function public.shares_something_with(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.are_friends(auth.uid(), uid)
      or exists (select 1 from public.seats s
                 where s.user_id = uid and public.is_game_member(s.game_id))
      or exists (select 1 from public.series_members m
                 where m.user_id = uid and public.is_series_member(m.series_id));
$$;

-- ---------- Trigger ----------

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create trigger touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger touch before update on public.series   for each row execute function public.touch_updated_at();
create trigger touch before update on public.games    for each row execute function public.touch_updated_at();
create trigger touch before update on public.seats    for each row execute function public.touch_updated_at();

-- Neuere Änderung gewinnt: ältere Feld-Stände werden still verworfen.
create function public.entries_last_write_wins() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then return null; end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end; $$;
create trigger last_write_wins before update on public.entries
  for each row execute function public.entries_last_write_wins();

-- Besitzer und Serie bleiben fest; Serie nur, wenn man selbst dazugehört.
create function public.games_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id ist fest';
  end if;
  if new.series_id is not null
     and (tg_op = 'INSERT' or new.series_id is distinct from old.series_id)
     and not public.is_series_member(new.series_id) then
    raise exception 'nicht Mitglied dieser Serie';
  end if;
  if new.scorer_id is not null and new.scorer_id <> auth.uid()
     and (tg_op = 'INSERT' or new.scorer_id is distinct from old.scorer_id)
     and not exists (select 1 from public.seats s where s.game_id = new.id and s.user_id = new.scorer_id)
     and new.scorer_id is distinct from new.owner_id then
    raise exception 'eintragen kann nur ein Mitspieler';
  end if;
  return new;
end; $$;
create trigger guard before insert or update on public.games
  for each row execute function public.games_guard();

-- Ein Konto an einen Platz hängen darf man nur für sich selbst oder Freunde.
create function public.seats_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.user_id is not null
     and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id)
     and new.user_id <> auth.uid()
     and not public.are_friends(auth.uid(), new.user_id) then
    raise exception 'nur Freunde können eingetragen werden';
  end if;
  if tg_op = 'UPDATE' and new.game_id <> old.game_id then
    raise exception 'game_id ist fest';
  end if;
  return new;
end; $$;
create trigger guard before insert or update on public.seats
  for each row execute function public.seats_guard();

create function public.series_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id ist fest';
  end if;
  return new;
end; $$;
create trigger guard before update on public.series
  for each row execute function public.series_guard();

-- ---------- Zugriffsregeln ----------

alter table public.profiles       enable row level security;
alter table public.friends        enable row level security;
alter table public.series         enable row level security;
alter table public.series_members enable row level security;
alter table public.games          enable row level security;
alter table public.seats          enable row level security;
alter table public.entries        enable row level security;
alter table public.invites        enable row level security;

create policy "sehen" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_something_with(id));
create policy "anlegen" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "ändern" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "sehen" on public.friends for select to authenticated
  using (auth.uid() in (user_a, user_b));
create policy "lösen" on public.friends for delete to authenticated
  using (auth.uid() in (user_a, user_b));

create policy "sehen" on public.series for select to authenticated
  using (public.is_series_member(id));
create policy "anlegen" on public.series for insert to authenticated
  with check (owner_id = auth.uid());
create policy "ändern" on public.series for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "löschen" on public.series for delete to authenticated
  using (owner_id = auth.uid());

create policy "sehen" on public.series_members for select to authenticated
  using (public.is_series_member(series_id));
create policy "hinzufügen" on public.series_members for insert to authenticated
  with check (public.is_series_owner(series_id)
              and (user_id = auth.uid() or public.are_friends(auth.uid(), user_id)));
create policy "entfernen" on public.series_members for delete to authenticated
  using (user_id = auth.uid() or public.is_series_owner(series_id));

create policy "sehen" on public.games for select to authenticated
  using (public.is_game_member(id));
create policy "anlegen" on public.games for insert to authenticated
  with check (owner_id = auth.uid());
create policy "ändern" on public.games for update to authenticated
  using (scorer_id = auth.uid()) with check (public.is_game_player(id));
create policy "löschen" on public.games for delete to authenticated
  using (owner_id = auth.uid());

create policy "sehen" on public.seats for select to authenticated
  using (public.is_game_member(game_id));
create policy "anlegen" on public.seats for insert to authenticated
  with check (public.is_scorer(game_id));
create policy "ändern" on public.seats for update to authenticated
  using (public.is_scorer(game_id)) with check (public.is_scorer(game_id));
create policy "löschen" on public.seats for delete to authenticated
  using (public.is_scorer(game_id));

create policy "sehen" on public.entries for select to authenticated
  using (public.is_game_member(game_id));
create policy "anlegen" on public.entries for insert to authenticated
  with check (public.is_scorer(game_id));
create policy "ändern" on public.entries for update to authenticated
  using (public.is_scorer(game_id)) with check (public.is_scorer(game_id));
create policy "löschen" on public.entries for delete to authenticated
  using (public.is_scorer(game_id));

create policy "sehen" on public.invites for select to authenticated
  using (created_by = auth.uid());
create policy "anlegen" on public.invites for insert to authenticated
  with check (created_by = auth.uid()
              and (kind = 'friend'
                   or exists (select 1 from public.seats s
                              where s.id = seat_id and s.user_id is null
                                and public.is_scorer(s.game_id))));
create policy "zurückziehen" on public.invites for delete to authenticated
  using (created_by = auth.uid());

-- ---------- Abläufe ----------

-- Einladung annehmen (QR-Code oder Link). Ein Platz-Code macht auch zu Freunden.
create function public.accept_invite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me  uuid := auth.uid();
  inv public.invites;
  s   public.seats;
begin
  if me is null then raise exception 'nicht angemeldet'; end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'kein Profil';
  end if;

  select * into inv from public.invites where token = p_token for update;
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

-- „Weiter eintragen“: ein Mitspieler übernimmt das Eintragen.
create function public.take_over(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_game_player(p_game) then raise exception 'kein Mitspieler'; end if;
  update public.games set scorer_id = auth.uid() where id = p_game;
end; $$;

-- Konto mit allem Eigenen löschen (Pflicht im App Store).
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'nicht angemeldet'; end if;
  delete from public.games g
   where g.owner_id = me
     and not exists (select 1 from public.seats s where s.game_id = g.id and s.user_id is not null and s.user_id <> me);
  delete from auth.users where id = me;
end; $$;

-- ---------- Freigaben ----------

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on
  public.profiles, public.series, public.series_members,
  public.games, public.seats, public.entries, public.invites
  to authenticated;
grant select, delete on public.friends to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.accept_invite(text), public.take_over(uuid), public.delete_account(),
  public.are_friends(uuid, uuid), public.is_series_member(uuid), public.is_series_owner(uuid),
  public.is_game_player(uuid), public.is_game_member(uuid), public.is_scorer(uuid),
  public.shares_something_with(uuid)
  to authenticated;

-- ---------- Live ----------

alter table public.games   replica identity full;
alter table public.seats   replica identity full;
alter table public.entries replica identity full;
alter publication supabase_realtime add table public.games, public.seats, public.entries;

commit;
