-- Eigene Zettel (Kniffel, Qwixx): in einer Live-Partie trägt jede Person mit Konto ihren eigenen Platz selbst ein.
-- Der Zettel bleibt ein Stück in games.settings.sheet. Wer nicht einträgt (scorer_id), schreibt nur die Felder
-- seines eigenen Platzes, und zwar hier auf dem Server zusammengeführt: die Felder aller anderen Plätze bleiben,
-- wie sie sind. So können zwei Handys gleichzeitig eintragen, ohne sich etwas zu überschreiben.
-- Nur bei laufenden Partien mit settings.own = true und nur für den Platz, der dem eigenen Konto gehört.
begin;

create or replace function public.write_own_cells(p_game uuid, p_seat uuid, p_cells jsonb, p_by text)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  me   uuid := auth.uid();
  g    public.games;
  sh   jsonb;
  keep jsonb;
  r    integer;
begin
  if me is null then raise exception 'nicht angemeldet'; end if;
  if not exists (select 1 from public.seats s where s.id = p_seat and s.game_id = p_game and s.user_id = me) then
    raise exception 'nicht dein Platz';
  end if;
  if jsonb_typeof(p_cells) is distinct from 'array' or jsonb_array_length(p_cells) > 200 or length(p_cells::text) > 20000 then
    raise exception 'ungültige Felder';
  end if;
  -- Jedes Feld: [Eintrag-ID, Platz-ID, Runde, Kategorie, Werte], und nur für den eigenen Platz
  if exists (select 1 from jsonb_array_elements(p_cells) c
             where jsonb_typeof(c) <> 'array' or jsonb_array_length(c) <> 5
                or c->>1 is distinct from p_seat::text or jsonb_typeof(c->4) <> 'object') then
    raise exception 'fremde Felder';
  end if;

  select * into g from public.games where id = p_game for update;
  if not found then raise exception 'keine Partie'; end if;
  if g.status <> 'running' then raise exception 'Partie beendet'; end if;
  if coalesce(g.settings->>'own', 'false') <> 'true' then raise exception 'keine eigenen Zettel'; end if;
  sh := g.settings->'sheet';
  if sh is null or jsonb_typeof(sh->'cells') <> 'array' then raise exception 'kein Zettel'; end if;

  -- Eine Eintrags-ID, die schon zu einem anderen Platz gehört, darf nicht übernommen werden
  if exists (select 1 from jsonb_array_elements(p_cells) c join jsonb_array_elements(sh->'cells') o on o->>0 = c->>0
             where o->>1 is distinct from p_seat::text) then
    raise exception 'fremde Felder';
  end if;

  select coalesce(jsonb_agg(c), '[]'::jsonb) into keep
    from jsonb_array_elements(sh->'cells') c where c->>1 is distinct from p_seat::text;
  r := coalesce((sh->>'rev')::integer, 0) + 1;
  sh := jsonb_set(sh, '{cells}', keep || p_cells);
  sh := jsonb_set(sh, '{rev}', to_jsonb(r));
  sh := jsonb_set(sh, '{by}', to_jsonb(left(coalesce(p_by, ''), 64)));
  update public.games set settings = jsonb_set(settings, '{sheet}', sh) where id = p_game;
  return r;
end; $$;

revoke all on function public.write_own_cells(uuid, uuid, jsonb, text) from public, anon;
grant execute on function public.write_own_cells(uuid, uuid, jsonb, text) to authenticated;

commit;
