-- Upsert (INSERT ... ON CONFLICT) prüft die Leseregel an der neuen Zeile. Die Prüf-Funktionen sehen eine
-- Zeile aus derselben Anweisung noch nicht, darum Besitz und Leitung zusätzlich direkt an der Zeile prüfen.
begin;
drop policy "sehen" on public.games;
create policy "sehen" on public.games for select to authenticated
  using (owner_id = auth.uid() or scorer_id = auth.uid() or private.is_game_member(id));
drop policy "sehen" on public.series;
create policy "sehen" on public.series for select to authenticated
  using (owner_id = auth.uid() or private.is_series_member(id));
commit;
