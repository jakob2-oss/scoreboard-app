# Klassen und Spiel-Auszeichnungen

Stand: 18.12.2026, umgesetzt. Logik in `src/game/awards.ts` (Tests in `awards.test.ts`), Kennzahlen je Ergebnis in
`src/game/extras.ts`, Ansicht im Profil in `src/ui/Medals.tsx`. Auszeichnungen hängen an Leistung, nicht an der Zahl der Siege.

## 1. Klassen
Jede Partie mit Mitspielern gibt 1 Punkt, dazu 1 Punkt je Mitspieler, vor dem man landet (Gleichstand zählt nicht).

| Klasse | Name | ab Punkten |
|---|---|---|
| 1 | Rookie | 0 |
| 2 | Spieler | 10 |
| 3 | Spielfreund | 30 |
| 4 | Kenner | 60 |
| 5 | Fuchs | 100 |
| 6 | Stratege | 175 |
| 7 | Meister | 300 |
| 8 | Großmeister | 500 |
| 9 | Legende | 800 |
| 10 | Spielkönig | 1200 |

Im Profil unter dem Namen: Nummer im Punkte-Ring (zeigt den Weg zur nächsten Klasse), Name und Punkte.

## 2. Stufen je Spiel (Bronze, Silber, Gold)
Je Partie bewertet, die erste Partie, die eine Stufe erreicht, bleibt gespeichert. Im Profil drei Münzen übereinander,
nicht erreichte blass. Antippen zeigt alle Stufen mit Bedingung und Datum; das Datum öffnet die Partie.

**Maßstab (18.12.2026, nachgerechnet):** Jede Stufe verlangt einen Sieg (Schocken und Chic: nicht verloren). Wo Runden zählen,
erst ab 8 Runden (Wizard ab 10). Die Schwellen sind so gesetzt, dass ein durchschnittlicher Spieler in einer gleich starken Runde
**Bronze etwa in jeder 10. Partie** schafft, **Silber etwa in jeder 40.** und **Gold erst in jeder 150. oder seltener**.
Silber ist also rund viermal seltener als Bronze, Gold noch einmal vier- bis fünfmal seltener als Silber.
Eine Partie, die Bronze bringt, bringt nur in etwa jedem 15. bis 20. Fall gleich Gold mit.

Wo die Zahl der Leute die Chancen stark verschiebt (Anteil gewonnener Runden, Deckel, Siege in Folge), hängt die Schwelle davon ab:
zu zweit gewinnt man die Hälfte der Runden ohnehin, zu fünft ist schon ein Drittel stark.

| Spiel | Bronze, Silber, Gold |
|---|---|
| Wizard | Wahrsager 80 %, Hellseher 90 %, Orakel 95 % getroffene Ansagen |
| Kniffel | 270, 300, 340 Punkte (ohne Zusatzfelder; 300 als Silber festgelegt, 18.12.); mit Zusatz-Kniffel 280, 360, 440 |
| Rommé, Skyjo, Uno | gewonnene Runden zu zweit 70/80/90 %, zu dritt 55/65/75 %, zu viert 45/55/65 %, ab fünf 40/50/60 % |
| Phase 10 | höchstens 3, höchstens 1, kein Fehlversuch |
| Binokel | nie abgegangen und als Spielmacher gewonnen: zu dritt 35/50/60 %, ab vier 30/40/55 % der Runden |
| Arschloch | nie Arschloch; dazu 60 %, 80 % der Runden Präsident |
| Qwixx | 110, 135, 160 Punkte (geschätzt, ohne Simulation) |
| Schocken, Chic | höchstens so viele Deckel kassiert: zu dritt 6/2/0, zu viert 4/1/0, ab fünf 3/1/0 |
| Spiele ohne Kennzahl | Siege in Folge: zu zweit 4/6/8, zu dritt 3/4/6, ab vier 2/3/4 |

Siege in Folge sind gewichtet: ein Sieg zählt log2 der Leute (zu zweit 1, zu dritt 1,58, zu viert 2). Bronze ab 4, Silber ab 6,
Gold ab 8. Damit ist jede Stufe gleich unwahrscheinlich, egal wie viele mitspielen, auch wenn die Runde wechselt.

**Gerechnet** mit Simulationen (je 60 000 bis 200 000 Partien, gleich starke Spieler):

| Spiel | Bronze, Silber, Gold: jede wievielte Partie |
|---|---|
| Wizard (3 bis 6 Leute) | 8 bis 10, 14 bis 60, 70 bis 480 |
| Kniffel | 14, 55, über 500 (gute Spieler eher 1:100) |
| Kniffel mit Zusatz | 10, 33, 150 |
| Rommé, Skyjo, Uno (8 bis 12 Runden) | 7 bis 18, 30 bis 70, 100 bis 350 |
| Phase 10 | 7, 32, 155 |
| Binokel | 6 bis 12, 15 bis 34, 58 bis 650 |
| Arschloch | 6 bis 9, 12 bis 45, 60 bis 240 |
| Schocken | 10 bis 18, 30 bis 70, 50 bis 300 (zu fünft ist Gold leichter) |
| Siege in Folge | zu zweit 30, 126, 510; zu dritt 39, 120, 1100; zu viert 20, 84, 340 |

Die Rechnung liegt nicht im Repo; sie modelliert gleich starke Spieler. Wer besser spielt, kommt entsprechend öfter an die Stufen.

Rundensieg: Rommé mit 0 Punkten, Skyjo mit den wenigsten, Uno mit den meisten Punkten der Runde. Gleichstand aller zählt nicht.

**Besonders:** Chic „Eiskalt“: im letzten Duell (nur noch zwei im Spiel) rausgeschickt, der andere verliert.

**Pech (zwei Stufen, alle Spiele):** Pechsträhne 3-mal, Unglücksrabe 5-mal in Folge Letzter in diesem Spiel. Bild: Pechsträhne als runde dunkelgraue Wolke mit hellem Spielzeichen, Unglücksrabe als Rabe im Flug von unten (bei allen Spielen gleich).

**Zurückgestellt:** Schafkopf und Doppelkopf.

## 3. Spiele mit Ziel
Ziel einstellbar bei Rommé (500), Skyjo (100), Uno (500), Binokel (1000, 1500) und eigenen Spielen.
Bei Spielen, in denen viele Punkte gewinnen (Uno, Binokel), gibt es den Rekord „Am schnellsten auf 500“ (wenigste Runden, je Zielwert).
Bei Rommé und Skyjo ist das Ziel die Verlustgrenze; dort kein Rekord.

## 4. Was weggefallen ist
Profil-Titel nach Zahl der Siege (Ass, Profi, Schrecken am Tisch, Legende), die Letzter-Titel (jetzt Pech-Stufen)
und Hellseher (jetzt Wizard Silber). Geblieben: Kniffel-Jäger, Dauerpräsident, Dauerschwimmer, Schock-Magnet. Stammgast ist gestrichen.

## 5. Technik
Beim Beenden speichert `resultExtras` die Kennzahlen mit `v: 2` im Ergebnis. Ältere Ergebnisse ohne diese Version rechnet
`refreshExtras` beim Start einmal aus den gespeicherten Runden nach.

## Anzeige im Profil
Auszeichnungen stehen nur oben rechts im Profil: die drei besten (Gold vor Besonderem und Titeln, dann Silber, dann Bronze, zuletzt Pech). Antippen öffnet das Blatt: oben alle erreichten je Spiel samt Pech und besonderen Titeln, darunter „Noch offen“ zum Aufklappen. Die Klasse steht nur unter dem Namen.

Gold, Silber und Bronze sind eigene Abzeichen je Spiel in ihrem Metallton (`src/ui/emblems.ts`): eigene weiche Form je Spiel mit dem Zeichen des Spiels, etwa Würfel bei Kniffel, Mond und Stern bei Wizard, Kreuz bei Qwixx, Krone bei Arschloch, Becher bei Schocken, Welle bei Schwimmen. Eigene Spiele bekommen einen Stern.
