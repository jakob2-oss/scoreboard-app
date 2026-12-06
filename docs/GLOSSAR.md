# Englische Fassung: Plan und Glossar

Stand 06.12.2026. Grundlage: englische Anleitungen und Regelseiten je Spiel (Quellen unten).
Regel: Begriffe aus der Originalanleitung bzw. aus der üblichen englischen Regelquelle (pagat.com), nicht frei übersetzt.
Deutsche Spiele ohne englische Ausgabe behalten ihre deutschen Fachbegriffe, kurz erklärt.

## Vorgehen
1. Glossar je Spiel (dieses Dokument), offene Entscheidungen mit Jakob klären
2. Technik: eigene kleine Übersetzungsfunktion ohne Fremdpaket, Sprache folgt dem iPhone, umstellbar im Menü
3. Allgemeine Oberfläche (Reiter, Knöpfe, Meldungen, Spieler, Verlauf, Serien)
4. Spiel für Spiel: Name, Regelkarte, Rechenbeispiel, Schnelltasten, Eingabefelder, Meldungen
5. Freie Texte: Otter-Sprüche, Titelseite (Zeitung), Titel und Auszeichnungen, sinngemäß statt wörtlich
6. Hilfe- und Datenschutzseite, Store-Eintrag auf Englisch
Jeder Schritt mit Tests, Klicktest auf Deutsch und Englisch und Screenshots.

Stand 06.12.: Schritte 1 bis 6 erledigt (Version 0.12.0).

Umfang: grob 1.500 Textstellen, die meisten in Titelseite, Spielregeln, Partie-Ansicht und Editor.

## Glossar je Spiel

### Wizard (Amigo, englisch bei U.S. Games)
| Deutsch | Englisch |
|---|---|
| Ansage | bid |
| Stich | trick |
| Getroffen | made the bid |
| Daneben | missed the bid |
| Regel | 20 points plus 10 per trick, minus 10 per trick off |
| Trumpf, Zauberer, Narr | trump, Wizard, Jester |

### Rommé → German Rummy (Rommé)
| Deutsch | Englisch |
|---|---|
| Raus | out / went out |
| Handkarten, Strafpunkte | cards in hand, penalty points |
| Bilder, Ass, Joker | face cards, ace, joker |
| Hand-Rommé | rummy (all cards at once, doubles the score) |
Englische Quellen nennen Bilder 10; Ass 11 und Joker 20 stehen nur in deutschen Regeln, Werte bleiben wie bisher.

### Uno (Mattel)
Number cards face value, Draw Two, Reverse, Skip 20, Wild and Wild Draw Four 50, first to 500 points.
Mattel hat 2022 das Ziel auf „first to go out“ geändert, 500 bleibt als Option.

### Phase 10 (Mattel)
| Deutsch | Englisch |
|---|---|
| Phase auslegen | lay down a phase / complete a phase |
| Raus | go out |
| Karten 1 bis 9 / 10 bis 12 | 5 points / 10 points |
| Aussetzen, Joker | Skip 15, Wild 25 |

Die zehn Phasen laut Original-Karte („The Phases are:“, von Jakob geschickt), deckungsgleich mit unserer Liste in `src/ui/Game.tsx`:
| Deutsch (App) | Englisch (Karte) |
|---|---|
| 2 Drillinge | 2 sets of 3 |
| 1 Drilling und 1 Viererfolge | 1 set of 3 + 1 run of 4 |
| 1 Vierling und 1 Viererfolge | 1 set of 4 + 1 run of 4 |
| 1 Siebenerfolge | 1 run of 7 |
| 1 Achterfolge | 1 run of 8 |
| 1 Neunerfolge | 1 run of 9 |
| 2 Vierlinge | 2 sets of 4 |
| 7 Karten einer Farbe | 7 cards of one color |
| 1 Fünfling und 1 Zwilling | 1 set of 5 + 1 set of 2 |
| 1 Fünfling und 1 Drilling | 1 set of 5 + 1 set of 3 |
Drilling, Vierling usw.: set; Folge: run.

### Kniffel → Yahtzee (Spielblock Milton Bradley, von Jakob geschickt)
Begriffe genau wie auf dem Original-Block:
| Deutsch | Englisch (Block) |
|---|---|
| Oben / Unten | Upper Section / Lower Section |
| Einser bis Sechser | Aces, Twos, Threes, Fours, Fives, Sixes („Count and Add Only Aces“) |
| Summe oben | Total Score |
| Bonus | Bonus, Score 35 (if total score is 63 or over) |
| Gesamt oben | Total of Upper Section |
| Dreierpasch, Viererpasch | 3 of a kind, 4 of a kind („Add Total Of All Dice“) |
| Full House | Full House, Score 25 |
| Kleine Straße | Sm. Straight, Sequence of 4, Score 30 |
| Große Straße | Lg. Straight, Sequence of 5, Score 40 |
| Kniffel | YAHTZEE, 5 of a kind, Score 50 |
| Chance | Chance, Score Total Of All 5 Dice |
| (fehlt bei Kniffel) | Yahtzee Bonus, Score 100 per extra Yahtzee |
| Gesamt unten, Endsumme | Total of Lower Section, Grand Total |
Unterschied: Yahtzee hat den **Yahtzee Bonus** (100 je weiterem Yahtzee), Kniffel nicht.

### Qwixx (NSV, englische Regel)
| Deutsch | Englisch |
|---|---|
| Kreuz | cross (crossed-out number) |
| Schloss, Reihe schließen | lock, lock a row |
| Fehlwurf | penalty, −5 each |
| Rot, Gelb, Grün, Blau | red, yellow, green, blue |
| Ende | fourth penalty or two rows locked |

### Scrabble (Hasbro/Mattel, NASPA)
Word score, premium squares (Double/Triple Letter, Double/Triple Word), Bingo +50 for all seven tiles,
unplayed tiles are subtracted at the end.

### Siedler → Catan
Seit 2015 heißt das Spiel international „Catan“. Siegpunkte: victory points, 10 to win.

### Monopoly, Anderes Spiel
Platz: place / rank. Anderes Spiel: Other game.

### Skyjo (versteckt, nur alte Partien)
Card values −2 to 12, the player who ends the round and does not have the strictly lowest score doubles it, game ends at 100.

### Schafkopf (pagat: Bavarian Schafkopf)
| Deutsch | Englisch |
|---|---|
| Sauspiel | Sauspiel (partner game, the called ace) |
| Wenz, Solo | Wenz, Solo |
| Schneider, Schwarz | Schneider, Schwarz |
| Laufende | Laufende (runners) |
| Tarif | tariff |

### Doppelkopf (pagat)
Re, Kontra, announcements (No 90, No 60, No 30, Schwarz), Solo, soloist, game value. Summe 0 je Runde: zero-sum.

### Skat (International Skat Rules, pagat)
| Deutsch | Englisch |
|---|---|
| Alleinspieler | declarer |
| Reizen | bidding |
| Grundwert | base value: Diamonds 9, Hearts 10, Spades 11, Clubs 12, Grand 24 |
| Spitzen (mit/ohne) | matadors (with/without) |
| Spiel, Schneider, Schwarz | game, schneider, schwarz |
| Hand, ouvert | hand, ouvert |
| Null | Null 23, Null Hand 35, Null Ouvert 46, Null Ouvert Hand 59 |
| Verloren | lost: double the game value is deducted |
| Eingepasst | passed in (everyone passes) |
| Verloren (Spiel) | going set (loses 2× game value) |
| Spiele (36 Spiele) | deals (agreed number of deals) |
| Stufen: Spiel, Hand, Schneider, angesagt, Schwarz, angesagt, Offen | Multipliers: Win, Hand (no Skat), Schneider, Announced, Schwarz, Announced, Open |
| Spitzen | Matadors (1 to 11) |
| Augen | card points (61 or more to win) |

Abgleich mit der „Quick Guide: Skat“ (Gather Together Games, von Jakob geschickt): Begriffe passen.
Abweichung: dort Null ouvert Hand **70**, nach der Internationalen Skatordnung (ISkO) und pagat **59**.
Die App bleibt bei 59 (offizielle Skatordnung).

### Binokel (pagat, Wikipedia)
| Deutsch | Englisch |
|---|---|
| Reizen, Gebot | bidding, bid |
| Meldung | meld |
| Stiche | tricks (card points) |
| Abgehen | concede (give up before play, bid counts once negative) |
| Gebot verfehlt | bid missed (melds lost, bid counts double negative) |
„Abgehen“ steht in keiner englischen Quelle, Wortwahl nach Pinochle-Sprachgebrauch.

### Arschloch → President
| Deutsch | Englisch |
|---|---|
| Präsident, Vize | President, Vice President |
| Bürger | Neutral |
| Vize-Arschloch, Arschloch | Vice Scum, Scum |
| Kartentausch | card exchange |

### Schwimmen (pagat: Schwimmen, „31“)
| Deutsch | Englisch |
|---|---|
| 31 in einer Farbe | 31 in one suit |
| drei Gleiche | three of a kind, 30½ |
| Leben | lives |
| schwimmen | swimming (on your last chance) |
| Feuer | Feuer, three aces |

### Schocken (englische Seite von spielregeln.de)
| Deutsch | Englisch |
|---|---|
| Deckel | lids |
| Hälfte | half |
| Schock aus | Schock out |
| Finale | final |

### Chic (Hausregel-Variante von Schocken)
Keine Quelle, auch nicht auf Deutsch. Vorschlag: Name „Chic“ bleibt, Begriffe beschreibend
(send yourself out, Chic from the cup).

## Entscheidungen (06.12., Jakob: „Passt alles“)
- Spielnamen auf Englisch: Yahtzee, Catan, President, Rummy
- Schafkopf, Doppelkopf, Skat, Binokel, Schocken, Schwimmen, Chic behalten Namen und deutsche Fachbegriffe
- Yahtzee bekommt auf Englisch die Zeile Yahtzee Bonus (100 je weiterem Yahtzee), Kniffel nicht
- Sprache folgt dem iPhone, Umschalter im Menü; App-Name „Oina no?“ bleibt

## Quellen
- Wizard: https://en.wikipedia.org/wiki/Wizard_(card_game), https://www.usgamesinc.com/Wizard-FAQ.html
- Rommé: https://en.wikipedia.org/wiki/German_Rummy, https://www.pagat.com/rummy/rummy.html
- Uno: https://en.wikipedia.org/wiki/Uno_(card_game), https://service.mattel.com/instruction_sheets/53641.pdf
- Phase 10: https://gamerules.com/rules/phase-10-card-game/, https://desktopgames.com.ua/games/5768/Phase_10_rules_ENG.pdf
- Yahtzee: https://en.wikipedia.org/wiki/Yahtzee
- Qwixx: https://cdn.shopify.com/s/files/1/0009/5698/9500/files/qwixx-rules-en.pdf, https://gamerules.com/rules/qwixx/
- Scrabble: https://www.scrabbleplayers.org/rules/player-rules-20170120.pdf
- Catan: https://en.wikipedia.org/wiki/Catan, https://www.catan.com/catan
- Skyjo: https://officialgamerules.org/game-rules/skyjo/
- Schafkopf: https://www.pagat.com/schafkopf/bavarian.html
- Doppelkopf: https://www.pagat.com/schafkopf/doko.html
- Skat: https://www.pagat.com/schafkopf/skat.html, https://www.skatinsel.academy/en/how-to-skat/rules
- Binokel: https://www.pagat.com/marriage/binokel.html, https://en.wikipedia.org/wiki/Binokel
- President: https://en.wikipedia.org/wiki/President_(card_game), https://www.pagat.com/climbing/president.html
- Schwimmen: https://www.pagat.com/commerce/schwimmen.html
- Schocken: https://www.spielregeln.de/en/shock.html
