# Konto und Freunde (Konzept, vorgemerkt)

Stand 06.12.2026. Noch nicht gebaut. Version 1.0 geht ohne Konto in den Store, das Konto kommt danach.
Entwürfe als Bilder in `docs/konto/` (hell und dunkel).

## Leitlinien
- Am Tisch nie anmelden: Spieler anlegen bleibt so schnell wie heute.
- Konto ist freiwillig, ohne Konto funktioniert alles wie bisher (auch Apple-Vorgabe).
- Verbinden statt Suchen: keine öffentliche Namenssuche, Einladung per QR-Code am Tisch oder Link.
- Eine Partie wird einmal eingetragen und erscheint bei allen verbundenen Spielern.

## Abläufe
1. **Anmelden:** „Mit Apple anmelden“ oben auf der Spielerseite, danach einmal „Partien mitnehmen?“.
2. **Freund verbinden:** QR-Code oder Link. Der Freund sieht „Jakob hat dich als Anna eingetragen. Das bist du?“
   und übernimmt damit die Historie des lokalen Spielers (`linkedUserId`).
3. **Gemeinsame Partien:** erscheinen automatisch bei allen verbundenen Spielern, zuerst nach dem Speichern, später live.
4. **Serien teilen:** „Mitspieler einladen“, alle sehen die Tabelle und tragen Partien ein.

## Spielerseite (`list-*.png`, `login-*.png`)
- Oben „Dein Profil“ als Karte mit Foto. Ohne Anmeldung an der Stelle „Mit Apple anmelden“.
- Abschnitte **Freunde** (Zeile: „18 gemeinsame Partien“, darunter „Freund einladen“) und **Lokale Spieler**
  (wie bisher, Eingabefeld „Neuer Spieler“ im Abschnitt). Die Abschnitte sind die Kennzeichnung, kein Etikett je Zeile.

## Freundesprofil (`friend-*.png`, `friendAll-*.png`)
Umschalter „Mit dir“ und „Gesamt“:
- **Mit dir:** nur gemeinsame Partien, wer wie oft vorn lag, je Spiel, letzte gemeinsame Partien.
- **Gesamt:** öffentliche Bilanz (Partien, Siege, Leistung, Stärken, Titel), keine einzelnen Partien mit anderen.

## Bearbeiten (`editMe-*.png`, `editLocal-*.png`)
- **Dein Profil:** Foto, Name, Farbe; Konto mit Abmelden und Konto löschen (Apple-Pflicht).
- **Lokaler Spieler:** Foto, Name, Farbe, „Mit Freund verbinden“, Spieler löschen.
- **Freunde:** Foto und Name wählt jeder selbst, nicht überschreibbar.

## Vorstufe ohne Server (gebaut in 0.11.0)
Fotos für alle Spieler (JPEG 256 px im Spieler-Datensatz, bleiben auf dem Gerät, nicht in Partien kopiert),
Bearbeiten-Seite (`src/ui/PlayerEdit.tsx`: Foto, Name, Farbe, „Das bin ich“, Löschen), oben auf der Spielerseite
„Dein Profil“ (Feld `self`, Auswahl „Wer bist du?“), darunter „Mitspieler“. „Keine Daten erhoben“ bleibt richtig.

## Technik und Folgen
- Supabase, Region EU, Anmeldung mit Apple (auch in der Browser-Version). Datenmodell ist vorbereitet
  (IDs, Zeitstempel, Löschmarken, `linkedUserId`, `groupId`).
- Datenschutzseite und App-Store-Angabe neu (Name, Partien), Konto löschen in der App.
- Jakob braucht ein Supabase-Konto und die Einstellung „Mit Apple anmelden“ im Apple-Account.

## Offene Fragen
- Bezeichnung „Lokale Spieler“ oder „Ohne Konto“.
