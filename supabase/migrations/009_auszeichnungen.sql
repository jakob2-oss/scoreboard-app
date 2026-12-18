-- Auszeichnungen und Klasse für das Freundesprofil (nur Zeile „all“), Sichtbarkeit wie die übrigen Kennzahlen
alter table public.profile_stats add column if not exists awards jsonb not null default '[]'::jsonb
  check (jsonb_typeof(awards) = 'array' and jsonb_array_length(awards) <= 60);
alter table public.profile_stats add column if not exists klass jsonb;
