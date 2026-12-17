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
| Niedrigster Schnitt | Spiele, in denen null gewinnt, ab 7 Runden |
| Höchste Siegquote | Spiele, in denen null gewinnt, ab 7 Runden |

## 3. Serie
Quelle: `seriesAwards()` in `src/game/stats.ts` und `src/ui/Series.tsx`.

| Auszeichnung | Bedingung |
|---|---|
| Meiste Siege | ab 1 Sieg |
| Siege in Folge | ab 2 Siegen hintereinander, Partien ohne die Person unterbrechen die Serie |
| Allrounder | Siege in den meisten verschiedenen Spielen, ab 2 |
| Pechvogel | meiste Partien ohne Sieg, ab 2 |
| Rote Laterne | beendete Serie, ab 3 Spielern, allein auf dem letzten Platz der Tabelle |

## 4. Turnier
Quelle: `bracketAwards()` in `src/game/bracket.ts`.

| Auszeichnung | Bedingung |
|---|---|
| Meiste Siege | meiste gewonnene Tische |
| Außenseiter | Siege gegen besser Gesetzte |
| Glückspilz | meiste Freilose, nicht wenn alle gleich viele haben |

## 5. Profil-Titel (über alle Partien)
Quelle: `playerTitles()` in `src/game/stats.ts`. Je Spiel ab 3 Partien, nur wenn jemand allein vorne liegt.

| Titel | Bedingung |
|---|---|
| Ass, Profi, Schrecken am Tisch, ab 10 Siegen auch Legende | meiste Siege, ab 2 |
| Pechvogel, Trostpreis, Lehrgeld | meiste letzte Plätze, ab 3 |
| Kniffel-Jäger | meiste Kniffel, ab 2 |
| Dauerpräsident | meiste Präsidentschaften, ab 4 |
| Dauerschwimmer | am häufigsten geschwommen, ab 3 |
| Schock-Magnet | am häufigsten Schock aus kassiert, ab 2 |
| Hellseher | Wizard, ab 20 Runden und 40 % Ansagen getroffen |
| Stammgast | meiste Partien, ab 10 Partien und 3 Leuten |

## 6. Titelseite (Geschichten)
Quelle: `src/game/frontpage.ts`. Keine Auszeichnungen im engeren Sinn, sondern Schlagzeilen:
Abendstar, Dauersieger, Rote Laterne des Abends, Hattrick, erster Sieg, Debüt, Premiere, Durchmarsch, Pechsträhne,
Durststrecke, knapp, deutlich, Marathon, Abwechslung, Unentschieden, Doppelsieg, Stammplatz.
Duelle (Rivalen) nur aus Partien mit genau zwei Leuten.

Aus der Gesamttabelle einer Serie (`src/game/seriesNews.ts`, auch auf der Siegerseite): Seriensieg, neue Spitze, Auftakt,
Spitze verteidigt, geteilte Spitze, Kopf an Kopf, Vorsprung, Kletterer, Absturz, Stammplatz, erster Seriensieg, noch ohne Sieg.

## Auffälligkeiten
- **„Meiste Siege“ dreifach:** Serie, Turnier und Siegerseite nutzen das gleiche Etikett mit verschiedener Bedeutung.
- **Profil-Titel ohne Gegenstück:** Kniffel-Jäger, Dauerpräsident und Hellseher gibt es nur im Profil,
  obwohl Serie und Siegerseite dieselben Werte kennen.
- **Schwellen uneinheitlich:** Pechvogel zählt in der Serie Partien ohne Sieg, im Profil letzte Plätze.

Planung für Stufen und Spiel-Auszeichnungen: `docs/KONZEPT-STUFEN.md`.
