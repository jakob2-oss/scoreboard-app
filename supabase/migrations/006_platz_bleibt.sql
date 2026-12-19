-- Ein per QR-Code übernommener Platz bleibt beim Konto. Das Gerät der Eintragenden kennt die Übernahme
-- erst nach dem nächsten Abholen und würde den Platz sonst mit user_id = null zurücksetzen.
-- Nur die Person selbst kann ihren Platz wieder freigeben.
create or replace function public.seats_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and old.user_id is not null and new.user_id is distinct from old.user_id
     and old.user_id <> auth.uid() then
    new.user_id := old.user_id;
  end if;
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
