-- Neue Zeilen bekommen die Zeit des Servers, nicht die des Geräts.
-- Sonst tragen übertragene Partien ihr altes Datum, und Geräte, die schon weiter abgeholt haben, übersehen sie.
-- (Beim Ändern setzt der Trigger touch das schon so; Eingaben behalten ihre Zeit für „neuere Änderung gewinnt“.)
begin;
create trigger touch_insert before insert on public.games  for each row execute function public.touch_updated_at();
create trigger touch_insert before insert on public.seats  for each row execute function public.touch_updated_at();
create trigger touch_insert before insert on public.series for each row execute function public.touch_updated_at();
commit;
