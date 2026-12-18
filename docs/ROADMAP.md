# Fahrplan

Stand 17.12.2026. Oina no? ist seit 16.12. im App Store (https://apps.apple.com/app/id6845351969).
**Ziel:** gezielt auch Fremde erreichen, mit wenig Geld. Wachstum über Weitersagen, Sticker und Instagram.
Dieses Dokument ist die Planung; `STATUS.md` hält fest, was erledigt ist.

## Grundsatz
Jeder Spieleabend hat 3 bis 6 Leute am Tisch, aber nur einer trägt ein. Die anderen sehen die App,
haben sie aber nicht. **Die App selbst ist das wichtigste Werbemittel**: Was am Tisch gezeigt oder
danach geteilt wird, muss zur App führen.

## Phase 1: Stabil (bis Anfang Januar)
- [ ] Jakob und Freunde auf die App-Store-Version umziehen (Sicherung exportieren, einlesen)
- [ ] Gerätetests: Foto hochladen, Tastatur bei Qwixx
- [ ] Feedback sammeln, dann **1.0.1** (seitlicher Balken, robusteres Einlesen, Funde)
- [ ] App-Store-Links mit Kampagne anlegen (App Store Connect, Analyse, Kampagnen), damit messbar ist,
      was wirkt: `?pt=…&ct=sticker`, `ct=instagram`, `ct=teilen`, `ct=web`

## Phase 2: Weitersagen eingebaut (Januar, mit 1.1)
- [ ] **Teilbild mit Absender**: Siegerbild und Titelseite tragen dezent „Oina no?“ und einen QR-Code
      bzw. Link zum App Store (Kampagne `teilen`)
- [ ] **Siegerbild teilen** direkt nach dem Spiel, als Bild für WhatsApp-Gruppe und Instagram-Story (9:16)
- [ ] **Mitspieler einladen**: am Ende einer Partie ein QR-Code zum Abfotografieren für die anderen am Tisch
- [x] **Partien und Serien übertragen** (18.12. gebaut, Datei `.oinano`; auf dem iPhone mit dem nächsten Build) (ohne Server, Grundlage für späteres Konto):
  - Senden: im Verlauf je Partie, in der Serie als Ganzes mit allen Partien. Teilen über das iPhone-Menü
    (WhatsApp, AirDrop, Mail) als Datei `*.oinano` (JSON, nur die betroffenen Partien, Serie, Spieler, eigene Vorlagen)
  - Nur beendete Partien, keine Fotos (Größe)
  - Empfangen: Datei antippen öffnet Oina no? (iOS-Dokumenttyp, braucht neuen Build), in der Web-Version über
    „Sicherung einlesen“. Vorschau mit Serie und Zahl der Partien, dann **Spieler zuordnen**: gleicher Name ist
    vorgewählt, sonst „neu anlegen“ oder einen vorhandenen wählen
  - Zuordnung wird gemerkt; erneutes Senden derselben Serie ergänzt nur neue oder geänderte Partien
    (Kennungen bleiben gleich, Zusammenführen nach `updatedAt` wie bei der Sicherung)
  - Empfänger ohne App: Datei-Vorschau bzw. Begleittext mit App-Store-Link (Kampagne `teilen`)
- [ ] **Bewertung erbitten** über Apples eigenen Dialog, einmalig nach der fünften beendeten Partie
- [ ] Web-Version: Hinweis auf die App (Banner in Safari, Zeile auf der Startseite), erledigt in PR #59

## Phase 3: Sichtbar werden (Januar bis März)
**App-Store-Seite** (kostet nichts, wirkt dauerhaft)
- [ ] Name, Untertitel und Stichwörter mit **1.0.1** ändern (gehen nur mit neuer Version). Apple sucht nur in diesen
      Feldern, nicht in der Beschreibung. Vorschlag Deutsch:
      - Name: `Oina no? Punkte zählen` (22 von 30)
      - Untertitel: `Punktezettel für Spieleabende` (29 von 30)
      - Stichwörter: `spielblock,punkteblock,zähler,kartenspiel,würfelspiel,brettspiel,turnier,liga,strichliste,rechner` (97 von 100)
- [ ] Sprache **Englisch (UK)** anlegen: wird nach gängiger Erfahrung im deutschen Store mit durchsucht, also 100 Zeichen mehr.
      Stichwörter: `scorekeeper,scoreboard,points,tally,counter,card,dice,board,tournament,league,family,scores`
- Regeln: nur Kommas, keine Leerzeichen, kein Wort aus Name oder Untertitel wiederholen, keine fremden Marken
  (Kniffel, Uno usw. lehnt Apple ab), Spielnamen nur in der Beschreibung
- [ ] Nach 4 Wochen unter Analyse, Quellen prüfen, wie viele über die Suche kamen; einzelne Wörter tauschen, wieder messen
- [ ] Screenshots mit klarer Aussage je Bild, Deutsch und Englisch
- [ ] Nach 4 Wochen Zahlen ansehen (Aufrufe der Produktseite, Downloads), eine Sache ändern, wieder messen

**Sticker und Karten** (ca. 50 bis 100 €)
- [ ] Sticker mit Würfel-Icon und QR-Code (Kampagne `sticker`), rund 5 cm, 250 Stück
- [ ] Einsatz: auf eigene Spieleschachteln, Spielesammlungen in Hütten, Brettspielcafés, Spieletreffs,
      Uni und WG-Küchen, Bars mit Spieleregal (vorher fragen)
- [ ] Kleine Tischkarte („Punkte zählt heute Oina no?“) für Brettspielcafés zum Auslegen

**Instagram** (kostet Zeit, kein Geld)
- [ ] Konto `@oinano` anlegen, Profil-Link mit Kampagne `instagram`
- [ ] Rhythmus: 1 bis 2 kurze Videos pro Woche, echt statt poliert. Ideen: zerknitterter Zettel gegen App,
      „Wer hat bei uns die meisten Siege?“, Saisonfinale einer Liga, Spielregel-Streitfall in 15 Sekunden
- [ ] Kooperation mit kleinen Brettspiel-Accounts: App kostenlos, Bitte um ehrliche Story statt Bezahlung

**Gemeinschaften**
- [ ] Brettspiel-Foren und -Gruppen (z. B. Reddit, Facebook-Gruppen, BoardGameGeek): sich als Entwickler
      zeigen, um Rückmeldung bitten, nicht werben
- [ ] Lokale Spieletreffs besuchen, App am Tisch einsetzen

## Phase 4: Konto und gemeinsam spielen (Version 1.2)
- [x] Konzept, Entwürfe und Datenbank in Supabase (18.12., `KONTO.md`, `supabase/`)
- [ ] Anmelden mit Apple und Google einrichten
- [ ] Freunde, Spieler-Tab mit Umschalter, Übertragen, Freundesprofil
- [ ] Live-Partie mit Warteschlange, danach gemeinsame Serien und Turniere
- Früher als geplant (vorher: erst ab einigen hundert Geräten). Supabase ist im kostenlosen Tarif, die Kosten kommen erst mit vielen Nutzern

## Messen statt raten
- Monatlich in App Store Connect: Aufrufe der Produktseite, Downloads je Kampagne, Bewertungen
- Ergebnisse hier mit Datum eintragen und danach entscheiden, wofür Zeit und Geld gehen

## Was bewusst nicht
- Keine bezahlte Werbung, kein Tracking in der App, keine Werbung in der App
- Keine Einladungs-Prämien oder Zwangs-Teilen
