# Konto, Freunde und gemeinsam spielen

Stand 18.12.2026. Datenbank in Supabase steht und ist geprüft, die App ist noch nicht umgebaut.
Geplant für **Version 1.2**, 1.1 erscheint ohne Konto. Entwürfe als Bilder in `docs/konto/` (hell und dunkel).

## Leitlinien
- Alles Lokale bleibt. Ohne Konto funktioniert die App wie heute, auch offline (Apple-Vorgabe: Konto freiwillig).
- Am Tisch nie anmelden müssen: Spieler ohne Konto sind normale Plätze.
- Verbinden statt suchen: keine Namenssuche, Freunde nur per Link, kurzem Code oder QR-Code.
- Offline zuerst: Das Gerät ist die Quelle, Änderungen gehen in eine Warteschlange und werden abgeglichen, sobald Netz da ist.
- Eine Person trägt ein, alle anderen sehen live zu.
- Freunde sehen nur, was sie selbst betrifft, plus deine Kennzahlen.

## Anmelden
„Mit Apple anmelden“ und „Mit Google anmelden“, keine Anmeldung per E-Mail (Mailversand bräuchte einen eigenen Dienst).
Google für Mitspieler mit Android, die die Web-Version nutzen. Apple erlaubt Google, solange es Apple-Login gibt.
Wer beides nutzt, hat zunächst zwei Konten; „Weiteren Anmeldeweg verbinden“ im Profil führt sie zusammen.
Entwurf: `login-*.png`, Profil mit Abmelden und Konto löschen: `editMe-*.png`.

## Spieler-Tab (`spieler-umschalter-*.png`, verworfen: `spieler-abschnitte-*.png`)
- Oben „Ich“ wie heute, darunter ein Umschalter **Freunde** und **Lokal**. Er hält die Seite bei vielen lokalen Spielern übersichtlich.
- Lokal: selbst angelegte Spieler und Spieler ohne Konto aus gemeinsamen Partien (Zusatz „Von Lena“).
- „+“ oben rechts: Freund hinzufügen oder lokaler Spieler.
- Ohne Konto gibt es keinen Umschalter, die Seite sieht aus wie heute.

## Lokalen Spieler übertragen (`spieler-menue-*.png`, `spieler-uebertragen-*.png`)
Im Profil über „•••“: Bearbeiten, **An Freund übertragen**, Mit anderem Spieler zusammenführen, Löschen.
Übertragen wählt einen Freund. Danach zählen die Partien des lokalen Spielers für den Freund, und er sieht diese Partien.
Vor dem Bestätigen steht das in einem Satz, weil es nicht rückgängig zu machen ist.
„Zusammenführen“ verbindet zwei lokale Spieler (doppelt angelegte „Anna“).

## Freund hinzufügen (`freund-hinzufuegen-*.png`)
Ein Blatt mit QR-Code, kurzem Code („K7M 4QPX“, 7 Zeichen ohne 0, O, 1, I, L) und „Link teilen“ (iPhone-Teilen, also auch WhatsApp).
Darunter ein Feld für den Code eines Freundes. Codes gelten 7 Tage und nur einmal.

## Freundesprofil (`freund-profil-*.png`)
Aufgebaut wie die normale Spielerseite:
- **Kennzahlen aus allen Partien des Freundes:** Leistung, Ø Platz, Form, je Zeitraum (Immer, 30 Tage, Dieses Jahr).
- **Gespielt:** welche Spiele wie oft, nur als Anteil im Ring, ohne Anzahl.
- **Nicht sichtbar:** Zahl der Partien und Siege insgesamt, einzelne Partien mit anderen Leuten.
- **Gemeinsam:** eure Bilanz („8 zu 6“) und nur eure gemeinsamen Partien.
Die Kennzahlen rechnet das Gerät des Freundes aus und lädt nur sie hoch. Schalter in den Einstellungen
„Statistik für Freunde zeigen“, standardmäßig an.

## Gemeinsame Partie (`partie-spieler-waehlen-*.png`, `partie-live-*.png`, `partie-live-mitspieler-*.png`, `partie-mitspielen-qr-*.png`)
- Beim Spieler wählen Abschnitte Freunde und Lokal. Freunde bekommen eine Mitteilung und sehen die Partie live.
- Oben in der Partie die Mitspieler, grüner Punkt heißt gerade dabei.
- „Weiter eintragen“: ein Mitspieler übernimmt das Eintragen, der bisherige schaut dann zu.
- „Mitspielen“ zeigt einen QR-Code für einen Platz ohne Konto („Platz für Opa Karl“). Wer ihn scannt, übernimmt den Platz
  und ist danach mit dem Gastgeber befreundet.
- Konflikte: Jedes Feld (Runde und Spieler) hat einen Zeitstempel, die neuere Änderung gewinnt.

## Serien und Turniere (`serie-gemeinsam-*.png`, `turnier-gemeinsam-*.png`)
- Eine Serie oder ein Turnier bekommt Mitglieder (nur Freunde). Alle Mitglieder sehen alle Partien darin.
- **Eine Person leitet:** Aufbau, Gruppen, Paarungen, Einstellungen. Sie kann die Leitung an ein Mitglied abgeben.
- Jede einzelne Partie darf jedes Mitglied starten und eintragen, wie jede andere Partie. So laufen zwei Halbfinale gleichzeitig.
- Wird das Konto der Leitung gelöscht, übernimmt ein Mitglied.
- Freundeslisten und Serien aktualisieren sich beim Öffnen, live laufen nur Partien.

## Datenbank (Supabase)
Projekt „Oinano“, Region Irland (eu-west-1). SQL in `supabase/migrations/`, Prüfung der Regeln in `supabase/tests/regeln.sql`
(31 Fälle, läuft in einer Transaktion und rollt alles zurück).

| Tabelle | Inhalt |
|---|---|
| profiles | Name, Farbe, Kennzahlen teilen ja oder nein |
| profile_stats | Kennzahlen je Zeitraum, nur für Freunde |
| friends | Freundschaften, immer als Paar |
| invites | Einladungen mit Link-Code und kurzem Code |
| games | Partie, wer leitet, wer einträgt |
| seats | Plätze, mit oder ohne Konto |
| entries | ein Feld je Runde, Platz und Kategorie |
| series | Serie oder Turnier, Leitung, Aufbau |
| series_members | Mitglieder einer Serie |

Abläufe als Funktionen: `accept_invite` (Link oder Code), `take_over` (Weiter eintragen), `hand_over_series` und
`take_over_series` (Leitung), `delete_account`. Prüf-Funktionen liegen im Schema `private` und sind nicht von außen aufrufbar.
Zugriffsregeln (RLS) auf allen Tabellen, ohne Anmeldung kein Zugriff. Live (Realtime) für games, seats, entries.

Zugang für Claude: Management-API-Token als Network-Secret der Cloud-Umgebung „scoreboard-app“ (läuft nach 30 Tagen ab).
Keine Schlüssel im Repo.

## Anmeldung eingerichtet (Stand 18.12.2026)
**Apple** ist in Supabase eingerichtet:
- Services-ID `de.oinano.web`, Client IDs `de.oinano.web,de.oinano.app`, Team ID `9ADQ4TS5BQ`, Key ID `RB9CPXD6RY`.
- Site URL `https://jakob2-oss.github.io/scoreboard-app/`, Redirect URLs dazu mit `/**` und `http://localhost:4173/scoreboard-app/**`.
- „Allow users without an email“ ist an.
- **Der Secret Key gilt bis 19.06.2027.** Apple lässt höchstens 6 Monate zu. Vorher in Supabase
  (Authentication, Sign In / Providers, Apple) einen neuen Secret Key aus dem Schlüssel `RB9CPXD6RY` erzeugen und eintragen.
  Sonst schlägt ab dem 19.06.2027 jede Anmeldung mit Apple fehl.

Geprüft am 18.12. im Container: Supabase leitet mit `de.oinano.web` und der Rückadresse `…supabase.co/auth/v1/callback`
zu Apple weiter. Die App nutzt PKCE (`?code=` statt Daten im `#`), damit die `#/`-Adressen der App unberührt bleiben,
und legt nach der ersten Anmeldung das Profil an (Name aus „Das bin ich“, sonst von Apple, sonst „Ich“).
Die Anmeldeseite von Apple selbst ist aus dem Container nicht erreichbar, den letzten Schritt prüft Jakob am iPhone.

Zum Testen in der Web-Version: `https://jakob2-oss.github.io/scoreboard-app/?community=1` schaltet die Community auf
dem Gerät ein, `?community=0` wieder aus, `?community=demo` zeigt die Vorschau ohne Server.

**iPhone-App, Apple nativ (gebaut 18.12.):** eigenes kleines Plugin statt Fremdpaket
(`ios/App/App/AppleSignInPlugin.swift`, angemeldet in `MainViewController.swift`). Das Community-Plugin
`@capacitor-community/apple-sign-in` 7.1.0 verlangt Capacitor 7 und lässt sich mit Capacitor 8 nicht auflösen.
Ablauf: Die App erzeugt eine Nonce, Apple zeigt den eigenen Anmeldedialog und liefert ein ID-Token für `de.oinano.app`,
Supabase prüft es per `signInWithIdToken` (`src/sync/nativeApple.ts`). Den Namen gibt Apple nur beim ersten Mal heraus,
er landet im Profil. Danach lädt die App neu. Berechtigung `com.apple.developer.applesignin` in `App.entitlements`.
Der Google-Knopf ist in der iPhone-App ausgeblendet, bis Google über `oinano://` zurückkehren kann.
Prüf-Build auf einem Mac: Workflow „iPhone-App übersetzen (Prüfung)“. Zum Testen per TestFlight:
„iPhone-App zu TestFlight“ mit Häkchen „Konto und Freunde einschalten“. Diesen Build nicht für den App Store einreichen.
Bei der App-ID `de.oinano.app` muss im Apple-Developer-Portal „Sign in with Apple“ aktiviert sein.

**Google ist pausiert (18.12.):** Knopf überall aus (`GOOGLE_ON` in `src/sync/AccountUi.tsx`), bis Google in Supabase eingerichtet ist.
Vorbereitet in der Google Cloud: Projekt „Oina no“, Zustimmungsbildschirm, Web-Client mit der (öffentlichen) Client-ID
`539345596595-juchvas4nmr55dleg1a01gisj7hmac7b.apps.googleusercontent.com`. Es fehlen: Client-Secret (nur in Supabase eintragen,
nie in Chat oder Repo), iOS-Client, Zustimmungsbildschirm veröffentlichen, Google in Supabase einschalten, in der iPhone-App
Rückweg über `oinano://` oder nativ. Danach `GOOGLE_ON` auf `true`.

**Konto löschen und Apple (18.12.):** Die iPhone-App fragt vor dem Löschen Apple noch einmal (Einmal-Code), die Edge Function
`delete-account` tauscht ihn gegen ein Token, widerruft es bei Apple und ruft dann `delete_account()` auf. Dafür braucht sie das
Secret `APPLE_PRIVATE_KEY` (Inhalt der .p8-Datei zum Key `RB9CPXD6RY`), nur im Supabase-Dashboard eintragen. Fehlt es, wird trotzdem
gelöscht, aber nicht widerrufen. Hochladen: Management API `functions/deploy?slug=delete-account`, `verify_jwt` aus (die Funktion
prüft die Anmeldung selbst). Im Web gibt es keinen Code, dort löscht die App wie bisher direkt.

**TestFlight-Test (Stand 18.12.):** Seit dem Merge von PR #72 kommt alles in 1.1, Build vom `main`.
Den Workflow „iPhone-App zu TestFlight“ auf `main` starten, das Häkchen „Konto und Freunde einschalten“ ist vorbelegt. Der Workflow bettet die
Berechtigung für Sign in with Apple ins Archiv ein (sonst fehlt sie, weil das Archiv ohne Signatur gebaut wird).
Was im Test geht: Anmelden, Freunde per Code, Partie mit Freunden live, Serien und Turniere, Rangliste unter Freunden.
Einladungslink und QR-Codes (auch „Mitspielen“) öffnen die Web-Version, die seit dem Merge die Community ebenfalls an hat.

**Vor dem App Store (1.2):** Beim Konto löschen das Apple-Token widerrufen (Apple-Vorgabe für Sign in with Apple),
Datenschutzseite und App-Store-Angaben, Einladungslinks direkt in die App (Universal Links oder `oinano://`),
QR-Codes in der App scannen. Erledigt bis 22.12. (Einladungen und Benutzername: `docs/ARCHITEKTUR.md`).

## Folgen für die Veröffentlichung
- Datenschutzseite und App-Store-Angabe neu („Keine Daten erhoben“ fällt weg: Name, Partien, Kennzahlen).
- Konto löschen in der App, Testzugang für Apples Prüfung.
- Einrichtung offen: Google Cloud Console (Anmelde-IDs für iOS und Web) und Google als Anmeldeweg in Supabase.

## Reihenfolge
1. Anmelden, Freunde, Spieler-Tab, Übertragen, Freundesprofil
2. Live-Partie mit Warteschlange
3. Gemeinsame Serien und Turniere
4. Später: Mitteilungen aufs Handy, Feedback in der Community

## Umsetzung (Arbeitsstand, hier weiterlesen)
Regeln: Die Offline-Version bleibt der Kern. Ohne Anmeldung läuft kein neuer Codepfad, `src/db.ts` und `engine.ts`
bleiben unberührt, die Community steckt in `src/sync/` mit eigener Datenbank `oinano-sync`. Schalter `communityEnabled()`
(`src/sync/config.ts`), im App Store aus. Ein anderer Chat arbeitet parallel an 1.1: Dateien außerhalb von `src/sync/`
nur minimal anfassen, vor jedem Schritt `git fetch origin main` und mergen.

- [x] **1a** Konfiguration (Projekt-Adresse, öffentlicher Schlüssel, Schalter) und Warteschlange mit Tests (`src/sync/outbox.ts`)
- [x] **1b** Paket `@supabase/supabase-js` prüfen (Größe, Lizenz, Abhängigkeiten) und einbinden, nur in `src/sync/` laden (dynamischer Import, damit die App ohne Community nicht größer wird). Geprüft 18.12.: Version 2.120.0 fest, MIT, keine Installationsskripte, `npm audit` ohne Befund; 2.120.1 war erst 2 Tage alt
- [x] **1c** Senden und Holen (`src/sync/engine.ts`): Warteschlange abarbeiten, Änderungen seit Merker holen, neuere gewinnt; Tests mit nachgebautem Server. Offen: Löschen in `series_members` (zusammengesetzter Schlüssel) braucht eine eigene Anfrage
- [x] **1d** Umrechnung lokale Partie in `games`, `seats`, `entries` und zurück (`src/sync/map.ts`) mit Tests
- [ ] **2** Anmelden (wartet auf Jakob: Apple-Login und Google-Login einrichten), Profil, Konto löschen.
  Vorgearbeitet: `src/sync/account.ts` (Anmelden per ID-Token, Profil, Konto löschen, Einladungen, Freunde, Weiter eintragen, Leitung).
  Gebaut: Bereich „Konto“ in den Einstellungen (`src/sync/AccountUi.tsx`): abgemeldet „Mit Apple anmelden“ und „Mit Google anmelden“
  (Web per Weiterleitung, sobald in Supabase eingerichtet), angemeldet „Statistik für Freunde zeigen“, Abmelden, Konto löschen.
  Profil und Kennzahlen werden nach jeder Partie hochgeladen (`src/sync/useStatsUpload.ts`, braucht „Das bin ich“).
  Apple-Logo und Google-„G“ in den Knöpfen (Vorgaben beider Anbieter) gebaut.
  Offen: natives Plugin für Apple- und Google-Login in der iPhone-App, sinnvoll erst, wenn Jakob die Logins eingerichtet hat
- [ ] **3** Freunde, Spieler-Tab mit Umschalter, Übertragen.
  Gebaut (18.12.): Umschalter Freunde und Lokal, „+“ und Blatt „Freund hinzufügen“ (Code, Link teilen, Code eingeben) in `src/sync/useCommunity.ts`,
  `src/sync/FriendsUi.tsx`, kleine Änderung in `src/ui/People.tsx`. Nur mit Konto sichtbar. Vorschau ohne Server: localStorage
  `oinano.community` = `demo` (Bilder in `docs/konto/umsetzung/`). „An Freund übertragen“ auf der Bearbeiten-Seite des lokalen Spielers (`src/sync/TransferUi.tsx`, setzt `linkedUserId`,
  Partien gehen über `src/sync/share.ts` in die Warteschlange). Supabase-Teil nicht mehr im Vorab-Speicher der PWA.
  Übertragene Spieler stehen unter Freunde (Tipp öffnet ihr bisheriges Profil).
  Einladungslink `#/einladung/<token>` wird beim Start gemerkt und mit Konto angenommen (`src/sync/invite.ts`).
  Freundesprofil (`src/sync/FriendProfile.tsx`): Kennzahlen vom Server je Zeitraum, darunter Bilanz und gemeinsame Partien aus dem Gerät.
  QR-Code aus Punkten im Blatt „Freund hinzufügen“ (`src/sync/Qr.tsx`, Paket `uqr` 0.1.3 fest: MIT, keine Abhängigkeiten,
  keine Installationsskripte, nur Rechenlogik, wird erst beim Öffnen geladen). Mit einem QR-Leser im Test gelesen.
  Offen: In der iPhone-App öffnet der Link bisher die Web-Version
  (eigenes Link-Schema `oinano://` braucht einen neuen Build)
- [x] **4** Kennzahlen fürs Freundesprofil. Vorgearbeitet: Berechnung `src/sync/stats.ts` (Leistung, Ø Platz, Anteile der drei häufigsten Spiele und „Andere“, Form der letzten 5, je Zeitraum) mit Tests. Anzeige, Hochladen und Schalter gebaut
- [x] **5** Live-Partie (`src/sync/live.ts`, `src/sync/useLive.tsx`, Store `applyShared`, `ensureFriendPlayers`).
  Freunde stehen als Spieler zur Auswahl. Eine Partie mit Freunden ist gemeinsam: die Eintragende sendet kurz nach jeder Änderung,
  alle holen alle 15 s und sofort bei Änderungen (Realtime). Bei den anderen Leiste „Lena trägt ein“ mit „Weiter eintragen“,
  Eingaben sind dann gesperrt. Abgelehnte Änderungen fallen nach 5 Versuchen weg, der Server-Stand gilt.
  Echter Test mit zwei Testkonten gegen Supabase am 18.12. bestanden (Code annehmen, Realtime, Eintrag sehen, Sperre ohne Übernahme,
  „Weiter eintragen“, Kennzahlen). Er fand eine zu enge Leseregel beim Anlegen, behoben mit Migration 004. Testkonten danach gelöscht.
  Spielerauswahl mit den Abschnitten Freunde und Lokal, sobald es Freunde gibt (`src/ui/PlayerSelect.tsx`).
  „Mitspielen“ im Spielmenü (`src/sync/JoinUi.tsx`): QR-Code für einen lokalen Platz. Wer scannt, übernimmt den Platz
  und ist mit dem Gastgeber befreundet; auf dessen Gerät wird der lokale Spieler verknüpft (`live.ts`, gleiche Platz-ID).
  Migration 006: Ein übernommener Platz bleibt beim Konto, auch wenn die Eintragende noch den alten Stand sendet
- [x] **5b** Ergänzungen 18.12.: Lokale Spieler tragen in allen Übersichten ein kleines „l“ am Avatar (`src/ui/Avatar.tsx`,
  sichtbar nur, wenn es Freunde gibt: `body.has-friends`). Abschnitt „Ohne Konto“ heißt jetzt „Lokal“.
  Spielseite: Rangliste „Unter Freunden“ nach Leistung in diesem Spiel (`src/sync/FriendRanking.tsx`), aus der neuen
  Kennzahl `game_perf` je Spiel in `profile_stats` (Migration 005, auf dem Server ausgeführt). Eigene Spiele haben
  geräteweise eigene Schlüssel und tauchen darum nur bei einem selbst auf
- [x] **6** Serien und Turniere (`src/sync/series.ts`, `seriesSync.ts`, `SeriesLead.tsx`).
  Gemeinsam ist eine Serie, sobald ein Freund darin vorkommt. Die Leitung sendet sie kurz nach jeder Änderung,
  Mitglieder sind alle Freunde darin. Statt lokaler Spieler-IDs stehen Personen-Referenzen in der Serie, jedes Gerät
  ordnet sie seinen Spielern zu (Konto, sonst Name, sonst neu). Fotos bleiben auf dem Gerät. Partien bekommen die
  series_id, sobald die Serie auf dem Server steht, und landen bei den anderen in derselben Serie.
  In den Einstellungen der Serie: wer leitet, „Abgeben“ an ein Mitglied, „Übernehmen“, wenn die Leitung frei ist.
  SQL-Prüfungen 30 und 31 für den Sendeweg.
  Mitglieder sehen in den Einstellungen nur, wer leitet, und „Turnier verlassen“ bzw. „Serie verlassen“.
  Mitglied ist, wer in der Serie vorkommt: Nimmt die Leitung jemanden heraus, wird er nach dem Senden ausgetragen
  (`syncMembers`), ein eigener Knopf ist unnötig. Löscht die Leitung die Serie, verschwindet sie vom Server,
  die Mitglieder behalten ihre Kopie auf dem Gerät

Offen bei Jakob: zweites Supabase-Projekt „Oinano Test“ für Klicktests, Google-Login. Apple ist eingerichtet (Secret Key bis 19.06.2027).
