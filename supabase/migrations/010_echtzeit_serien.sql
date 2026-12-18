-- Sofort-Änderungen auch für Serien. Die App meldet sich für games, entries und series an;
-- fehlt eine Tabelle in der Veröffentlichung, lehnt der Server die ganze Anmeldung ab und nichts kommt sofort an.
alter publication supabase_realtime add table public.series;
