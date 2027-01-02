# Architektur: Gerät und Server

Wie die App aufgebaut ist, wo Daten liegen und wie Geräte sich abgleichen.
**Bei jeder Änderung an `src/store.ts`, `src/db.ts`, `src/sync/` oder `supabase/` diese Datei mit anpassen.**
Ergänzend: `DATENMODELL.md` (Felder der lokalen Datensätze), `KONTO.md` (Abläufe, Bilder, Arbeitsstand der Community).

## Schichten

| Schicht | Datei | Aufgabe |
|---|---|---|
| Spiel-Logik | `src/game/*` | reine Funktionen: Regeln, Punkte, Statistik, Auszeichnungen |
| App-Zustand | `src/store.ts` | Abläufe, Bildschirme, Speichern |
| Gerät | `src/db.ts` | IndexedDB `punktezettel` (Dexie) |
| Oberfläche | `src/ui/*` | React-Ansichten, kein Datenzugriff |
| Abgleich | `src/sync/*` | alles mit Konto und Server |
| Server | `supabase/` | Tabellen, Regeln, Funktionen |

Grundsatz: **Das Gerät ist die Wahrheit, der Server ein Treffpunkt.** Ohne Konto läuft kein Code aus `src/sync/`
(dynamischer Import, Schalter `communityEnabled()` in `src/sync/config.ts`). Die App funktioniert vollständig offline.

## Gerät

- **`punktezettel`** (IndexedDB): players, templates, games, rounds, entries, results, events, tallies.
  Nichts wird hart gelöscht, nur `deletedAt` gesetzt. Jeder Datensatz hat `updatedAt`, der neuere gewinnt.
- **`oinano-sync`** (IndexedDB, `src/sync/outbox.ts`): Warteschlange der noch nicht gesendeten Zeilen und Merker.
  Löscht man sie, geht nichts verloren außer Ungesendetem.
- **localStorage**: `oinano.auth` (Sitzung), `oinano.community` (`1` an, `demo` Beispielwelt), `oinano.scorers`
  (wer in welcher Live-Partie einträgt), `oinano.backup` (Kontosicherung an oder aus).
- Spieler tragen optional `animal` (Tier-Avatar, `none` = Buchstabe). Fehlt es, folgt das Tier fest aus der ID
  (`src/ui/animals.ts`). Partien speichern nur Kopien der Spieler, deshalb liest der Avatar die Wahl über
  `usePlayerAnimal` aus der aktuellen Spielerliste. Das Feld reist mit der Kontosicherung, nicht zu Freunden.
- Turnier mit Teams: `bracket.teams` hält die Teams (ID, Name, Farbe, Mitglieder), in den Tischen stehen Team-IDs.
  `bracketPlay` startet eine Teampartie mit genau diesen IDs (`pendingMatch.teams`), `bracketRecord` ordnet die
  Ergebnisse der Mitglieder über `entrantOf` wieder dem Team zu. Titel und Platz zählen für jedes Mitglied.
- `results` sind abgeleitet (Platz, Punkte, Extras je Spieler und Partie). `EXTRA_VERSION` in `src/game/extras.ts`
  hochzählen, wenn sich die Berechnung ändert: dann rechnet `refreshExtras` alle Partien neu.

## Server (Supabase, Projekt „Oinano“, Irland)

Migrationen in `supabase/migrations/`, Regelprüfung in `supabase/tests/regeln.sql`.

| Tabelle | Inhalt |
|---|---|
| profiles | Name, Farbe, Bild, Kennzahlen teilen |
| profile_stats | Kennzahlen je Zeitraum, Auszeichnungen, Klasse |
| friends | Freundschaft als Paar (user_a < user_b) |
| invites | Einladung: Freund (fester Link, `multi`) oder Platz (QR, einmalig) |
| games | gemeinsame Partie: Besitzer, Eintragende, Status |
| seats | Plätze, mit oder ohne Konto |
| entries | ein Feld je Platz, Runde und Kategorie |
| series, series_members | gemeinsame Serien und Turniere |
| series_requests | Anfrage eines Mitglieds an die Leitung: Partie aus der Serie nehmen (Migration 012) |
| user_backup | Kontosicherung, ein Datensatz je Zeile |

**Anmeldung:** Apple (iPhone nativ, im Web über Supabase) oder Benutzername und Passwort (seit 22.12.,
„Mit Benutzername anmelden“ unter dem Apple-Knopf). Supabase braucht eine Adresse, deshalb wird aus dem Namen
`name@nutzer.oinano.app` (`src/sync/username.ts`). E-Mail-Bestätigung ist in Supabase aus (`mailer_autoconfirm`),
es wird nie eine Mail verschickt; kein „Passwort vergessen“, dafür „Passwort ändern“. Mit @ im Namen gilt die Eingabe als
Adresse (Testkonto). Zugangsdaten stehen nirgends im Code.

**Einladungen:** Der Freundeslink ist fest (Migration 013, `invites.multi`): viele Leute können ihn annehmen, er gilt,
bis man „Neuen Link erstellen“ tippt. Link `einladung.html#<token>/<Code>`; die Seite zeigt den Code und „Oina no? laden“.
In der iPhone-App öffnet der Link per Universal Link direkt die App (Berechtigung `applinks:jakob2-oss.github.io`, die Datei
`apple-app-site-association` liegt im Repo `jakob2-oss.github.io`, Vorlage in `docs/universal-links/`).
`onOpenLink` (`src/lib/native.ts`) nimmt `oinano://` und diese Links. QR-Codes scannt die App selbst (`src/lib/scan.ts`,
Plugin `@capacitor/barcode-scanner`). Ohne Migration 013 legt die App wie früher einmalige Einladungen an.
Zurück in der App lädt `useLive` höchstens einmal je Minute die Freunde neu, damit geänderte Profilbilder ankommen.

**Freunde auf dem Gerät:** Ein Spieler mit Konto (`linkedUserId`) ist nur gesperrt (Name, Farbe, Bild, Löschen), solange er
mit dem angemeldeten Konto befreundet ist (`isLockedFriend`, Liste `friendIds` im Store aus `ensureFriendPlayers`).
Freunde eines früheren Kontos oder nach dem Abmelden verhalten sich wie lokale Spieler.

**Regeln (RLS):** Ohne Anmeldung kein Zugriff. Lesen darf, wer in der Partie oder der Serie dabei ist.
Ändern darf bei games nur die Eintragende (`scorer_id`), löschen nur der Besitzer (`owner_id`).
Trigger: `touch_updated_at` (Serverzeit), `entries_last_write_wins`, `games_guard`, `seats_guard`
(ein per QR übernommener Platz bleibt beim Konto), `series_guard`, `user_backup_newer`.

**Funktionen:** `accept_invite` (Freund oder Platz), `take_over` (Weiter eintragen), `hand_over_series`,
`take_over_series`, `delete_account`. Prüf-Funktionen im Schema `private`.

**Realtime:** games, seats, entries, series, user_backup.

## Abgleich (`src/sync/`)

| Datei | Aufgabe |
|---|---|
| `client.ts`, `account.ts` | Verbindung, Anmeldung, Freunde, Einladungen |
| `outbox.ts`, `engine.ts` | Warteschlange und Senden |
| `map.ts` | Partie lokal und Server-Zeilen ineinander umrechnen |
| `live.ts`, `useLive.tsx` | gemeinsame Partien |
| `share.ts` | Partien eines Freundes vormerken |
| `series.ts`, `seriesSync.ts` | gemeinsame Serien |
| `seriesRemove.ts` | Partie aus einer Serie nehmen, Anfragen an die Leitung |
| `backup.ts` | Kontosicherung |
| `stats.ts`, `useStatsUpload.ts` | Kennzahlen fürs Freundesprofil |
| `JoinUi.tsx` | Mitspielen per QR |

**Senden (`engine.ts`):** Die Warteschlange wird in Tabellen-Reihenfolge abgearbeitet (games vor seats vor entries).
Schlägt ein Stapel fehl, wird jede Zeile einzeln versucht. Besetzt ein anderer Eintrag dasselbe Feld
(Fehler 23505), wird der alte gelöscht und neu gesendet. Abgelehnte Zeilen fallen nach 5 Versuchen weg.
Ohne Netz bleibt alles liegen und geht beim nächsten Mal raus.

**IDs:** Lokale IDs werden über `toUuid` zu Server-IDs. Platz-ID = `seatIdOf(Partie, Spieler)`, so erkennt
jedes Gerät seinen eigenen Platz wieder.

**Kniffel ohne Zettel:** Beendete Partien gehen ohne Zettel raus, die Runden entstehen beim Empfänger aus den Einträgen.
`remoteToGame` gibt jeder Zeile ihre Kategorie aus `rules.params.categories` (gleiche Nummer), sonst fehlt oben/unten
und damit der Bonus. Früher ohne Kategorie angekommene Zeilen bekommen sie beim nächsten Holen nachgetragen;
dafür holt jedes Gerät einmal alles neu (Merker `pulledAll:4`, Stufe 4 bringt auch `ownerId`/`scorerId`). Danach
rechnet `resettle` das Endergebnis neu.

**Verrutschte Runden:** Ein Eintrag, dessen Runde es auf dem Gerät nicht gibt, zählt nirgends. Beim Holen kommt er in
die Zeile, in der er oben steht (nur gleiche Rundennummer behält die eigene Runde). Beim Start ordnet `rehomeOrphans`
solche Einträge über die abgeleitete Runden-ID (`roundIdOf`) ihrer Zeile zu. `repushOwn` löscht oben nur noch Einträge,
die hier nach dem Stand oben gelöscht wurden; früher löschte es auch Einträge ohne Runde und verschob so die von Hand
eingefügte letzte Runde von Cambio und High Low Jack.

## Serien mit mehreren Konten

**Leitung zuerst:** Wem welche Serie gehört, holt jedes Abholen als Erstes (`loadOwners`, alle sichtbaren Serien mit
`owner_id`), gemerkt im Gerät (`seriesOwners`) für einen Start ohne Netz. Bis die Antwort da ist, sendet das Gerät keine
Serie. Früher war die Zuordnung nach einem Neustart leer: Ein Mitglied hielt sich dann für die Leitung (alle Knöpfe,
Handergebnisse kamen nie an) und schickte Partien ohne `series_id` oder gar nicht. Einmalig holt jedes Gerät alle Serien
neu (`seriesPulled:2`) und schickt hier eingetragene Serienpartien, die nie oben ankamen (`seriesGames:1`).

**Nur die Leitung ändert die Serie.** Für ein Mitglied gilt immer der Stand der Leitung (`pullSeries`), auch wenn es
selbst etwas geändert hat. Mitglieder spielen Duelle, tragen aber keine Ergebnisse von Hand ein und bauen nichts um.
Ihre Partien gehen mit `series_id` hoch; das Gerät der Leitung trägt sie beim Abholen ins Duell ein (`applyShared`,
`leagueRecord`) und schickt die Serie an alle.

**Zwei Partien für ein Duell:** Kommt für ein entschiedenes Duell noch eine Partie, zählt sie nicht von selbst
(`Fixture.alt`). Die Leitung bekommt eine Meldung und wählt im Duell, welche zählt (`pickFixtureGame`).

**Zurücknehmen:** die Leitung immer; ein Mitglied nur seine eigene Partie (`HistGame.scorer`, aus `scorer_id`
bzw. `owner_id` der Partie). Dann verlässt die Partie die Serie wie unten.

**Löschen:** Eine Serienpartie bleibt beim Löschen in ihrer Serie (`Game.keepInSeries`; im Papierkorb, in Verlauf
und Statistik nicht mehr, in den Serienansichten über `useSeriesHistory`). Die Frage „Auch aus … nehmen?“ bietet
beides. Aus der Serie nehmen geht je nach Rolle (`removeWay`):
- Serie nur auf dem Gerät oder ich leite sie: direkt. Als Leitung steht die Partie danach in `GameEvent.removed`
  (Server-ID), jedes Gerät löst sie beim Empfang der Serie (`applySharedEvent`).
- Ich habe die Partie eingetragen: `Game.leftFrom` geht mit der Partie hoch (`series_id` bleibt, `settings.left`),
  das Gerät der Leitung löst sie und öffnet das Duell wieder.
- sonst: Anfrage in `series_requests`, ohne Netz vorgemerkt (`askLead`) und beim nächsten Abholen gesendet.
  Die Leitung sieht sie oben auf der Serienseite (Entfernen oder Behalten) und bekommt eine Meldung.

**Eigene Spiele von Mitspielern:** Partien anderer Konten mit eigener Vorlage legen diese bei mir unter „Eigene Spiele“
an (`adoptTemplates`), außer ich habe sie gelöscht oder es war eine Einmal-Partie (`rules.saved === false`).

**Freund entfernen:** im Freundesprofil. Die Freundschaft ist ein Paar, sie endet für beide; Partien und Spieler bleiben.

## Live-Partie

Gemeinsam ist eine Partie, sobald ein Freund mit Konto mitspielt oder sie in einer gemeinsamen Serie liegt (`isShared`).
Grundsatz: **Eine Person trägt ein, alle anderen Geräte spiegeln ihren Zettel genau.**

**Zettel (`Sheet` in `map.ts`):** Der ganze Stand in einem Stück in `games.settings.sheet`: alle Runden (Nummer, Kategorie)
und alle Felder (Eintrag-ID, Platz, Runde, Kategorie, Werte), dazu `rev` (Fassung, zählt hoch) und `by` (sendendes Gerät,
`oinano.device`). Er kommt ganz an oder gar nicht; einzelne abgelehnte Felder können nichts blockieren (das war der
Fehler in der Cambio-Partie vom 20.12.). Keine Datenbank-Änderung nötig. Die Tabelle `entries` wird weiter mitgeschrieben,
damit ältere App-Versionen mitlesen; gelesen wird sie nur bei Partien ohne Zettel.

**Qwixx-Zettel:** Die Kreuze stehen als Bitmaske in den Werten des Eintrags (`rotX`, `gelbX`, `gruenX`, `blauX`), die Zahl der
Kreuze weiter in `rot`, `gelb` usw., direkt eingetragene Punkte in `pts`. Damit reisen sie im Zettel mit, ohne Änderung am
Server. Die Store-Aktionen `qxTap`, `qxFehl`, `qxGo` und `setSheetPts` ändern nur den Stand auf diesem Gerät; wer zusieht,
kann wechseln und wischen, aber nichts ankreuzen. Beim Schließen einer Reihe gibt es keine Meldung, nur eine Vibration.

**Eigene Zettel (Kniffel, Qwixx, `game.own`, in `settings.own`):** Jede Person mit Konto trägt ihren Platz auf dem eigenen
Handy ein. Der Zettel bleibt ein Stück, aber Mitspielende schicken nur die Felder ihres Platzes an `write_own_cells`
(Migration 014). Der Server ersetzt dort nur diese Felder, zählt `rev` hoch und setzt `by`; alles andere bleibt. Wer die
Partie leitet (scorer_id), sendet wie bisher den ganzen Zettel, trägt aber nur den eigenen Platz und die Gäste ohne Konto
ein. Beim Spiegeln (`keepSeats` in `applyRemoteGame`, `mirrorSheet`) bleiben die Felder der eigenen Plätze, wie sie hier
sind (hat ein Platz hier noch keine Felder, gilt der Server), der Rest kommt vom Server; kein „Zwei Stände“, `guardSheets`
hält nichts zurück. Nach jedem Spiegeln wird gemerkt, was oben für die eigenen Plätze steht (`ownSeen`); weicht der
Stand hier ab (etwa weil der ganze Zettel der Leitung ihn überschrieb), schickt `pushOwnCells` die eigenen Felder wieder.
Im Store sperren `ownOnly` (Mitspielerin: nur der eigene Platz) und `othersOwn` (Leitung: Plätze der Freunde) die
Eingabe, auch beim Rückgängig und beim Übernehmen eines geholten Stands. Beenden, Kategorien und das Umschalten
(Spielmenü „Eigene Zettel“) gibt es nur bei der Leitung. Beendet gilt wieder der ganze Zettel. Kennt der Server
`write_own_cells` nicht, fällt die App auf „eine Person trägt ein“ zurück. Mitspielende merken das beim ersten Senden,
die Leitung mit einer einmaligen Probe (`probeOwn`: Aufruf mit leeren IDs, den der Server sonst mit „nicht dein Platz“
ablehnt). Dann gibt sie die Plätze der Freunde frei, und der Abgleich behandelt die Partie wie jede andere.
Eigene Felder bleiben beim Spiegeln nur, wenn sie hier seit dem zuletzt oben gesehenen Stand (`ownSeen`) geändert wurden;
sonst gilt oben, damit zwei Geräte desselben Kontos nicht auseinanderlaufen. Eine Eintrags-ID, die schon zu einem
anderen Platz gehört, lehnt der Server ab und übernimmt auch das Gerät nicht. Tippt die Leitung einen gesperrten Platz an,
fragt die App („Lena trägt selbst ein“, „Hier eintragen“); übernommene Plätze stehen im Store unter `taken` (je Partie,
nur auf diesem Gerät) und fehlen danach in `othersOwn`.

**Senden:** Nur die Eintragende, 700 ms nach jeder Änderung (`queueGameState`), auch beim Schließen (Beenden).
Laufende Partien gehen nur so raus, nie über den Sammelversand `queueGames` (der hat keinen Zettel).

**Holen:** Meldet der Server per Realtime eine Änderung an einer Partie, wird sofort nur diese geholt und gespiegelt
(`refreshGame`, gebündelt, etwa 2 s bis zum anderen Handy). Das volle Abholen (Sicherung, Serien, Freunde, alle Partien)
läuft alle 15 s und bei Löschungen.

**Spiegeln (`applyRemoteGame`, `mirrorSheet`):**
- Trägt jemand anderes ein: immer spiegeln, auch eine kleinere Fassung (die neue Eintragende kannte die letzte nicht).
  Runden nach Nummer, Felder nach Platz, Runde und Kategorie, mit den IDs des Senders. Was fehlt, wird hier gelöscht.
- Trage ich ein: mein eigenes Echo ändert nichts (auch die Partie selbst wird nicht neu geschrieben). Eine neuere Fassung
  von meinem anderen Gerät (gleiches Konto) wird gespiegelt, eine ältere nicht.
- Nie zurück: die Serverzeit der Partie (`games.updated_at`) des zuletzt Gespiegelten wird gemerkt, ältere Antworten
  (zwei Abholungen überholen sich) werden übergangen.
- Ohne Zettel (ältere App sendet): Feld für Feld wie bisher (Runden nach Nummer, ein Feld je Platz, Serverstand gilt,
  wenn jemand anderes einträgt).

**Zwei Stände (Konflikt):** Jedes Gerät merkt sich den letzten Stand, den es sicher mit dem Server teilte
(`oinano.synced`: Schlüssel `stateKey` = Runden und Felder ohne IDs, dazu „beendet“). Gesetzt beim Spiegeln, bei gleichem
Stand und beim Echo der eigenen Sendung. `oinano.sent` hält Fassung und Schlüssel der letzten eigenen Sendung; beim Spiegeln
wird er gelöscht. Gefragt wird nur, wenn
- hier selbst etwas eingetragen oder beendet wurde, das nie oben ankam (`sent` weicht vom sicheren Stand ab; eine bloß
  geänderte Zuordnung, etwa nach Mitspielen per QR-Code, zählt nicht),
- oben ein anderer Stand steht (jemand anderes trägt ein, oder eine neue Fassung vom eigenen anderen Gerät),
- und beide verschieden sind. Das gilt auch, wenn eine Seite schon beendet hat.

Dann bleibt hier alles unverändert und gesperrt (auch der Status der Partie), und das Blatt „Zwei Stände“
(`ConflictSheet` in `useLive.tsx`) erscheint, auf jedem Bildschirm (außerhalb der Partie mit deren Namen). Es nennt die
Runde hier und dort, ab welcher Runde es abweicht, und zeigt beide Zettel zum Umschalten (`conflictStates`, `sheetState`:
Runden mal Spieler, Summe, Abweichungen farbig). Wahl:
- „Stand von Anna übernehmen“ (`takeTheirs`): Serverstand ganz spiegeln, samt Status. Was von meinem Stand noch in der
  Warteschlange liegt, wird verworfen. War die Partie hier beendet und läuft dort weiter, wird das Ergebnis hier entfernt.
- „Meinen Stand behalten“ (`keepMine`): Eintragen übernehmen (`take_over`, falls jemand anderes eintrug), Serverstand als
  neue Grundlage merken, eigenen Stand mit höherer Fassung senden; die anderen spiegeln ihn. Auch mit beendeter Partie.
- Hat dort jemand beendet und hier lief sie noch, gibt es nur „Ergebnis von Anna übernehmen“ (eine beendete Partie wird nicht
  wieder geöffnet).

**Vor dem Senden (`guardSheets`, in `pushNow`):** Liegt ein Zettel in der Warteschlange und oben trägt inzwischen jemand
anderes ein, oder oben steht von einem anderen Gerät ein anderer Stand als der gemeinsame (die Fassungsnummer allein reicht
nicht, wer offline mehr eingetragen hat, hat auch mehr Fassungen gezählt), geht er nicht hoch. Er wird aus der Warteschlange
genommen (der Stand bleibt im Gerät), die Partie geholt, und es kommt „Zwei Stände“. Lehnt der Server eine Sendung trotzdem
ab, wird die Partie gleich nachgeholt (`recheck`).

**Weitere Regeln:**
- Was schon genau so oben steht, wird nicht noch einmal gesendet (sonst schaukelten sich zwei eigene Geräte auf).
- Ohne Plätze wird nie gesendet. Kam eine Partie an, bevor ihre Plätze oben waren, werden sie nachgetragen, und ein nur
  teilweise übernommener Zettel gilt nicht als gesehen (er wird beim nächsten Holen ganz übernommen).
- Die Kontosicherung lässt Runden und Felder von Live-Partien in Ruhe (`isLive`); sie kommen nur über den Zettel.
- Nach „Weiter eintragen“ bleibt die Eingabe gesperrt, bis der letzte Stand geholt ist.
- Ändert sich eine beendete Partie durch Spiegeln, wird ihr Endergebnis neu gerechnet (`settleRemote`).

**Wer trägt ein:** `games.scorer_id`. Gemerkt in `scorers` (bleibt über Neuladen). Andere sehen die Leiste
„Lena trägt ein“, Eingaben sind gesperrt. Der Server lässt nur die Eintragende die Partie ändern.
„Weiter eintragen“ ruft `take_over`, dann `claim` und holt sofort den letzten Stand und spiegelt ihn (`refreshGame`),
bevor man einträgt. Übernahmen werden gezählt: ein Abholen, das vor der Übernahme begann, ändert nichts.

**Verwerfen:** Der Besitzer löscht die Partie auf dem Server (`deleteRemoteGame`): vorher wird sie als verworfen gemerkt
(`oinano.gone`, wird nie wieder gesendet) und aus der Warteschlange genommen, nach 4 s wird noch einmal gelöscht
(falls eine Sendung unterwegs war). Die anderen merken beim Holen, dass die laufende Partie fehlt (`dropGone`).
Verwirft jemand anderes, bleibt sie auf dem Server (nur der Besitzer darf löschen).
Beim Schließen wartet die App bis 2 s, bis Beenden oder Verwerfen gespeichert ist, statt fest 300 ms.

## Spieler zuordnen

Jedes Gerät hat eigene Spieler. Ein Platz vom Server wird so einem lokalen Spieler zugeordnet (`playerFor` in `live.ts`):

1. eigener Platz (gleiche Platz-ID): derselbe Spieler. Hat ihn jemand per QR übernommen, wird er mit dessen Konto verknüpft
2. Platz mit meinem Konto: der Spieler „ich“
3. Platz mit fremdem Konto: der mit diesem Konto verknüpfte Spieler
4. Platz ohne Konto: lokaler Spieler gleichen Namens (Groß- und Kleinschreibung egal)
5. sonst neu angelegt

Beim Senden trägt der eigene Platz immer das eigene Konto. Die Spieler einer Partie haben das Merkmal „ich“ nicht,
darum schlägt `queueGameState` es in der Datenbank nach.

Freunde werden bei jedem Abholen abgeglichen (`ensureFriendPlayers`, schreibt nur bei Unterschieden): Name und Farbe
bestimmt der Freund, ein per QR verknüpfter Spieler heißt danach wie sein Konto. Neue Freunde legt sie nur an, wenn weder
der App-Zustand noch die Gerätedatenbank schon einen verknüpften Spieler hat.

Serien ordnen Personen genauso zu (`seriesSync.ts`): Konto, sonst Name, sonst neu.
Eine empfangene Serie läuft (`active`), solange die Leitung sie nicht beendet hat; so steht sie beim Beenden einer Partie
auf jedem Gerät zur Wahl. `active` selbst bleibt Sache des Geräts.
Der Server kennt Serien und Partien unter `toUuid(id)`. Kommt eine Partie mit `series_id` zurück, wird sie der
lokalen Serie mit dieser umgerechneten ID zugeordnet (ältere IDs sind keine UUID).
Doppelte Spieler lassen sich zusammenführen (`mergePlayer`, `mergeDuplicates`): der eine wird gelöscht
mit `mergedIntoId`, seine Partien wandern zum anderen.

## Kontosicherung

`backup.ts` legt jeden lokalen Datensatz als Zeile in `user_backup` ab (Art, ID, Inhalt, Zeitstempel).
Je Zeile gewinnt der neuere Stand, gelöscht wird nur markiert. Jedes Gerät mit demselben Konto hat so denselben Stand.
Fotos bleiben auf dem Gerät.
Hochgeladen wird, was seit dem letzten Senden einen neueren Zeitstempel hat. Darum bekommen Endergebnisse, die nachträglich
entstehen (Partie von einem anderen Gerät, neu gerechnet, Kennzahlen nachgerechnet), den Zeitstempel von jetzt; der Zeitpunkt
der Partie steht in `createdAt` und in der Partie selbst.

## Kennzahlen für Freunde

Nach jeder Partie lädt `useStatsUpload` die Kennzahlen hoch (`profile_stats`): Leistung, Ø Platz, Anteile der Spiele,
Form, Leistung je Spiel, Auszeichnungen, Klasse. Drei Zeilen (Zeiträume) in einem Paket, alle mit denselben Feldern:
fehlende Felder setzt der Server auf leer, und `awards` darf nicht leer sein (sonst lehnt er alles ab). Keine einzelnen Partien. Das Freundesprofil nimmt die Server-Werte,
fällt aber auf die gemeinsamen Partien im Gerät zurück, wenn diese mehr Klassenpunkte ergeben
(Server-Stand von einer älteren App-Version).

## Testen

- Unit-Tests: `src/sync/*.test.ts` mit nachgebautem Server und `fake-indexeddb`.
- Echter Mehrgeräte-Test: drei Testkonten `claude-*@oinano.invalid`, Playwright mit drei Browsern gegen Supabase
  (zuletzt 20.12.2026 mit vier Konten und fünf Browsern: Grundablauf, Sonderfälle, Mitspielen per QR, Freund per Code,
  Serie, Übernahme-Kette, Kennzahlen, zweites Gerät desselben Kontos; dazu Cambio mit eigener Vorlage über 12 Runden
  mit Übernahmen, Ändern und Leeren älterer Werte und Neuladen: neue Version 17 von 17, alte Version 1.0 bleibt nach
  Runde 1 stehen wie bei Jakob und Simon). Die alte Version lässt sich als Gegenprobe aus `origin/main` in einem
  Worktree bauen und auf einem zweiten Port starten. Testkonten und ihre Daten danach löschen.
