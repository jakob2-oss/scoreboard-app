-- Auswertung: alle Partien aus den Kontosicherungen, lesbar im SQL Editor.
-- Eigenes Schema, nicht über die API erreichbar: nur wer das Projekt verwaltet, sieht es.
-- Gemeinsame Partien liegen in mehreren Sicherungen und erscheinen hier nur einmal.

create schema if not exists auswertung;
revoke all on schema auswertung from public, anon, authenticated;

-- Widerspruch (Datenschutzerklärung): diese Konten bleiben außen vor. Ihre Sicherung wird nicht gelesen,
-- in Partien anderer heißen sie „Ausgenommen“. Eintragen im SQL Editor: insert into auswertung.ausnahmen (user_id) values ('…');
create table if not exists auswertung.ausnahmen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seit    timestamptz not null default now(),
  notiz   text
);

-- Eine Zeile je Spieler in einer Partie
create or replace view auswertung.plaetze as
with b as (
  select user_id, kind, row_id, data from public.user_backup
  where data->>'deletedAt' is null and user_id not in (select user_id from auswertung.ausnahmen)
),
pl as (  -- Spieler je Konto (auch gelöschte, damit alte Partien ihre Namen behalten); verknüpfte heißen wie ihr Konto
  select u.user_id, u.row_id as id, u.data->>'mergedIntoId' as merged,
         coalesce(case when (u.data->>'self')::boolean then u.user_id end, (u.data->>'linkedUserId')::uuid) as konto_id,
         case when x.user_id is not null then 'Ausgenommen' else coalesce(pr.name, u.data->>'name') end as name
  from public.user_backup u
  left join public.profiles pr
    on pr.id = coalesce(case when (u.data->>'self')::boolean then u.user_id end, (u.data->>'linkedUserId')::uuid)
  left join auswertung.ausnahmen x on x.user_id = pr.id
  where u.kind = 'players'
),
g as (   -- jede Partie einmal: beendete vor laufenden, dann die neueste Fassung
  select distinct on (row_id) user_id, row_id as id, data
  from b where kind = 'games'
  order by row_id, (data->>'status' = 'finished') desc, data->>'updatedAt' desc
)
select (g.data->>'startedAt')::timestamptz           as datum,
       g.data->'rules'->>'name'                      as spiel,
       coalesce(t->>'name', p2.name, p.name, '?')    as spieler,
       pk.name                                       as konto,
       (r.data->>'place')::int                       as platz,
       (r.data->>'total')::numeric                   as punkte,
       g.id                                          as partie
from g
cross join lateral jsonb_array_elements(g.data->'seats') s(seat)
left join lateral (select x from jsonb_array_elements(coalesce(g.data->'teams', '[]')) x
                   where x->>'id' = s.seat->>'playerId') tt(t) on true
left join pl p  on p.user_id = g.user_id and p.id = s.seat->>'playerId'
left join pl p2 on p2.user_id = g.user_id and p2.id = p.merged
left join public.profiles pk on pk.id = coalesce(p2.konto_id, p.konto_id)
                               and pk.id not in (select user_id from auswertung.ausnahmen)
left join b r   on r.user_id = g.user_id and r.kind = 'results'
               and r.data->>'gameId' = g.id and r.data->>'playerId' = s.seat->>'playerId';

-- Eine Zeile je Partie
drop view if exists auswertung.partien;
create view auswertung.partien as
with b as (
  select user_id, kind, row_id, data from public.user_backup
  where data->>'deletedAt' is null and user_id not in (select user_id from auswertung.ausnahmen)
),
g as (
  select distinct on (row_id) user_id, row_id as id, data
  from b where kind = 'games'
  order by row_id, (data->>'status' = 'finished') desc, data->>'updatedAt' desc
)
select (g.data->>'startedAt')::timestamptz as datum,
       g.data->'rules'->>'name'            as spiel,
       -- leer: beendet, aber nie etwas eingetragen (die App legt dann kein Ergebnis an, siehe anyScore)
       case when g.data->>'status' <> 'finished' then 'läuft'
            when exists (select 1 from b r where r.user_id = g.user_id and r.kind = 'results' and r.data->>'gameId' = g.id) then 'beendet'
            else 'leer' end                                                 as status,
       (select string_agg(x.spieler, ', ' order by x.platz nulls last, x.spieler)
          from auswertung.plaetze x where x.partie = g.id)                  as spieler,
       (select string_agg(x.spieler, ', ' order by x.spieler)
          from auswertung.plaetze x where x.partie = g.id and x.platz = 1)  as sieger,
       jsonb_array_length(g.data->'seats')                                  as anzahl,
       (select count(*) from b r where r.user_id = g.user_id and r.kind = 'rounds'
          and r.data->>'gameId' = g.id)::int                                as runden,
       round(extract(epoch from (g.data->>'finishedAt')::timestamptz
                              - (g.data->>'startedAt')::timestamptz) / 60)::int as minuten,
       e.data->>'name'                                                      as serie,
       (select string_agg(coalesce(pr.name, '?'), ', ' order by pr.name)
          from b k left join public.profiles pr on pr.id = k.user_id
          where k.kind = 'games' and k.row_id = g.id)                       as gesichert_bei,
       -- wer gezählt hat: bei gemeinsamen Partien die zuletzt Eintragende, sonst das Konto, das sie gesichert hat
       coalesce(
         (select case when pr.id in (select user_id from auswertung.ausnahmen) then 'Ausgenommen' else pr.name end
            from public.games sg join public.profiles pr on pr.id = coalesce(sg.scorer_id, sg.owner_id)
           where sg.id::text = g.id),
         (select string_agg(coalesce(pr.name, '?'), ', ' order by pr.name)
            from b k left join public.profiles pr on pr.id = k.user_id
            where k.kind = 'games' and k.row_id = g.id))                    as gezaehlt_von,
       exists (select 1 from public.games sg where sg.id::text = g.id)      as gemeinsam,
       g.id                                                                 as partie
from g
left join b e on e.user_id = g.user_id and e.kind = 'events' and e.row_id = g.data->>'eventId';

revoke all on all tables in schema auswertung from public, anon, authenticated;
