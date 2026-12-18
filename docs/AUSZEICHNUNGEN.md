# Auszeichnungen – Übersicht

Stand: Dezember 2026. Alle Stellen, an denen die App jemanden hervorhebt.

## 1. Siegerseite (nach jeder Partie)
Quelle: `highlights()` in `src/game/highlights.ts`. Gilt nur für diese eine Partie.

| Spiel | Hervorhebungen |
|---|---|
| Alle mit Punkten | Höchste/Niedrigste Punktzahl, Dickste Packung, Beste Runde, Größter Rundengewinn, Vorsprung, Runden, Bestwert je Feld |
| Kniffel | Kniffel ×, Bonus oben |
| Wizard | Ansagen getroffen |
| Phase 10 | Phasen geschafft |
| Arschloch | Am häufigsten Präsident, Längste Amtszeit, Tiefster Fall, Vom Arschloch zum Präsidenten, Am häufigsten Arschloch |
| Schwimmen | Übrig mit, Zuerst raus, Geschwommen |
| Schocken | Meiste Deckel auf einmal, Schock aus kassiert, Hälften verloren, Runden |

## 2. Rekorde je Spiel (über alle Partien eines Spiels)
Quelle: `gameRecords()` in `src/game/stats.ts`. Auf der Siegerseite erscheint „Neuer Rekord“.

| Rekord | Bedingung |
|---|---|
| Höchste/Niedrigste Punktzahl | Spiele mit Punkten |
| Größter Vorsprung | Spiele mit Punkten |
| Längste Partie | alle |
| Schnellster Sieg | Spiele ohne Punkte |
| Am schnellsten auf Ziel | Spiele mit Ziel, in denen viele Punkte gewinnen (Uno, Binokel) |
| Niedrigster Schnitt | Spiele, in denen null gewinnt, ab 7 Runden |
| Höchste Siegquote | Spiele, in denen null gewinnt, ab 7 Runden |

## 3. Serie
Quelle: `seriesAwards()` in `src/game/stats.ts` und `src/ui/Series.tsx`.

| Auszeichnung | Bedingung |
|---|---|
| Meiste Siege | ab 1 Sieg |
| Siege in Folge | ab 2 Siegen hintereinander, Partien ohne die Person unterbrechen die Serie |
| Allrounder | Siege in den meisten verschiedenen Spielen, ab 2 |
| Pechvogel | wenigste Siege, bei Gleichstand meiste Partien; nur wer die Mindestzahl an Partien der Serie hat (sonst 2) |
| Rote Laterne | beendete Serie, ab 3 Spielern, allein auf dem letzten Platz der Tabelle |

## 4. Turnier
Quelle: `bracketAwards()` in `src/game/bracket.ts`.

| Auszeichnung | Bedingung |
|---|---|
| Meiste Siege | meiste gewonnene Tische |
| Außenseiter | Siege gegen besser Gesetzte |
| Glückspilz | meiste Freilose, nicht wenn alle gleich viele haben |

## 5. Profil
Klassen und Stufen je Spiel: siehe `docs/STUFEN.md`.

Titel (`playerTitles()` in `src/game/stats.ts`), je Spiel ab 3 Partien, nur wenn jemand allein vorne liegt:

| Titel | Bedingung |
|---|---|
| Kniffel-Jäger | meiste Kniffel, ab 2 |
| Dauerpräsident | meiste Präsidentschaften, ab 4 |
| Dauerschwimmer | am häufigsten geschwommen, ab 3 |
| Schock-Magnet | am häufigsten Schock aus kassiert, ab 2 |

## 6. Titelseite (Geschichten)
Quelle: `src/game/frontpage.ts`. Keine Auszeichnungen im engeren Sinn, sondern Schlagzeilen:
Abendstar, Dauersieger, Rote Laterne des Abends, Hattrick, erster Sieg, Debüt, Premiere, Durchmarsch, Pechsträhne,
Durststrecke, knapp, deutlich, Marathon, Abwechslung, Unentschieden, Doppelsieg, Stammplatz.
Duelle (Rivalen) nur aus Partien mit genau zwei Leuten.

Aus der Gesamttabelle einer Serie (`src/game/seriesNews.ts`, auch auf der Siegerseite): Seriensieg, neue Spitze, Auftakt,
Spitze verteidigt, geteilte Spitze, Kopf an Kopf, Vorsprung, Kletterer, Absturz, Stammplatz, erster Seriensieg, noch ohne Sieg.

## Auffälligkeiten
- **„Meiste Siege“ dreifach:** Serie, Turnier und Siegerseite nutzen das gleiche Etikett mit verschiedener Bedeutung.
- **Schwellen uneinheitlich:** Pechvogel zählt in der Serie Partien ohne Sieg, im Profil letzte Plätze.

Klassen und Stufen je Spiel: `docs/STUFEN.md`.
