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
- `results` sind abgeleitet (Platz, Punkte, Extras je Spieler und Partie). `EXTRA_VERSION` in `src/game/extras.ts`
  hochzählen, wenn sich die Berechnung ändert: dann rechnet `refreshExtras` alle Partien neu.

## Server (Supabase, Projekt „Oinano“, Irland)

Migrationen in `supabase/migrations/`, Regelprüfung in `supabase/tests/regeln.sql`.

| Tabelle | Inhalt |
|---|---|
| profiles | Name, Farbe, Bild, Kennzahlen teilen |
| profile_stats | Kennzahlen je Zeitraum, Auszeichnungen, Klasse |
| friends | Freundschaft als Paar (user_a < user_b) |
| invites | Einladung: Freund oder Platz (QR) |
| games | gemeinsame Partie: Besitzer, Eintragende, Status |
| seats | Plätze, mit oder ohne Konto |
| entries | ein Feld je Platz, Runde und Kategorie |
| series, series_members | gemeinsame Serien und Turniere |
| user_backup | Kontosicherung, ein Datensatz je Zeile |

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
| `backup.ts` | Kontosicherung |
| `stats.ts`, `useStatsUpload.ts` | Kennzahlen fürs Freundesprofil |
| `JoinUi.tsx` | Mitspielen per QR |

**Senden (`engine.ts`):** Die Warteschlange wird in Tabellen-Reihenfolge abgearbeitet (games vor seats vor entries).
Schlägt ein Stapel fehl, wird jede Zeile einzeln versucht. Besetzt ein anderer Eintrag dasselbe Feld
(Fehler 23505), wird der alte gelöscht und neu gesendet. Abgelehnte Zeilen fallen nach 5 Versuchen weg.
Ohne Netz bleibt alles liegen und geht beim nächsten Mal raus.

**IDs:** Lokale IDs werden über `toUuid` zu Server-IDs. Platz-ID = `seatIdOf(Partie, Spieler)`, so erkennt
jedes Gerät seinen eigenen Platz wieder.

## Live-Partie

Gemeinsam ist eine Partie, sobald ein Freund mit Konto mitspielt oder sie in einer gemeinsamen Serie liegt (`isShared`).

**Senden:** Nur die Eintragende sendet, 700 ms nach jeder Änderung (`useLive.tsx`). Beim Schließen sendet sie den
letzten Stand sofort; ob sie Eintragende ist, wird dann neu geprüft (nach einer Übernahme meldet so die Neue „beendet“).

**Holen:** alle 15 s und sofort bei Realtime-Meldungen (`pullShared`, dann `applyRemoteGame`).
Dabei auch die Freundesliste: Neue Freunde (etwa wer meinen Code eingegeben hat) stehen ohne Neustart als Spieler bereit.

**Wer trägt ein:** `games.scorer_id`. Gemerkt in `scorers` (bleibt über Neuladen). Andere sehen die Leiste
„Lena trägt ein“, Eingaben sind gesperrt, „Weiter eintragen“ ruft `take_over`, danach `claim`.
Übernahmen werden gezählt: Ein Abholen, das vor der eigenen Übernahme begann, ändert nicht, wer einträgt,
und überschreibt nichts (sonst sprang die Leiste zurück und frische Eingaben fielen weg).

**Übernehmen vom Server (`applyRemoteGame`):**
- Runden werden nach Nummer der vorhandenen lokalen Runde zugeordnet, nicht nach ID.
- Ein Feld (Runde, Spieler, Kategorie) gibt es nur einmal. Kommt es unter anderer ID, wird ersetzt.
- Trägt jemand anderes ein, gilt der Serverstand ganz: abweichende eigene Werte werden überschrieben,
  eigene Einträge, die der Server nicht kennt (etwa offline nachgetragen), fallen weg.
- Trage ich selbst ein, gewinnt nur Neueres.

**Verwerfen:** Der Besitzer löscht die Partie auf dem Server (`deleteRemoteGame`). Die anderen merken beim Holen,
dass eine laufende Partie fehlt (`dropGone`), und verwerfen sie ebenfalls („Partie verworfen“).
Verwirft jemand anderes, bleibt sie auf dem Server (nur der Besitzer darf löschen).

## Spieler zuordnen

Jedes Gerät hat eigene Spieler. Ein Platz vom Server wird so einem lokalen Spieler zugeordnet (`playerFor` in `live.ts`):

1. eigener Platz (gleiche Platz-ID): derselbe Spieler. Hat ihn jemand per QR übernommen, wird er mit dessen Konto verknüpft
2. Platz mit meinem Konto: der Spieler „ich“
3. Platz mit fremdem Konto: der mit diesem Konto verknüpfte Spieler
4. Platz ohne Konto: lokaler Spieler gleichen Namens (Groß- und Kleinschreibung egal)
5. sonst neu angelegt

Beim Senden trägt der eigene Platz immer das eigene Konto. Die Spieler einer Partie haben das Merkmal „ich“ nicht,
darum schlägt `queueGameState` es in der Datenbank nach.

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
