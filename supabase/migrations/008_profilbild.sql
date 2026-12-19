-- Profilbild für Freunde: klein (96 x 96 JPEG als data:-URL), nur im Profil, sichtbar nach den Regeln des Profils
alter table public.profiles add column if not exists photo text
  check (photo is null or (char_length(photo) <= 40000 and photo like 'data:image/jpeg;base64,%'));
