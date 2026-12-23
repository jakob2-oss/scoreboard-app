-- Fester Freundeslink: eine Freundes-Einladung, die beliebig viele Leute annehmen können (auch in Gruppen).
-- Gilt, bis sie erneuert wird (alte löschen, neue anlegen). Platz-Einladungen bleiben einmalig.
alter table public.invites add column if not exists multi boolean not null default false;
alter table public.invites drop constraint if exists invites_multi_friend;
alter table public.invites add constraint invites_multi_friend check (not multi or kind = 'friend');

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
  if not found or (not inv.multi and inv.used_at is not null) or inv.expires_at < now() then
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

  if not inv.multi then
    update public.invites set used_by = me, used_at = now() where id = inv.id;
  end if;

  return jsonb_build_object('kind', inv.kind, 'friend', inv.created_by,
                            'game_id', s.game_id, 'seat_id', s.id);
end; $$;
