-- Verschiebt die internen Prüf-Funktionen aus der öffentlichen Schnittstelle (Schema public) nach private.
begin;
create schema private;
grant usage on schema private to authenticated;
alter function public.are_friends(uuid, uuid) set schema private;
alter function public.is_series_member(uuid) set schema private;
alter function public.is_series_owner(uuid) set schema private;
alter function public.is_game_player(uuid) set schema private;
alter function public.is_game_member(uuid) set schema private;
alter function public.is_scorer(uuid) set schema private;
alter function public.shares_something_with(uuid) set schema private;
create or replace function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends
                 where user_a = least(a, b) and user_b = greatest(a, b));
$$;
create or replace function private.is_series_member(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.series s where s.id = sid and s.owner_id = auth.uid())
      or exists (select 1 from public.series_members m where m.series_id = sid and m.user_id = auth.uid());
$$;
create or replace function private.is_series_owner(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.series s where s.id = sid and s.owner_id = auth.uid());
$$;
create or replace function private.is_game_player(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games g where g.id = gid and g.owner_id = auth.uid())
      or exists (select 1 from public.seats s where s.game_id = gid and s.user_id = auth.uid());
$$;
create or replace function private.is_game_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_game_player(gid)
      or exists (select 1 from public.games g
                 where g.id = gid and g.series_id is not null and private.is_series_member(g.series_id));
$$;
create or replace function private.is_scorer(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games g where g.id = gid and g.scorer_id = auth.uid());
$$;
create or replace function private.shares_something_with(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.are_friends(auth.uid(), uid)
      or exists (select 1 from public.seats s
                 where s.user_id = uid and private.is_game_member(s.game_id))
      or exists (select 1 from public.series_members m
                 where m.user_id = uid and private.is_series_member(m.series_id));
$$;
create or replace function public.games_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id ist fest';
  end if;
  if new.series_id is not null
     and (tg_op = 'INSERT' or new.series_id is distinct from old.series_id)
     and not private.is_series_member(new.series_id) then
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
create or replace function public.seats_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.user_id is not null
     and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id)
     and new.user_id <> auth.uid()
     and not private.are_friends(auth.uid(), new.user_id) then
    raise exception 'nur Freunde können eingetragen werden';
  end if;
  if tg_op = 'UPDATE' and new.game_id <> old.game_id then
    raise exception 'game_id ist fest';
  end if;
  return new;
end; $$;
create or replace function public.take_over(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_game_player(p_game) then raise exception 'kein Mitspieler'; end if;
  update public.games set scorer_id = auth.uid() where id = p_game;
end; $$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
commit;