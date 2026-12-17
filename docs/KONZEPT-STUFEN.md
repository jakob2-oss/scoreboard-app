# Konzept: Klassen und Spiel-Auszeichnungen

Stand: Dezember 2026. Vorschlag, noch nicht umgesetzt. Ersetzt langfristig die Profil-Titel,
die nur Siege zählen (Ass, Profi, Legende): Auszeichnungen hängen an Leistung, nicht an der Zahl der Siege.

## 1. Klassen (Erfahrung)

**Punkte:** Jede beendete Partie gibt 1 Punkt, dazu 1 Punkt für jeden Mitspieler, vor dem man landet.
Bei Gleichstand bekommt keiner von beiden den Extrapunkt. Sieg zu viert ergibt 4 Punkte, Letzter 1 Punkt.

Grobe Rechnung: zwei Abende im Monat mit je 5 Partien zu viert ergeben etwa 25 Punkte im Monat, rund 300 im Jahr.

| Klasse | Name | ab Punkten |
|---|---|---|
| 1 | Neuling | 0 |
| 2 | Mitspieler | 10 |
| 3 | Spielfreund | 30 |
| 4 | Kenner | 60 |
| 5 | Fuchs | 100 |
| 6 | Stratege | 175 |
| 7 | Meister | 300 |
| 8 | Großmeister | 500 |
| 9 | Legende | 800 |
| 10 | Spielkönig | 1200 |

**Im Profil:** Unter dem Namen ein Abzeichen mit Klassennummer und Name, darunter ein Punkte-Ring
(Punkte als Motiv) bis zur nächsten Klasse. Der Aufstieg erscheint auf der Siegerseite als eigene Zeile
und auf der Titelseite als Geschichte.

## 2. Spiel-Auszeichnungen (Bronze, Silber, Gold)

Gilt je Partie. Wer eine Stufe einmal erreicht hat, behält sie. Im Profil liegen die drei Münzen eines Spiels
übereinander (Gold oben), nicht erreichte Stufen blass. Antippen öffnet ein Blatt mit der Partie, die die Stufe
gebracht hat: Datum, Mitspieler, Wert, mit Sprung zur Partie.

### Wizard: getroffene Ansagen
Anteil getroffener Ansagen in einer Partie, ab 10 Runden.

| Stufe | Schwelle | Name |
|---|---|---|
| Bronze | 70 % | Wahrsager |
| Silber | 80 % | Hellseher |
| Gold | 90 % | Orakel |

### Kniffel: Punkte
Gesamtpunkte einer Partie, Bonus oben (35 ab 63) eingerechnet. Ein Kniffel bringt 50, der Bonus oben 35;
mit perfektem Spiel liegt der Schnitt bei etwa 245, am echten Tisch eher bei 200 bis 220.
Mit Zusatz-Kniffel (je 100 Punkte, englische Regel) liegen die Schwellen höher.

| Stufe | ohne Zusatz-Kniffel | mit Zusatz-Kniffel |
|---|---|---|
| Bronze | 250 | 270 |
| Silber | 280 | 310 |
| Gold | 320 | 360 |

Vorschlag Namen: Glückswürfel, Würfelkönig, Kniffel-Gott.

### Rommé, Skyjo, Uno: gewonnene Runden
Partie gewonnen, mindestens 6 Runden, Anteil gewonnener Runden. Eine Runde gewinnt, wer sie am besten abschließt:
bei Rommé mit 0 Punkten (ausgelegt), bei Skyjo mit den wenigsten Punkten, bei Uno, wer die Punkte der anderen bekommt.
Das funktioniert damit für alle Kartenspiele mit Runden, bei denen pro Runde einer vorne liegt.

| Stufe | Rundensiege | Name |
|---|---|---|
| Bronze | 50 % | Abräumer |
| Silber | 60 % | Kartenhai |
| Gold | 80 % | Unantastbar |

### Phase 10: Phasen auf Anhieb
Ein perfekter Lauf (zehn Phasen in zehn Runden) ist sehr selten, schon weil spätere Phasen wie sieben gleiche Farben
oft mehrere Versuche brauchen. Deshalb ist er Gold, die anderen Stufen erlauben Fehlversuche. Immer mit Sieg.

| Stufe | Bedingung | Name |
|---|---|---|
| Bronze | Sieg mit höchstens 3 Fehlversuchen (bis 13 Runden) | Phasenläufer |
| Silber | Sieg mit höchstens 1 Fehlversuch (bis 11 Runden) | Phasenjäger |
| Gold | alle 10 Phasen auf Anhieb | Durchmarsch |

### Binokel: Spiel machen
Braucht die erfasste Rolle (wer das Spiel macht, abgegangen, verfehlt); das gibt es schon als freiwillige Eingabe.
Ohne erfasste Rollen keine Auszeichnung. Eine Runde gilt als gewonnen, wenn man das Spiel gemacht und das Gebot erfüllt hat.
Mindestens 6 Runden.

| Stufe | Bedingung | Name |
|---|---|---|
| Bronze | Sieg, nie abgegangen | Standhaft |
| Silber | Bronze und 35 % der Runden gewonnen | Reizkönig |
| Gold | Bronze und 50 % der Runden gewonnen | Binokel-Baron |

Fair wäre bei drei Leuten ein Drittel der Runden, die Schwellen liegen deshalb darüber.

### Zurückgestellt
Schafkopf und Doppelkopf. Spiele ohne Runden (Siedler, Monopoly, Anderes Spiel) bekommen keine Stufen.

## 3. Was wegfällt
- Profil-Titel nach Zahl der Siege (Ass, Profi, Schrecken am Tisch, Legende): ersetzt durch Klassen.
- Hellseher als Profil-Titel: wird Silber bei Wizard.
- Serien-Auszeichnungen bleiben, sie gelten nur für die Serie.

## 4. Technik
- Reine Logik in `src/game/awards.ts` mit Tests: `playerClass(history, id)` und `gameMedals(history, id)`,
  berechnet aus den vorhandenen Runden, nichts Neues in der Datenbank.
- Kniffel braucht nur die Endsumme. Wizard, Rommé, Phase 10 und Binokel brauchen die Runden der Partie;
  `loadHistory` liefert sie heute nur teilweise (`extra`), dafür kommt ein schlanker Rundenauszug pro Partie dazu.
