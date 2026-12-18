-- Leistung je Spiel für die Rangliste unter Freunden auf der Spielseite.
-- Sichtbarkeit wie die übrigen Kennzahlen (private.stats_visible, Schalter share_stats).
alter table public.profile_stats add column if not exists game_perf jsonb not null default '{}'::jsonb;
