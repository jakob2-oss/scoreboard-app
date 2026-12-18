# Klassen und Spiel-Auszeichnungen

Stand: 17.12.2026, umgesetzt. Logik in `src/game/awards.ts` (Tests in `awards.test.ts`), Kennzahlen je Ergebnis in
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

**Einheitliche Regel:** Jede Stufe verlangt einen Sieg (Schocken und Chic: nicht verloren). Wo Runden zählen, erst ab
8 Runden (Wizard ab 10). Bronze ist eine starke Partie, Silber eine Ausnahmepartie, Gold eine Partie fürs Leben.

| Spiel | Bronze, Silber, Gold |
|---|---|
| Wizard | Wahrsager 75 %, Hellseher 85 %, Orakel 95 % getroffene Ansagen |
| Kniffel | Glückswürfel 270, Würfelkönig 300, Kniffel-Gott 340 Punkte; mit Zusatz-Kniffel 300, 340, 400 |
| Rommé | Ausleger, Kartenhai, Kartenkönig: 50, 65, 80 % gewonnene Runden |
| Skyjo | Tiefstapler, Tiefflieger, Absoluter Nullpunkt: wie Rommé |
| Uno | Schnellableger, Farbwechsler, Kartenkaiser: wie Rommé |
| Phase 10 | Phasenläufer (höchstens 2 Fehlversuche), Phasenjäger (höchstens 1), Durchmarsch (keiner) |
| Binokel | Standhaft (nie abgegangen), Reizkönig (+40 % der Runden als Spielmacher), Binokel-Baron (+60 %); nur mit erfassten Rollen |
| Arschloch | Hofstaat (nie Arschloch), Staatschef (+50 % Präsident), Alleinherrscher (+70 %) |
| Qwixx | Kreuzritter 110, Reihenschließer 130, Kreuzkönig 150 Punkte |
| Schocken | Glücksbecher (höchstens 2 Deckel), Deckelscheu (höchstens 1), Weiße Weste (keiner); ab 3 Leuten und 6 Deckeln |
| Chic | Stilsicher, Feiner Pinkel, Ganz schön chic: wie Schocken |
| Scrabble | Wortfinder, Wortakrobat, Wandelndes Lexikon: 3, 5, 8 Siege in Folge |
| Siedler | Landnehmer, Baumeister, Inselherrscher: wie Scrabble |
| Monopoly | Hausbesitzer, Hotelier, Monopolist: wie Scrabble |
| Skat | Stichsicher, Skatbruder, Grand Hand: wie Scrabble |
| Schwimmen | Wasserratte, Rettungsschwimmer, Unsinkbar: wie Scrabble |
| eigene Spiele | Hattrick, Siegeszug, Unbesiegbar: wie Scrabble |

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
Auszeichnungen stehen nur oben rechts im Profil: die drei besten (Gold vor Besonderem und Titeln, dann Silber, dann Bronze). Antippen öffnet alle Auszeichnungen je Spiel samt Pech und besonderen Titeln. Die Klasse steht nur unter dem Namen.

Gold, Silber und Bronze sind eigene Abzeichen je Spiel in ihrem Metallton (`src/ui/emblems.ts`): eigene weiche Form je Spiel mit dem Zeichen des Spiels, etwa Würfel bei Kniffel, Mond und Stern bei Wizard, Kreuz bei Qwixx, Krone bei Arschloch, Becher bei Schocken, Welle bei Schwimmen. Eigene Spiele bekommen einen Stern.
