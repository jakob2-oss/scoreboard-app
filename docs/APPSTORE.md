# App Store

Stand 13.12.2026. Account, Bundle-ID, App und Store-Eintrag (Version 1.0.0) sind angelegt. Es fehlt der erste Build: API-Schlüssel, Secrets, Workflow (Schritte 5 bis 7).

## Schon fertig (im Repo)
- iPhone-Projekt mit Capacitor unter `ios/` (nur iPhone, Hochformat, Deutsch und Englisch), Bundle-ID `de.oinano.app`
- Bau der App: `npm run build:app` (relative Pfade, ohne Service Worker, Ordner `dist-app`)
- In der App: Teilen über das iPhone-Menü, Vibration, Statusleiste passend zum Design, Zurück-Wischen
- Schrift Jost in der App (kein Google Fonts), keine Verbindung zu Dritten
- App-Icon (1024 px, ohne Transparenz) und Startbild hell und dunkel, Vorlagen in `assets/`
- Privacy Manifest `ios/App/App/PrivacyInfo.xcprivacy` (Datei-Zeitstempel, UserDefaults)
- Datenschutz: https://jakob2-oss.github.io/scoreboard-app/datenschutz.html
- Hilfe (Support-URL): https://jakob2-oss.github.io/scoreboard-app/hilfe.html
- Workflow `.github/workflows/ios.yml`: baut, signiert und lädt zu TestFlight hoch (nur von Hand gestartet)
- Store-Bilder 6,9 Zoll (1320 × 2868) in `docs/store/`, Stand 13.12.2026. Neu erzeugen: Startseite, Kniffel und Sieger mit
  `SHOTS=<Ordner> node e2e/store.cjs` (Dateien `de-*`, `en-*`), Schocken, Titelseite und Serie mit
  `STORE=1 STORE_EN=1 SHOTS=<Ordner> npm run e2e` (`37f-schocken-tisch`, `front-page`, `store-6-serie`, `en-*`)
- Kopfzeile der Produktseite (5244 × 2950, PNG, ohne Text außer dem Namen, für beide Sprachen): `docs/store/kopfzeile.png`,
  Vorlage `assets/store/kopfzeile.html` (gerendert im Browser mit 2622 × 1475 und doppelter Auflösung). Gilt auch für die Suchergebnisse.
- Umzug der Daten aus der Browser-Version: Zahnrad auf der Startseite, Daten, „Sicherung speichern“, in der App „Sicherung einlesen“

## Schritte für Jakob (alles am iPhone möglich)
1. **Apple Developer Program** beitreten (App „Apple Developer“, als Einzelperson, 99 € im Jahr).
2. **Team-ID** notieren: developer.apple.com, Account, Mitgliedschaft.
3. **Bundle-ID anlegen**: developer.apple.com, Certificates, Identifiers, „+“, App IDs, `de.oinano.app`, Beschreibung „Oina no“.
4. **App anlegen** in App Store Connect: Meine Apps, „+“, Neue App, Plattform iOS, Name „Oina no?“, Sprache Deutsch,
   Bundle-ID `de.oinano.app`, SKU `oinano`.
5. **API-Schlüssel** erzeugen: App Store Connect, Benutzer und Zugriff, Integrationen, App Store Connect API,
   Team-Schlüssel „+“, Name „GitHub“, Zugriff **Admin** (nötig, damit GitHub selbst signieren darf).
   Key-ID und Issuer-ID notieren, die .p8-Datei laden (geht nur einmal).
6. **Secrets in GitHub** eintragen (Repo, Settings, Secrets and variables, Actions, New repository secret):
   - `APPLE_TEAM_ID`: Team-ID aus Schritt 2
   - `APPSTORE_KEY_ID`: Key-ID
   - `APPSTORE_ISSUER_ID`: Issuer-ID
   - `APPSTORE_KEY`: kompletter Inhalt der .p8-Datei (mit BEGIN- und END-Zeile)
7. **Bauen**: GitHub-App, Actions, „iPhone-App zu TestFlight“, Run workflow. Dauert etwa 15 Minuten.
8. **Testen**: App „TestFlight“ auf dem iPhone, Oina no? installieren.
9. **Store-Eintrag** ausfüllen (Texte unten), Bilder aus `docs/store/` hochladen, „Zur Prüfung einreichen“.

## Store-Eintrag

**Name:** Oina no?

**Untertitel** (30 Zeichen): Punkte zählen am Spieleabend

**Kategorie:** Unterhaltung, zweite Kategorie Brettspiele

**Werbetext** (170 Zeichen):
Schluss mit Zettel und Stift. Wizard, Kniffel, Schafkopf, Schocken und eure eigenen Spiele: eintragen, rechnen lassen, Sieger feiern.

**Beschreibung:**
Oina no? ist der Punktezettel für euren Spieleabend.

Ob Wizard, Rommé, Uno, Phase 10, Schafkopf, Doppelkopf, Skat, Binokel, Kniffel, Schocken, Chic, Schwimmen oder Scrabble: Die App kennt die Regeln, rechnet mit und zeigt jederzeit, wer vorne liegt.

Eigene Spiele legt ihr in einer Minute an, mit Punkten, Runden, Leben oder Deckeln. Spielende, Leben und Deckel stellt ihr für jede Partie neu ein.

Nach dem Abend wartet die Titelseite: eine Zeitung über eure Partien, mit Schlagzeile, Dauerduellen und Roter Laterne, fertig zum Teilen in der Gruppe.

Serien über mehrere Abende, auf Wunsch jeder gegen jeden, Turniere, Profile mit Bilanz und Direktvergleich und Strichlisten für offene Runden gehören dazu.

Ohne Konto bleibt alles auf eurem Gerät. Mit Apple-Konto spielt ihr live zusammen, seht die Bilanz unter Freunden und führt Serien gemeinsam. Keine Werbung.

**Stichwörter** (100 Zeichen):
turnier,turnierplan,liga,kartenspiel,würfel,wizard,kniffel,schafkopf,doppelkopf,skat,schocken,rommé
(„punkte“ und „spieleabend“ stehen schon im Untertitel, Apple durchsucht beides gemeinsam)

**Support-URL:** https://jakob2-oss.github.io/scoreboard-app/hilfe.html
**Datenschutz-URL:** https://jakob2-oss.github.io/scoreboard-app/datenschutz.html

**App Store Connect am iPhone (23.12., Jakob):** Direktlinks wie `…/apps/6845351969/distribution/privacy` öffnen nicht.
Weg dorthin: appstoreconnect.apple.com/apps/6845351969 öffnen, in Safari „aA“, „Desktop-Website anfordern“, dann links in der
Seitenleiste „App-Datenschutz“.

**App-Datenschutz:** seit 1.1 mit Konto (vorher „Keine Daten erhoben“). In App Store Connect unter „App-Datenschutz“:
- Datenerhebung: **Ja**. Tracking: **Nein**. Alle Typen „mit der Identität verknüpft“, Zweck jeweils nur **App-Funktionalität**.
- **Kontaktinformationen:** Name, E-Mail-Adresse (Apple gibt sie teils als Weiterleitung heraus)
- **Identifikatoren:** Benutzer-ID
- **Nutzerinhalte:** Spielinhalte (Partien, Punkte, Serien), Fotos oder Videos (kleines Profilbild, falls gewählt, und Fotos von Spielern, Serien und eigenen Spielen in der Kontosicherung)
- **Andere Daten:** keine. Keine Nutzungsdaten, keine Diagnose, kein Standort.

**Hinweise für die Prüfung (1.1):** „An account is optional (Settings, Account): Sign in with Apple or a username and password.
All features work offline without an account. With an account users add friends by link, code or QR, play live games together
and share series. Demo account: username test@oinano.app, password in the review notes field. Account deletion is in
Settings, Account, Delete account; it deletes server data and revokes the Apple token.“ Das Passwort des Testkontos nur in
App Store Connect eintragen, nie hier. Kamera: Profilfotos und QR-Codes von Einladungen.

**Altersfreigabe:** „Vulgäre Sprache oder derber Humor“ und „Alkohol, Tabak, Drogen (Hinweise)“ jeweils **selten oder schwach**
(Spiel „Arschloch“, freche Otter-Sprüche, Trinkspiele Schocken und Chic). Alles andere „Nein“ bzw. „Keine“: kein Glücksspiel
um Geld, keine Inhalte von Nutzern, kein Web-Zugang, kein Teilen des Standorts. Ergebnis voraussichtlich 13+.

**Exportvorschriften:** in `Info.plist` gesetzt (keine eigene Verschlüsselung), Apple fragt nicht mehr nach.

**Preis:** kostenlos

**Verfügbarkeit:** alle Länder außer Festlandchina (verlangt Sicherheitsbewertung, AIGC-Erklärung und Registrierung)

**EU-Händlerstatus (DSA):** kein Händler (kostenlos, keine Einnahmen)

**Copyright:** Jahr und voller Name des Rechteinhabers, ohne ©

**Kopfzeile und Suchergebnisse** (Kreativinhalte, ab iOS 27): vorerst leer, dann nimmt Apple die Bildschirmfotos.
Apple will darin kein Logo, nur kurzen Text, das Wichtige in der sicheren Mitte (bei 5244 × 2950 etwa 1400 × 960), Format PNG.
`docs/store/kopfzeile.png` passt deshalb nicht (Logo, Motive am Rand) und wird neu gemacht.
Bilder nie über Fotos oder geteilt aus der Claude-App hochladen: Die werden verkleinert und heißen „image.jpeg“, das lehnt Apple ab.
Unverändert ankommen sie als ZIP oder direkt von GitHub in Safari, über „In Dateien sichern“.

## Store-Eintrag Englisch
**Englisch (USA) ist Hauptsprache** (App-Informationen, Primäre Sprache), Deutsch zusätzlich.
So sehen Deutschland, Österreich und die Schweiz Deutsch, alle anderen Länder Englisch.
Bilder: `docs/store/en/` (1320 × 2868).

Kamera- und Fotohinweis: `ios/App/App/de.lproj` und `en.lproj/InfoPlist.strings`, iOS wählt die Sprache selbst.

**Subtitle** (30 Zeichen): Scorekeeper for game night

**Promotional Text** (170 Zeichen):
No more pen and paper. Quick notes for any game, or pick Yahtzee, Wizard, Phase 10 and many more. Enter the scores, the app adds up and crowns the winner.

**Description:**
Oina no? is the score sheet for your game night.

Start a quick game for anything you play, or pick one the app already knows: Yahtzee, Wizard, Rummy, Uno, Phase 10, Qwixx, Scrabble, President, Skat, Doppelkopf, Schafkopf and many more. The app knows the rules, does the math and always shows who is ahead.

Create your own games in a minute, with points, rounds, lives or lids.

Every win gets a podium and a cheeky comment. After the night, the front page is waiting: a newspaper about your games, with headline, rivalries and the lanterne rouge, ready to share with your group.

Play tournaments as knockout, groups or round robin, keep series over several nights, and see who wins the most in every player's profile with records and head-to-head stats.

Without an account everything stays on your device. With an account you play live together, see your record among friends and keep series together. No ads.

**Keywords** (100 Zeichen):
score,tally,points,counter,card,dice,board,party,yahtzee,wizard,phase 10,rummy,uno,tournament,league
(„scorekeeper“, „game“ und „night“ stehen schon im Untertitel, Apple durchsucht beides gemeinsam)

**Support URL:** https://jakob2-oss.github.io/scoreboard-app/help.html
**Privacy Policy URL:** https://jakob2-oss.github.io/scoreboard-app/privacy.html

## Bei der Prüfung beachten
- Apple lehnt Apps ab, die nur eine Webseite zeigen (Richtlinie 4.2). Dagegen sprechen: läuft komplett offline,
  natives Teilen und Vibration, keine Anmeldung. Bei einer Ablehnung gezielt nachbessern.
- Markennamen (Wizard, Kniffel, Yahtzee, Phase 10) stehen bewusst in Stichwörtern und Werbetext (Entscheidung Jakob).
  Richtlinie 2.3.7 erlaubt fremde Marken dort eigentlich nicht. Beanstandet Apple das, die Stichwörter ohne Marken
  neu fassen: punkte,spieleabend,kartenspiel,würfelspiel,punktezettel,schafkopf,doppelkopf,skat,schocken,rommé
- **Hinweis für die Prüfer** (App Review, Notizen): „Punktezettel für Spieleabende. Funktioniert komplett offline,
  kein Login nötig. Alle Daten bleiben auf dem Gerät. Zum Ausprobieren: Startseite, Wizard antippen, Spieler wählen.“
- Privacy Manifest (`ios/App/App/PrivacyInfo.xcprivacy`): Datei-Zeitstempel (Filesystem-Plugin) und UserDefaults.
  Kommt ein neues Plugin dazu, prüfen, ob es Gründe verlangt; sonst lehnt App Store Connect den Upload ab (ITMS-91053).

## Updates
- **Ablauf:** PR mergen, Workflow „iPhone-App zu TestFlight“ starten, in TestFlight ausprobieren, dann in
  App Store Connect eine **neue Version** anlegen (z. B. 0.13.0), den Build wählen, „Neuerungen“ auf Deutsch und
  Englisch ausfüllen, einreichen. Jedes Update wird wieder geprüft, meist in ein bis zwei Tagen.
- **Versionsnummer:** kommt aus `package.json`. Vor jedem Update erhöhen, sonst lehnt App Store Connect eine schon
  freigegebene Nummer ab. Die Build-Nummer zählt der Workflow selbst hoch.
- **Neuerungen-Text:** kurz und konkret, gleiche Regeln wie in der App (keine Werbesprüche).
- **Phasenweise Veröffentlichung** einschalten: verteilt ein Update über sieben Tage, lässt sich bei einem Fehler anhalten.
- **Bestehende Daten:** Updates dürfen gespeicherte Partien nie verlieren. Änderungen an der Datenbank nur mit
  Dexie-Versionssprung und Migration, vorher mit einer alten Sicherung testen.
- **Apple-Vorgaben ändern sich jährlich:** Seit 28.04.2026 müssen Uploads mit Xcode 26 und iOS-26-SDK gebaut sein
  (der Workflow nimmt immer das neueste stabile Xcode). Für April 2027 wird iOS-27-SDK und mindestens iOS 15 erwartet,
  die App zielt schon auf iOS 15. Regelmäßig developer.apple.com/news/upcoming-requirements ansehen.
- **Altersfreigabe und Angaben** prüfen, wenn Apple neue Fragen einführt (zuletzt 2026: Stufen 13+, 16+, 18+ und
  neue Inhaltsangaben). Unbeantwortete Fragen sperren das Einreichen von Updates.
- **Vereinbarungen:** Neue Bedingungen im Developer-Account müssen akzeptiert sein, sonst schlägt der Upload fehl.
- **Mitgliedschaft** (99 € im Jahr) verlängern: läuft sie aus, verschwindet die App aus dem Store.
- **Neue Funktionen mit Daten** (Konto, Online-Sync, Analyse, Werbung) ändern die Angaben zum App-Datenschutz
  und die Datenschutzseite. Vor so einer Änderung beides anpassen.

## Rückfrage der Prüfung (14.12.2026, Richtlinie 2.1, Information Needed)
Apple wollte eine Bildschirmaufnahme vom echten Gerät und Antworten auf sieben Fragen.
Die Antwort steht auch im Feld „Notizen“ unter „Informationen zur App-Prüfung“, damit sie bei Updates dabei ist.

```
1. Screen recording: attached (iPhone, latest iOS). It starts with launching the app and shows the typical flow: choosing a game, adding players, entering scores round by round, finishing the game, the winner screen, game history and player profiles. The app has no account registration or login, no user-generated content shared with others, and no paid content.

2. Purpose and audience: Oina no? is a digital score sheet for board and card game nights with friends and family. Instead of pen and paper, players enter their points per round; the app knows the scoring rules of common games (e.g. Yahtzee, Rummy, Phase 10, Skat, Doppelkopf, Schafkopf), adds everything up, shows who is ahead and celebrates the winner. Series over several evenings, simple tournaments, player profiles with head-to-head records and tally lists are included. Target audience: people of all ages who play board and card games together.

3. Setup and main features: no setup, login or sample files needed. Open the app, tap a game (for example "Kniffel"/"Yahtzee") or "Schnelles Spiel"/"Quick game", add two or more player names, start, enter points for each round, then tap "Beenden"/"Finish" to see the result. History, series and player statistics are in the tabs at the bottom. The app is available in German and English (follows the device language).

4. External services: none. The app works completely offline. All data is stored locally on the device. There are no analytics, ads, accounts, payment processors or AI services. The only system features used are the iOS share sheet, haptic feedback and local file storage for backups.

5. Regional differences: none. The app works the same in all regions.

6. Regulated industry / third-party material: not applicable. The app does not operate in a regulated industry. Game names are used only to identify which game is being scored; the app contains no rules texts, artwork or other material from these games and is not affiliated with their publishers.

7. In-App Purchase: none. The app is completely free, with no purchases or subscriptions.
```
