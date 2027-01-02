# Entscheidungen

Kurzes Protokoll, damit Begründungen nicht verloren gehen. Neueste oben.

| Datum | Entscheidung | Warum |
|---|---|---|
| 12.11.2026 | Spielszenen und Icons nur in Pastelltönen und Palettenfarben, keine gesättigten Flächen | Knallige Farben wirken KI-generiert |
| 12.11.2026 | Spiele ohne Mitschreiben (Siedler, Monopoly) über „Nur das Ergebnis“: eine Eingabe je Spieler, Siegpunkte oder Platz | Kaum Aufwand am Tisch, füllt trotzdem Historie und Bilanz |
| 11.11.2026 | Freies Spiel bekommt später eine Sektion „Spezialregeln“, zuerst Notizfelder ohne Verrechnung | Deckt Spiele ab, bei denen man sich etwas merken muss, ohne feste Vorlage |
| 11.11.2026 | Feste Spiele als Daten (`games.ts`) mit eigener Spielseite, keine Kopie in „Meine Spiele“ | Einheitliches Layout, Statistik über festen Schlüssel |
| 11.11.2026 | App-Icon Würfel-Figur, In-App-Logo bleibt die Landschafts-Illustration | Große Figur wirkt auf dem Home-Bildschirm, Logo in der App gefiel |
| 11.11.2026 | Ein freies Spiel statt fester Zettel, jede Konfiguration wird eigene Vorlage | Flexibel; eigener Schlüssel ermöglicht Statistik je Spiel |
| 11.11.2026 | Vorlage spätestens beim Beenden automatisch speichern | Nichts geht verloren, Vorlagen später zusammenführbar |
| 11.11.2026 | Keine Erklärtexte, keine „·“-Trennpunkte | Wirkt sonst KI-generiert, Bedienung soll selbsterklärend sein |
| 11.11.2026 | Jeder Spieler hat eine feste Farbe | Wiedererkennung und Statistik über Partien hinweg |
| 11.11.2026 | Überblick ist die Zentrale, Eingabe Spieler für Spieler, danach zurück | Natürlicher Ablauf am Tisch (Wizard: Ansagen, spielen, Stiche) |
| 11.11.2026 | Design „Papier & Indigo“ / „Mitternacht“, Jost, Two-Dots-Stil | Stimmungsvoll, ruhig, nicht überladen |
| 11.11.2026 | Intern zuerst, Datenmodell aber veröffentlichungsfähig | Kein Login/Datenschutz-Aufwand jetzt, kein Umbau später |
| 11.11.2026 | Werte speichern statt Punkte, Regeln pro Partie eingefroren | Korrigierbar, Statistik möglich, alte Partien bleiben richtig |
| 11.11.2026 | PWA mit React/TS/Vite, GitHub Pages, PRs zum Live-Schalten | iPhone ohne Mac, kostenlos, Kontrolle über jede Version |

## 12.11.2026: Spieleabende als Serien
Spieleabende und Spieleserien werden ein Objekt „Serie“ (Tabelle `events`, im Datenmodell schon vorgesehen).
Partien verweisen per `eventId` darauf, auch nachträglich. Teilen mit einer Gruppe kommt mit dem Sync (Phase 4).
Wertung: Platzpunkte (anpassbar) als Summe; dazu Schnitt pro Partie für Spieler, die nicht immer dabei sind,
und Quote geschlagener Gegner für unterschiedlich große Runden. Das freie Feld „Anlass oder Ort“ entfällt.

## 12.11.2026: Leistung als maßgebliche Kennzahl
Rohe Siegquote bevorzugt kleine Runden. Leistung = Siege ÷ erwartete Siege, Erwartung je Partie 1 ÷ Spieleranzahl,
geteilte Siege anteilig. Angezeigt als Faktor („2,0×“). Standard in Profil, Serie und Duell.

## 12.11.2026: Leistung bewertet jeden Platz
Statt nur Siegen zählt jede Platzierung: geschlagene Gegner (Gleichstand halb) geteilt durch die erwarteten (Spieler − 1) ÷ 2.
1,0× = Durchschnitt, 2,0× = immer gewonnen. Größere Runden wiegen mehr, weil mehr Gegner im Spiel sind.

## 12.11.2026: Freies Spiel ist eine Einmal-Partie
„Eigene Vorlage erstellen“ legt ein eigenes Spiel an. Das „Freie Spiel“ wird nicht mehr automatisch als Vorlage gespeichert
(nur per Schalter), damit „Meine Spiele“ nicht mit „Freies Spiel vom …“ volläuft. Die Partie landet trotzdem im Verlauf.
Notizfelder zählen nie zur Summe; ihre Summen je Spieler stehen beim Beenden in `Result.extra` (`n:<Feld>`).

## 12.11.2026: Feedback über das Teilen-Menü
Kein fester Empfänger im Code (Repo ist öffentlich, keine E-Mail-Adresse). Tester schicken den Text über das Teilen-Menü
ihres Geräts, Version und Gerät hängen automatisch an.

## 12.11.2026: App-Hintergrund bleibt Mitternachtsblau
Varianten Pflaume, Petrol und Dämmerung wurden gezeigt; Jakob bleibt beim Indigo des Designs „Mitternacht“,
mit langsam bewegten Formen darüber, die zum jeweiligen Spiel passen (Variante A erweitert).

## 12.11.2026: Gestaltung nur bei Spielerprofilen, feste Spiele bleiben
Profilbild und Farbe der Spieler werden anpassbar (offline alle, später mit Accounts nur das eigene Profil und Offline-Spieler).
Feste Spielseiten bleiben gleich; wer ein festes Spiel anpassen will, speichert es als eigenes Spiel (Kopie mit `params.base`).

## 12.11.2026: Mehrere laufende Partien
Eine neue Partie parkt die laufende (leere werden verworfen); die Nachfrage „speichern oder verwerfen“ entfällt.
Alle laufenden Partien stehen auf der Startseite, zuletzt geänderte zuerst.

## 12.11.2026: Tisch-Modus für Leben und Deckel
Spiele wie Schwimmen und Schocken werden nicht als Zettel, sondern am Tisch erfasst: ein Raum mit Holzwand, Lampe und Regal,
darunter ein voller runder Tisch, die Spieler sitzen darum. Antippen verliert ein Leben bzw. öffnet die Deckel-Auswahl;
Sitzplätze lassen sich durch Ziehen tauschen (zählt nicht als Spielzug, Rückgängig lässt sie in Ruhe).
Annahmen: Schwimmen mit 3 Leben plus Schwimmen; Schocken mit 13 Deckeln, zwei Hälften, bei verschiedenen Verlierern Finale.

## 12.11.2026: Tisch-Modus als Bar
Der erste Entwurf (helle Holzwand mit Pastell-Dingen) wirkte zu kindlich. Neu: eine Bar mit dunkler Rückwand,
Spiegel und Flaschenregal, Neon-Zeichen, Messinglampen, Schachbrettboden und Spieltisch mit grünem Filz. Feste Farben
in beiden Modi. Leben liegen bei Schwimmen als Münzen vor jedem Spieler auf dem Tisch, Deckel bei Schocken als Stapel.

## 12.11.2026: Tisch nur von oben, Handy in der Mitte
Die Bar mit Rückwand wird ersetzt durch einen ovalen Kneipentisch von oben auf Terrakotta-Fliesen, voll mit Bier
(Weizen, Pils, Maß, Caña), Rotwein, Oliven, Tapas, Brotkorb und Servietten. Namensschilder sind zum jeweiligen Platz
gedreht, Phase steht zweimal in der Mitte (für beide Seiten). Plätze liegen in gleichen Abständen auf dem Oval.
Phasen sind Teil der Vorlage: `params.swim` (Schwimmen nach dem letzten Leben) und `params.halves` (Hälften bis zum Verlieren).

## 12.11.2026: Hintergrund am Tisch
Statt Terrakotta-Fliesen ein tiefes Mitternachtsblau mit großen, weichen Formen (Indigo, Petrol, Pflaume), die sehr langsam
treiben, sich drehen und atmen; unter dem Tisch ein warmer Lichtschein. So hebt sich das Holz klar ab.
Bei „Bewegung reduzieren“ steht alles still.

## 12.11.2026: Zweite Phase bei Deckel-Spielen (Chic)
Deckel-Spiele haben eine wählbare zweite Phase (`params.phase2`), sobald die Mitte leer ist:
„Weitergeben“ (Schocken: Sieger gibt dem Verlierer) oder „Zurück in die Mitte“ (Chic: wer dann keine Deckel hat, ist raus;
danach spielen Sieger ihre Deckel zurück in die Mitte, ohne Deckel ist man raus, wer zuletzt Deckel hat, verliert die Hälfte).
Schock aus nimmt bei Chic in Phase 1 den Rest der Mitte; in Phase 2 gibt es „Alle“ zum Zurückspielen.

## 12.11.2026: Verliererseite bei Deckel-Spielen
Bei Schocken und Chic zählt, wer verliert. Die Ergebnisseite zeigt dann statt des feiernden Otters einen traurigen Otter
mit einem Stapel Bierdeckel (der oberste rutscht weg), gedämpftes Zimmer ohne Konfetti, Band „ALLE DECKEL“.
Weitere Varianten (Regenwolke, Rechnung, Holzlöffel) liegen in `loserRoom()` in `src/ui/trophy.ts`.

## 12.11.2026: Neuer Name „Oina no?“, neues Icon, Revanche-Knopf
Die App heißt „Oina no?“ (mit Fragezeichen) (schwäbisch für „noch eine Runde“). Icon: cremefarbener Würfel mit einem Auge in Koralle,
leicht gekippt, auf Mitternachtsblau mit weicher Form (Entwurf W1 auf dem Hintergrund von W3). Schriftzug auf der
Startseite „OINA / NO“ statt „PUNKTE / ZETTEL“. Interne Namen (Datenbank `punktezettel`, Sicherungsformat) bleiben,
damit vorhandene Daten und Sicherungen weiter funktionieren.
Auf der Ergebnisseite startet „Oina no“ nach dem Speichern sofort eine neue Partie mit denselben Regeln, Spielern und Plätzen.

## 12.11.2026: Updates auf dem iPhone
Die App vom Homescreen startet auf iOS oft nicht neu und blieb so auf alten Versionen. Sie fragt jetzt beim
Zurückkehren in die App und alle 30 Minuten nach einer neuen Version und lädt sie selbst (`registerSW` in `src/main.tsx`).
Version steigt mit jedem größeren Paket (0.9.0: Tisch-Modus, Chic, Oina no?).

## 12.11.2026: Startseite mit Logo statt Bild
Das alte Punktezettel-Bild (Nachtlandschaft mit eigenem Oval) ist ersetzt durch den Würfel aus dem App-Icon, darunter
„OINA NO?“; inzwischen als Logo-Block: Würfel links, so hoch wie die zwei Zeilen „OINA“ (Koralle wie das Würfelauge) und „NO?“ rechts. Der Würfel rollt alle paar Sekunden leicht. Hintergrundformen berühren die
Oberkante nicht mehr, damit unter der Statusleiste keine harte Kante entsteht.

## 12.11.2026: Serien als eigener Bereich, Abende und Serien gleich
Spieleabende und Serien (Urlaub, Turnier) sind dasselbe: eine Serie. Eigener Reiter „Serien“ in der unteren Leiste.
Eine Serie wird gestartet und läuft (`GameEvent.active`), bis sie beendet wird (`endedAt`); höchstens eine läuft.
Solange sie läuft, ist sie beim Speichern vorgewählt und steht als Karte auf der Startseite (Partien, wer führt).
Beendet zeigt sie eine Abschlussseite: Otter mit Pokal (Band „GESAMTSIEG“), wer die Serie gewinnt, Auszeichnungen
(Meiste Siege, Längste Siegesserie, Allrounder, Pechvogel; `seriesAwards` in `stats.ts`). Fortsetzen ist möglich.

## 12.11.2026: Startseite: Name und Bild als ein Banner
Jakob möchte das verspielte Bild mit Zettel, Stift, Würfel und Figur behalten, aber nicht so wuchtig getrennt vom Namen.
Jetzt ein Banner: „OINA NO?“ links, das Bild rechts auf einer gemeinsamen organischen Fläche (unregelmäßige Kante,
darin drei Formen, die langsam treiben, drehen und atmen). Die Suche steht als Pille mit Lupe frei darunter,
nicht überlappend; der Hell/Dunkel-Schalter oben links in der Fläche. Darunter direkt die Spiele.

## 12.11.2026: Startseite nach Spielart, Favoriten oben
Spiele stehen in aufklappbaren Gruppen nach Spielart: Kartenspiele, Würfelspiele, Brett- und Legespiele, Eigene Spiele
(dort auch Freies Spiel, Anderes Spiel und Erstellen). Favoriten (Herz auf der Spielseite) stehen ganz oben.
Offene/geschlossene Gruppen und Favoriten merkt sich das Gerät (localStorage), noch nicht in der Sicherung.
Eigene Spiele bekommen beim Erstellen eine Spielart (`params.family`); Kopien fester Spiele übernehmen sie.

## 12.11.2026: Startseite aufgeräumt, ein Weg zum eigenen Spiel
„Freies Spiel“ heißt jetzt „Schnelles Spiel“ und steht immer ganz oben bei den Favoriten. „Anderes Spiel“ entfällt
(doppelte sich mit der eigenen Endwertung; alte Partien bleiben im Verlauf). Unten gibt es nur noch „Eigenes Spiel
erstellen“; ob jede Runde oder nur am Ende gezählt wird, wählt man im Erstellen („Gezählt wird“).

## 13.11.2026: Geber, Vibration, Bildschirm an, Rekorde, Skat, Titel
- **Geber** (`params.dealer`, Wizard immer): rotiert reihum, steht im Untertitel („Runde 3, Ben gibt“) und als kleines
  Schild über seiner Spalte. Bei Rommé, Schafkopf, Doppelkopf, Skat.
- **Vibration** beim Eintragen, bei Leben, Deckeln und Rollen, deutlicher bei Hälften und Siegen. Android über
  `navigator.vibrate`, iPhone über ein verstecktes Schalter-Element (Safari ab 17.4). Im Menü der Partie abschaltbar.
- **Bildschirm bleibt an** während einer Partie (Wake Lock), wo der Browser es kann.
- **Rekorde je Spiel** (`gameRecords`): höchste bzw. niedrigste Siegpunktzahl, größter Vorsprung, längste Partie;
  bei Tisch-Spielen längste und schnellste Partie. Jede Partie speichert dazu ihre Rundenzahl (`extra.rn`).
  Rekorde stehen auf der Spielseite, ein neuer Rekord erscheint auf der Siegerseite.
- **Skat:** Alleinspieler antippen („Wer spielt?“), Spielwert eintippen, „Verloren“ zählt doppelt negativ,
  „Eingepasst“ ergibt eine leere Runde. 36 oder 48 Spiele oder offen.
- **Titel im Profil** (`playerTitles`): dezent als kleine Schilder unter dem Namen (höchstens zwei), alle mit Grund
  in der Liste „Titel“. Abwechslung durch kleine Auswahl je Art („Kniffel-Ass“, „Skat-Profi“, „Schrecken am
  Uno-Tisch“, ab zehn Siegen „Legende“; „Uno-Pechvogel“, „Lehrgeld bei Rommé“), je Spieler und Spiel fest gewählt,
  damit ein Titel nicht springt. Dazu besondere Titel aus Spielwerten: Kniffel-Jäger, Dauerpräsident, Hellseher
  (Wizard-Ansagen), Dauerschwimmer, Schock-Magnet, Stammgast. Nur bei mindestens drei Partien eines Spiels.

## 13.11.2026: Ausführliche Eingabe immer zusätzlich zur einfachen
Wo ein Spiel eine eigene, ausführlichere Oberfläche bekommt (z. B. Schafkopf, Doppelkopf, Skat als Spiel-Eingabe,
Rommé als Wettlauf), bleibt die einfache Eingabe (Punkte je Spieler und Runde) wählbar: auf der Spielseite vor dem
Start und während der Partie im Menü, gemerkt je Spiel. Beide schreiben dieselben Punkte je Runde; die ausführliche
legt zusätzlich die Angaben zum Spiel ab (Spielart, Partner …). So lässt sich mitten in der Partie wechseln, und
Statistik, Rekorde und Verlauf bleiben gleich.

## 13.11.2026: Wizard eigens gestaltet (Spiel 1 der Einzelrunde)
- Der große Block bleibt das Herzstück. Ansagen werden direkt im Block eingetragen: unten eine Leiste „Ben sagt an“
  mit 0 bis Kartenzahl, die Zahl steht sofort in seiner Zelle, dann ist der Nächste dran (ab links vom Geber).
  „Zurück zu …“ nimmt die letzte Ansage zurück. Während der Ansagen rückt die laufende Runde ins Bild.
- Stiche auf eigenem Blatt: alle Spieler untereinander, Ansage als Rahmen, Punkte sofort; oben die Karten der Runde,
  jede in der Farbe dessen, der den Stich geholt hat. „Runde eintragen“ erst, wenn die Stiche aufgehen.
- Kartenzahl der Runde als kleine lila Karte mit Zahl in der Ecke des Blocks, nimmt keinen Platz weg. Kein Trumpf
  (liegt im Spiel selbst).
- Zellen: Punkte groß, darunter Ansage/Stiche („2/3“); ob getroffen, zeigt das Vorzeichen.
- Spielfarbe Lila (`src/ui/accent.ts`), Mechanik für weitere Spiele vorbereitet.
- Einfache Eingabe pro Spieler bleibt im Menü wählbar (`src/lib/modes.ts`, gemerkt je Spiel).
- Kein Untertitel bei Wizard im Block (Runde, Karten und Geber stehen im Block). Bei allen Spielen mit Geber steht
  „… gibt“ nicht mehr im Untertitel, nur noch als Schild über der Spalte.
- Geber als kleine Karte am Avatar (keine eigene Zeile mehr). Block bei allen Spielen flacher: Kacheln 38 px
  (mit Zusatzzeile 44 px), kompakter Kopf und Summen.
- Manuelle Eingabe jederzeit mit einem Tipp: „Manuell“ in der unteren Leiste, in der Ansage-Leiste und im Stiche-Blatt;
  zurück mit „Im Block“. Es geht direkt dort weiter, wo man gerade ist.

## 13.11.2026: Allgemeines aus dem großen Feedback (Paket 1)
- Kein Untertitel mehr in der Partie, bei keinem Spiel. Runde, Hälfte und Zug stehen in den Ansichten selbst.
- Spielende: „Offen“ ist bei allen festen Spielen Standard (auch Rommé, Skyjo, Uno, Binokel, Skat). Auf der
  Spielseite „Offen / Runden / Punkte“, das Limit frei eintragbar („Bei 500 Punkten“). Vorschlagswerte aus den
  bekannten Varianten des Spiels. Arschloch nur Runden; Wizard, Kniffel, Phase 10, Tischspiele und Ergebnisspiele
  ohne Wahl. Eigene Spiele: dieselbe Reihenfolge „Offen / Runden / Punkte“.
- Teams bei jedem Spiel. Anzahl der Teams mit − und +; die Spieler werden dabei reihum neu verteilt
  (bei 6 Spielern und 3 Teams: 1, 2, 3, 1, 2, 3), einzelne Spieler wechseln wie bisher per Team-Knopf.
- Summen unten im selben Maß wie die Kacheln (44 px hoch, Zahl 19 px, Rundung 12 px).
- Hell/Dunkel-Schalter oben rechts im Banner, als kleiner runder Knopf.

## 14.11.2026: Rommé (Paket 2)
- Eingabe im Block ist Standard (`params.block`): „Runde n eintragen“ öffnet einen kompakten Ziffernblock unter
  dem Block, Spieler für Spieler. Name, Wert und Summe stehen in einer Zeile, darunter die Rommé-Tasten (Raus, +5,
  +10, +20, ×2). Einzelseiten bleiben über „Manuell“ und im Menü wählbar, gemerkt je Spiel. Gilt allgemein für
  jedes Spiel mit `params.block`, so lassen sich weitere Spiele umstellen.
- Rundensieg ist die 0 (`params.zeroWins`): kleine Krone über der 0 im Block.
- Spielerseiten einfacher Rundenspiele zeigen den Punkteverlauf als Kurve: der Spieler kräftig in seiner Farbe,
  die anderen leise dahinter, Endwert an der Linie, ohne Achsen.
- Siegerseite: „Dickste Packung“ (meiste Strafpunkte in einer Runde), „Meiste Siege“ (Runden mit 0), Vorsprung.
- Rekorde: „Niedrigster Schnitt“ je Runde statt niedrigster Punktzahl, „Höchste Siegquote“ (Anteil Runden mit 0);
  beide erst ab 7 Runden in einer Partie. Größter Vorsprung und Längste Partie bleiben. Dafür speichert jedes
  Ergebnis die gewonnenen Runden (`extra.wins`).
- Spielende: Vorschlag 10 Runden; Regeltext „nach den Runden oder an der Grenze“.
- Fehler behoben: Die Ansageleiste einer Wizard-Partie blieb offen und erschien in der nächsten Partie.

## 14.11.2026: Uno, Phase 10, Arschloch (Paket 3)
- Geber jetzt auch bei Uno, Phase 10 und Arschloch. Bei Arschloch gibt das Arschloch der Runde davor
  (Runde 1 wie üblich der erste Platz).
- Uno im Block: „Runde n eintragen“, Sieger wählen, nur der Sieger trägt im kompakten Ziffernblock ein
  (Knopf „Eintragen“), danach zurück. Krone über dem Rundensieger. Einzelseiten über „Manuell“.
- Phase 10 im Block: im Ziffernblock ein Knopf „Phase n“ zum Abhaken; „Raus“ hakt die Phase gleich mit ab.
  Geschaffte Phase: Zelle grün hinterlegt, sonst normale Kachel. Die Phasennummer steht leise oben rechts,
  ohne Farbe. (Ein Regenbogen je Phase war zu viel.)
- Arschloch im Block: Krone für den Präsidenten, kleines Häufchen für das Arschloch; Vize und Bürger als Kürzel.
  Spielerseite zeigt die Plätze je Runde als Kurve (oben der Präsident).

## 14.11.2026: Kniffel (Paket 4)
- Eingabe im Block ist Standard: Feld antippen öffnet die Auswahl der möglichen Werte direkt über dem Block
  (dazu Streichen und bei belegtem Feld Leeren); Chance und Felder ohne feste Werte mit dem kompakten Ziffernblock.
  Danach meldet die App, wer dran ist. Die Spalte dessen, der dran ist, ist leise getönt.
  Einzelseiten bleiben über „Manuell“ und „Zug von …“ erreichbar.
- Gestrichene Felder grau hinterlegt mit Strich.
- Rechenzeilen: „Summe oben“ (nur die Zahl), „Bonus“ und neu „Summe unten“; Σ unten ist die Gesamtsumme,
  links bündig zu den Kategorien.
- Bonus ohne Text: erreicht „+35“ in Grün, sonst ein kleiner Kuchen mit dem Fortschritt und der Zahl,
  die bis 63 fehlt, als graue Kapsel abgesetzt.

## 14.11.2026: Binokel (Paket 5)
- Eingabe im Block ist Standard. „Meldungen Runde n“ fragt zuerst „Wer spielt?“ mit Gebot (Start 200 bei drei,
  150 bei vier Spielern, in Zehnern) oder „Ohne Gebot“. Dann Meldungen Spieler für Spieler im kompakten
  Ziffernblock, danach die Stiche. Die Punkte tragen die Spieler selbst ein.
- Spielmacher mit Gebot: im Ziffernblock „Abgehen −Gebot“ und „Verfehlt −2× Gebot“; die Meldung zählt dann nicht
  (gespeichert als Meldung 0, Stiche negativ, `res` 1 oder 2). Bleibt er mit Meldung und Stichen unter dem Gebot,
  wird „Verfehlt“ rot vorgeschlagen. Wer danach von Hand nachträgt, hebt die Markierung auf.
- Block: Gebot klein in der Ecke beim Spielmacher, abgegangen leicht rot, verfehlt kräftiger rot. Geht niemand ab,
  ist der Rundenbeste grün.
- Geber rotiert. In der Ecke des Blocks ein kleines Logo: Schippen-Ober und Schellen-Unter.
- Ohne Gebot (und auf den Einzelseiten) bleiben die bisherigen Tasten „Abgehen ×−1“ und „Verfehlt ×−2“.

## 14.11.2026: Ergebnisspiele ohne Zettel (Paket 6)
- Siedler, Monopoly und eigene Endwertungen haben keinen Block und keine Einzelseiten mehr. Die Partie zeigt ein
  kleines Treppchen und darunter die Rangliste; beides wächst beim Eintragen.
- Punkte (Siedler): Zeile antippen öffnet den kompakten Ziffernblock mit den Siedler-Tasten, Spieler für Spieler.
  Plätze (Monopoly, eigene nach Platz): antippen in der Reihenfolge des Ausscheidens bzw. Ankommens, der letzte
  Platz ergibt sich von selbst, nochmal tippen nimmt den Platz zurück.
- „Auswerten“ führt direkt zur Siegerseite mit Treppchen, Rangliste, Kennzahlen und Rekorden.
- Eigene Siegerszenen: Siedler auf einer Insel aus Feldern mit Meer, Monopoly im Geldregen auf dem Spielbrett,
  eigene Ergebnisspiele auf einer Bühne mit Treppchen. So bekommt jedes eigene Ergebnisspiel ohne Zutun ein Bild.
- Siedler ohne die Notizfelder „Längste Straße“ und „Rittermacht“. Die gemeldete hängende Seite ließ sich nicht
  nachstellen; wahrscheinlich war es der Sprung zwischen Notizfeld und Punktefeld, der mit der neuen Eingabe entfällt.

## 14.11.2026: Schwimmen und Chic (Paket 7)
- Schwimmen: auf der Spielseite „Schwimmen darf: Jeder / Nur der Erste“ (`params.swimFirst`). Bei „Nur der Erste“
  schwimmt nur, wer zuerst sein letztes Leben verliert; alle anderen sind mit dem letzten Leben sofort raus.
- Chic ist ein festes Spiel (bei den Würfelspielen), eigene Spiele mit „Zurück in die Mitte“ gehen weiter.
  Im Deckel-Blatt zwei Knöpfe:
  - „Rausgeschickt“: Deckel zurück in die Mitte, für die ganze Partie raus, bekommt keine Deckel mehr und kann
    nicht verlieren. Bleibt nur einer übrig, verliert er. In der zweiten Phase verliert die Hälfte, wer danach
    als Einziger noch Deckel hat.
  - „Chic aus dem Rohr“: zahlt sofort die Runde, das Spiel läuft weiter. Am Platz steht „zahlt“. In der Wertung
    steht er wie der Verlierer hinten, beide zählen als verloren.

## 14.11.2026: Serien (Paket 8)
- Jede Serie hat ein Banner oben (`src/ui/banners.ts`): fünf freche Motive mit dem Otter (Kneipe mit Bier und
  Sonnenbrille, Strand mit Cocktail, Disco mit Cap und Mikro, Lagerfeuer mit Würfelbecher, Pokerabend mit Karten).
  Ohne eigene Wahl ergibt sich das Motiv aus der Serie; wählbar unten auf der Serienseite. Eigene Bilder später.
- Unter Name und Zeitraum stehen die Teilnehmer als Namensknöpfe (öffnen das Profil).
- Siegerbild der Serie ist eigenes: Nacht mit Feuerwerk, Otter mit Sonnenbrille, Krone und Pokal, Schild
  „SERIENSIEG“, als Karte unter dem Banner mit „… gewinnt die Serie“.
- Partien der Serie lassen sich öffnen (dieselbe Ansicht wie im Verlauf: Serie ändern, löschen, Plätze).
- Serienliste und laufende Serie zeigen das Banner als kleines Bild und die Teilnehmer.
- Der Otter kann jetzt Sonnenbrille, Cap oder keine Krone tragen (`otter({ shades, hat })`).

## 14.11.2026: Vorschläge zu den übrigen Spielen umgesetzt (BACKLOG M1)
- Skyjo: „Runde n eintragen“ fragt zuerst „Wer hat beendet?“ (oder Überspringen). Hat der nicht allein am wenigsten,
  verdoppelt die App seine positiven Punkte (gerechnet, nicht gespeichert: Ändern bleibt richtig). „×2“ an der Zelle,
  Krone für die niedrigste Runde, Eingabe im Block mit −2, −1, +1, +5, +10.
- Schocken und Chic: im Deckel-Blatt den Wurf antippen (Schock 6 bis 2, General 3, Straße 2, Zahl 1, Schock aus);
  der Wurf wird am Eintrag gespeichert, für spätere Statistik.
- Doppelkopf und Schafkopf: ein Runden-Blatt. Doppelkopf: Re-Partei (ein Spieler heißt Solo, zählt dreifach),
  Spielwert, Re oder Kontra gewinnt, zu fünft setzt der Geber aus. Bockrunden als Schalter auf der Spielseite;
  „Bock danach“ gibt so viele Bockrunden, wie Spieler am Tisch sind. Schafkopf: Sauspiel (Spieler und Partner),
  Wenz, Solo; Schneider, Schwarz, Laufende je Grundtarif; Tarife auf der Spielseite (Vorschlag 10 und 50).
  Die Nullsumme verteilt die App. Spielart klein an der Zelle, „Bock“ an der Rundennummer.
- Skat: Rechner-Blatt mit Alleinspieler (zu viert ohne Geber), Spielart mit Grundwert, Spitzen, Hand, Schneider,
  Schwarz (auch angesagt), Ouvert, Kontra und Re; verloren doppelt negativ. Seeger-Fabian als Schalter (+50 bzw. −50,
  bei Verlust +40 je Gegner zu dritt, +30 zu viert). Krone nur für den Alleinspieler bei Gewinn. Bierlachs nicht
  umgesetzt (offenes Spielende mit Grenze deckt es weitgehend ab).
- Scrabble: Eingabe im Block, Taste „Bingo +50“, im Menü „Reststeine verrechnen“ (wer zuerst fertig war, bekommt die
  Summe der anderen). Das Wort zur Zelle ist nicht umgesetzt (Tippen am Tisch kostet zu viel).
- Wizard: Schalter „Ansagen dürfen nicht aufgehen“; beim Letzten ist die passende Zahl gesperrt.

## 14.11.2026: Chic ohne Schocken-Reste
- Chic hat keine Hälften und kein Finale: eine Runde, wer am Ende als Einziger noch Deckel hat, zahlt (`halves: 1`).
- Kein „Schock aus“ und keine Schocken-Würfe: im Deckel-Blatt die Deckelzahl 1 bis 6 direkt (gilt für alle Spiele
  mit „Zurück in die Mitte“). Unten keine Hälften-Leiste, auf der Siegerseite „zahlt“ statt „1 Hälfte“,
  rausgeschickte Spieler stehen als „raus“ auf dem Treppchen. Band „ALLE DECKEL“ und die übrigen Kennzahlen bleiben.
- Chic am Tisch: Antippen eines Platzes gibt genau einen Deckel (erste Phase aus der Mitte, zweite Phase zurück in
  die Mitte), ohne Blatt und ohne Zahlen. „Rausgeschickt“ (grün) und „Aus dem Rohr“ (rot) stehen unten in der Leiste;
  wie bei Feuer in Schwimmen erst den Knopf, dann den Spieler antippen.

## 14.11.2026: Strichliste und frecher Otter
- Strichliste (`src/game/tally.ts`, Tabelle `tallies`, DB v5, auch in der Sicherung): zwei Personen, optional ein Name.
  Eigene Seite mit zwei großen Flächen, ein Tipp ein Strich, Fünferbündel wie auf dem Bierdeckel, Stand oben
  („Anna liegt 5 vorn“). Notiz zum letzten Strich, Liste der Notizen, Rückgängig, Ausgleichen (setzt auf null,
  die Striche bleiben im Datensatz), Löschen. Karte „Strichlisten“ auf der Startseite unter den laufenden Partien,
  im Profil die Bilanz. Für die spätere Synchronisierung: IDs, Zeitstempel, Löschmarken.
- Otter (`src/game/quips.ts`): Regler im Menü der Partie, „Brav“, „Frech“, „Atzig“; Standard „Frech“.
  Atzig heißt cool und artsy, nie verletzend. Brav: freundlicher Satz auf der Siegerseite, im Spiel die sachlichen
  Meldungen. Frech und Atzig: Sprüche mit kleinem Otterkopf bei Rommé raus, Kniffel, Binokel verfehlt, Chic aus dem
  Rohr, Rausgeschickt, Schock aus, Skat verloren, Skyjo doppelt; höchstens einer je Moment. Siegerseite: Spruch
  unter dem Titel (knapp, deutlich, gewonnen oder bei Deckel-Spielen der Verlierer), stabil je Partie.
- Strichliste, Notizen je Strich: nach jedem Tipp ein kleines Blatt „Strich für …“ mit Notiz (oder „Ohne Notiz“).
  Im Verlauf hat jeder Strich ein ✕; Streichen fragt „Warum gestrichen?“ (optional). Gestrichene Striche stehen
  durchgestrichen mit Grund unter „Gestrichen“ und zählen nicht mehr (`deleteNote` am Strich).

## 14.11.2026: Liga für Serien
- Jeder Kalendertag mit Partien ist ein Spieltag (`matchdays`). Partien der Serie nach Spieltagen gruppiert,
  „Spieltag 2, 14. Nov.“, neueste oben.
- Tabelle „nach Spieltag n“ mit Bewegung seit dem Spieltag davor: grünes Dreieck hoch, rotes runter, Strich
  unverändert, „neu“ für Neue. Ab drei Spielern trägt der alleinige Letzte die „Rote Laterne“ (kleine Laterne,
  rote Linie darüber).
- Karte „Spieler des Spieltags“: meiste Platzpunkte am letzten Spieltag, bei Gleichstand mehr Siege.
- Ende der Serie: „Clara holt den Titel“ und „Rote Laterne für Dora“ unter dem Siegerbild.

## 14.11.2026: Art der Serie: Serie, Liga, Turnier
- Beim Anlegen „Serie“, „Liga“ oder „Turnier“ (`GameEvent.kind`). Serie: einfache Tabelle wie bisher.
  Liga: Spieltage, Bewegung, Rote Laterne, Spieler des Spieltags, „holt den Titel“.
- Turnier im K.-o.-System (`src/game/bracket.ts`, Baum im Event gespeichert):
  - Format: Duelle (1 gegen 1, „Eine Partie“, „Best of 3“ oder „Best of 5“) oder Tische mit 3 bis 8 Spielern,
    von denen 1 bis Tischgröße−1 weiterkommen (eine Partie je Tisch, am Finaltisch gewinnt einer).
  - Paarung: „Auslosen“ (mit „Neu mischen“) oder „Von Hand“ (Reihenfolge des Antippens). Vorschau der ersten
    Runde vor dem Start. Ungerade Zahl: Freilos.
  - Tisch antippen: Spiel frei wählen (alle festen und eigenen Spiele, die zur Spielerzahl passen), die Partie
    startet mit den Spielern des Tisches und zählt nach dem Beenden automatisch für den Tisch (`Game.matchId`).
    Oder „Sieger von Hand“, wenn ohne App gespielt wurde.
  - Nächste Runde entsteht, sobald alle Tische entschieden sind; künftige Runden stehen als leere Plätze im Baum.
    Rundennamen: Finale, Halbfinale, Viertelfinale, Achtelfinale bzw. Finaltisch. Am Ende Siegerbild
    „… gewinnt das Turnier“.

## 14.11.2026: Mehrere Serien gleichzeitig
- Serien, Ligen und Turniere können parallel laufen; Starten oder Fortsetzen pausiert keine andere mehr.
  Startseite und Reiter „Serien“ zeigen alle laufenden.
- Beim Beenden einer Partie ist die passende Serie vorausgewählt (`suggestEvent`): Turnier-Partie immer ihr Turnier,
  sonst die laufende Serie, in der die meisten Mitspieler schon gespielt haben, bei Gleichstand die zuletzt genutzte.
  Änderbar mit einem Tipp, „Keine“ bleibt möglich. Eine Partie gehört weiterhin zu höchstens einer Serie.

## 15.11.2026: Gesamtdurchgang (Teil 1) und Spieler anlegen
- Spieler lassen sich im Reiter „Spieler“ anlegen (Feld „Neuer Name“, „Hinzufügen“); dort werden sie nur angelegt,
  nicht für die nächste Partie ausgewählt. Doppelte Namen: „Lena gibt es schon“.
- Texte geprüft (keine Trennpunkte, Pfeile, Erklär-Hinweise); eine Meldung ohne Gedankenstrich als Trenner.
- Alle Ansichten aller Spiele auf dem iPhone SE in Hell und Dunkel automatisch geprüft: kein Überlauf, keine
  Konsolenfehler. In langen Blättern (Skat, Schafkopf, Doppelkopf, Binokel) bleibt die Knopfleiste unten sichtbar.
- Gesamtdurchgang Teil 2: Sicherung heißt „oina-no-Datum.json“. Export und Import auf ein leeres Gerät geprüft:
  Spieler, Partien, Serien, Strichlisten mit Notizen und laufende Partien kommen vollständig zurück; nochmaliges
  Einlesen meldet „Nichts Neues“. Die App bittet um dauerhaften Speicher (`navigator.storage.persist`).
  Kommt ein Update mitten in einer Partie, öffnet die App danach wieder die Partie (Marke in sessionStorage);
  normales Neuladen startet wie bisher auf der Startseite.

## 14.11.2026: Titelseite nach dem Abend und Rivalitäten
- Ein Abend sind alle Partien eines Tages; was bis 6 Uhr früh endet, zählt zum Vortag (`eveningOf`).
- Rivalität: zwei Spieler mit mindestens 5 gemeinsamen Partien. Das Duell einer Partie gewinnt, wer besser platziert ist;
  Gleichstand zählt für niemanden. Nachrichten: Serie (ab 3 in Folge), Revanche (beendet eine Serie ab 3), Führung,
  Ausgleich, Jubiläum (25., 50., 100. Duell). Logik in `src/game/rivals.ts`.
- Titelseite (`src/game/frontpage.ts`): die spannendste Geschichte wird Schlagzeile (Tabellenspitze in der Liga,
  alle Partien gewonnen, Revanche, Machtwechsel, Serie, Durststrecke beendet, letzte Plätze in Folge, sonst Sieger des
  Abends). Zwei Kurzmeldungen, Rote Laterne. Ton nach der Frech-Stufe.
- Drei Seiten zur Wahl: Zeitung (Standard), Sport (Standard bei Liga-Abenden, mit Tabelle und Bewegung), Poster
  (Standard bei „atzig“). Gezeichnet als SVG 9:16; „Teilen“ erzeugt ein PNG 1080 × 1920 mit eingebetteter Jost.
- Zu sehen im Verlauf als Reihe „Titelseiten“, nicht auf der Startseite (Jakob).
- Viele Schlagzeilen auch für die ersten Abende ohne Vorgeschichte: Premiere, Krimi (knappe Partie), klare Sache,
  Unentschieden, jeder gewinnt einmal, Neu dabei, erster Sieg überhaupt, Lauf (drei Siege am Stück), Doppelpack,
  Rote Laterne in allen Partien, Marathon (ab 6 Partien), Querbeet (ab 3 Spielen), nach Mitternacht, Liga-Auftakt.
  Jede Geschichte hat je Frech-Stufe mehrere Fassungen; die Wahl ist je Abend fest, damit die Seite gleich bleibt.
  Profil zeigt die drei häufigsten Rivalen mit Stand; die Siegerseite einer Partie zeigt, was sie im Dauerduell ändert.
- Stammtisch, Nachtschicht und Kater-Report verworfen.

## 14.11.2026: Textdurchgang gegen KI-Artefakte
- Alle Ansichten aller Spiele, Serien, Verlauf und Profil automatisch durchgeklickt und die Texte geprüft.
- Otter-Sprüche und Schlagzeilen: Anglizismen und übersetzt klingende Wendungen ersetzt; „atzig“ heißt jetzt lässig,
  trocken, knapp. Fassungen wechseln von Abend zu Abend; dieselbe Schlagzeile wie am Vorabend rückt nach hinten.
- Doppelte Angaben entfernt: „Noch keine Punkte“ neben „Punkte 0“, Serie im Kopf der Partie und im Feld darunter,
  Einheiten bei Rekorden und Auszeichnungen („Meiste Siege 12 Siege“), Hälfte auf dem Schocken-Tisch und in der Leiste,
  „3 Spieler“ unter Partien eines Spieltags, „Mitte leer“ bei eigenen Chic-Spielen.
- „Manuell“ heißt „Einzeln“ (wie im Menü). Banner „Kneipe“ ohne Schriftzug.
- Regel-Stichpunkte umformuliert (Begriff links, vollständiger Zusatz rechts). Rechenbeispiele nur noch, wo gerechnet
  wird (nicht bei Schwimmen, Schocken, Chic).
- Strichlisten auf der Startseite als einklappbare Gruppe unter den Spielen; „Neue Strichliste“ sieht aus wie
  „Eigenes Spiel erstellen“.
- Textdurchgang Teil 2 (Schnelles Spiel, eigenes Spiel, Strichliste, Turnier, Siegerseite, Serienabschluss):
  „Zählschritte (bis zu 3)“ ohne Klammer, Meldung „Turnier gestartet“ statt „Turnier steht“.
  Der Umschalter heißt kurz „Einzeln“ (Menü: „Eintragen: Im Block / Einzeln“). Auf dem iPhone SE passt die
  Knopfleiste mit Umschalter wieder in eine Zeile.
- Siegerseite: ein noch sichtbarer Otter-Spruch der letzten Runde verschwindet beim Öffnen. Turnierbaum: zwei Runden
  passen nebeneinander auf den Bildschirm, ab drei Runden wird seitlich gewischt.
- Spielende, Leben und Deckel gehören zur Partie, nicht zur Vorlage: einstellbar auf der Spielseite (feste und eigene
  Spiele, nicht Wizard, Kniffel, Phase 10). Eigene Spiele merken sich den zuletzt gespielten Wert. Der Editor eigener
  Spiele fragt nur noch Regeln ab und führt nach „Speichern“ auf die Spielseite. Die Regelkarte nennt diese Werte nicht.
- Deckel-Spiele im Editor: „Phasen: Verteilen / Verteilen & zurück“ und „Verloren nach Durchgängen“ statt „Wenn die
  Mitte leer ist“ und „Hälften“ (Schocken selbst behält die Hälfte). „Zählschritte“ heißen „Schnelltasten“.
- Zurück merkt sich den Weg: jeder Zurück-Knopf, das Browser-Zurück und (als installierte App) eine Wischgeste vom
  linken Rand führen zur Seite, von der man gekommen ist, z. B. vom Profil zurück in den Verlauf mit offener Partie.
  Reiter, Startseite und Partie fangen den Weg neu an. Logik im Store (`goBack`), Verlauf und Geste in `src/lib/backnav.ts`.
- Beenden-Fenster: „Partie verwerfen“ mit Nachfrage, wie im Menü. Eingabefeld für neue Spieler heißt „Neuer Spieler“.
- Editor (eigenes Spiel, Schnelles Spiel): oben die Regelkarte wie auf der Spielseite, live aus den Einstellungen;
  sie bleibt beim Scrollen stehen (auf kleinen Bildschirmen nicht).
- Kniffel: offene Felder sind leer (ohne Punkt), gestrichene zeigen einen kräftigen Strich auf normalem Feld,
  nicht mehr ausgegraut.
- Skyjo steht nicht mehr zur Wahl (ein normaler Block reicht). Regeln und Bild bleiben im Code, damit alte Partien,
  Statistik und eigene Kopien weiter funktionieren.
- App Store über Capacitor (iOS-Projekt unter `ios/`, nur iPhone, Bundle-ID `de.oinano.app`). Gebaut, signiert und
  hochgeladen wird über GitHub Actions auf einem Mac-Runner mit App-Store-Connect-API-Schlüssel (Secrets), ohne eigenen Mac.
  Details und Jakobs Schritte in `docs/APPSTORE.md`.
- Schrift Jost liegt im Build (@fontsource), nicht mehr bei Google Fonts: offline sicher und ohne Verbindung zu Dritten,
  Voraussetzung für „Keine Daten erhoben“.
- Datenschutz- und Hilfeseite als statische Seiten auf GitHub Pages (`public/datenschutz.html`, `public/hilfe.html`),
  Kontakt über GitHub-Projektseite und „Feedback geben“, keine persönlichen Daten im öffentlichen Repo.
- Qwixx als festes Würfelspiel: Jeder kreuzt wie gewohnt auf dem eigenen Papierzettel, in der App werden am Ende nur
  die Kreuze je Farbe (0 bis 12, Schloss zählt mit) und die Fehlwürfe (0 bis 4) eingetragen. Die App rechnet die
  gestaffelten Punkte (Dreieckszahlen bis 78) und −5 je Fehlwurf. Kein digitaler Nachbau des Zettels.
  Technisch: `params.sheet` (Reihen mit Farbe, Höchstwert, optional fester Wert je Kreuz), eigene Eingabe `XSheet`,
  Kniffel bleibt unberührt.
- Konto und Freunde (Konzept 06.12., `docs/KONTO.md`): freiwillig, Anmeldung mit Apple, Freunde per QR-Code oder Link
  statt Suche. Spielerseite mit „Dein Profil“, Abschnitten Freunde und Lokale Spieler; Freundesprofil mit „Mit dir“
  und „Gesamt“. Version 1.0 erscheint ohne Konto, das Konto folgt danach.
- Spielerseite (0.11.0): oben „Dein Profil“ (ein Spieler ist „Das bin ich“), darunter „Mitspieler“. Name, Foto, Farbe
  und Löschen auf einer eigenen Bearbeiten-Seite (im Profil „Bearbeiten“), nicht mehr direkt im Profil. Fotos bleiben
  auf dem Gerät und werden nicht in Partien kopiert; in der laufenden Partie zählt die Spielerfarbe.
- Englische Fassung (0.12.0): Deutsch bleibt Quelltext, Englisch steht daneben (`tr('…', '…')`), keine Fremdbibliothek.
  Gespeicherte Daten fester Spiele (Kategorien, Reihen, Tasten, alte Spielnamen) bleiben deutsch und werden beim
  Anzeigen übersetzt, damit alte Partien in beiden Sprachen passen. Deutsche Spiele (Schafkopf, Doppelkopf, Skat,
  Binokel-Name, Schocken, Schwimmen, Chic) behalten ihre Fachwörter. Amerikanische Schreibweise (color, favorites).
  Unit-Tests laufen immer auf Deutsch.

## Titelseiten bei Serien (06.12.2026)
Ein Abend gehört zu einer Serie, wenn deren Partien mindestens die Hälfte des Abends ausmachen. Seine Titelseite steht dann
als Vorschaubild auf der Serienseite und nicht mehr im Verlauf. So gibt es Titelseiten für Serien und für Einzelspiele, ohne doppelte Anzeige.

## Eigene Kniffel-Varianten (06.12.2026)
Kopien von Kniffel bearbeiten ihre Kategorien direkt (Name, Hälfte, Wertung, Reihenfolge, Bonus). Gespeichert wird in
`params.categories`; jede neue Partie legt ihre Zeilen daraus an. Laufende Partien behalten ihre Kategorien.

## Spieltage von Hand abschließen (07.12.2026)
Eine Liga zählt Spieltage nicht mehr nach Kalendertag, sondern bis zum Knopf „Spieltag n abschließen“.
Gespeichert werden die Zeitpunkte (`cuts`); eine Partie gehört zum ersten Abschluss nach ihr, spätere zum offenen Spieltag.
Spieler des Spieltags kommt vom letzten abgeschlossenen Spieltag. Ältere Ligen ohne `cuts` behalten die Tage, bis zum ersten Abschluss.

## Einstellungen auf der Startseite (07.12.2026)
Sprache, Darstellung und Datensicherung gehören nicht zu den Spielern. Sie liegen hinter dem Zahnrad auf der Startseite.
Das Menü einer Partie behält den schnellen Wechsel zwischen hell und dunkel.

## Kniffel nur als Zettel, Verlauf am Spielende (07.12.2026)
Bei Kniffel gibt es keine Einzelseiten je Spieler mehr und keinen Umschalter „Einzeln“. Eingetragen wird nur über den Zettel.
Am Ende von Rundenspielen zeigt das Ergebnis den Verlauf aller Spieler in einem Bild, ab zwei vollen Runden.
Was gezeigt wird, hängt vom Spiel ab: laufende Summe der Punkte, bei Phase 10 die geschafften Phasen.
Kniffel (Reihenfolge der Kategorien ist frei), Ergebnis- und Tischspiele zeigen keinen Verlauf.

## Spielerseite mit einem Rivalen (07.12.2026)
Statt einer Liste von Rivalen und einem getrennten Direktvergleich gibt es eine Karte: der Rivale mit vielen gemeinsamen
Partien und möglichst ausgeglichenem Duell (ab drei Duellen), darunter „Vergleichen“ und „Wechseln“.
Ohne Rivalen steht gleich die Auswahl da. Der Ring der Spiele nutzt eine feste, auf Farbenblindheit geprüfte Reihenfolge
(`--pie-1` bis `--pie-4`), ab fünf Spielen werden die übrigen zu „Andere“.

## Spiele-Durchgang nach Anleitung (08.12.2026)
- Ziffernblock: Plus-Tasten addieren, danach getippte Ziffern bilden einen weiteren Summanden. So lassen sich
  Kartenwerte zusammenzählen (Uno: Joker +50, Aktionskarte +20, dann die 3). Mal-Tasten, Vorzeichen und Festwerte beenden das.
- Schafkopf: Laufende zählen erst ab drei (Wenz ab zwei); der Zähler bietet kleinere Werte gar nicht an.
- Yahtzee Bonus (nur Englisch) ist eine Zusatzzeile (`Category.extra`): wird neben dem normalen Zug eingetragen,
  verbraucht keinen Zug und muss fürs Spielende nicht gefüllt sein. Ältere Partien erkennt die App am Namen.
- Platz-Spiele ohne Zettel (Monopoly, eigene): die Zeile zeigt den Platz nur links als Zahl, nicht noch einmal rechts.

## App-Store-Prüfung (10.12.2026)
- Altersfreigabe nicht 4+: Spielname „Arschloch“, freche Otter-Sprüche und Trinkspiele werden als „selten oder schwach“
  angegeben. Lieber eine ehrliche höhere Stufe als eine Ablehnung wegen falscher Angaben.
- Spielnamen wie Wizard, Kniffel, Yahtzee und Phase 10 bleiben in Stichwörtern und Werbetext (Jakob). Ersatz ohne Marken
  steht in `docs/APPSTORE.md`, falls Apple es beanstandet.
- Eigenes Privacy Manifest im iPhone-Projekt, weil das Filesystem-Plugin keines mitbringt.


## Limit während der Partie, letzte Runde, Banner (11.12.2026)
- Ziel-Spiele zeigen unter der Summe einen schmalen Balken in der Textfarbe der Spielerfarbe; „noch 180“ bleibt als Zahl.
  Auf den Spielerseiten kein Balken.
- „Danach noch eine Runde“ ist eine Ergänzung zum Punkteziel: Die Runde, in der jemand das Ziel erreicht, wird fertig
  eingetragen, dann folgt eine ganze weitere Runde. Gewinner ist danach die beste Summe, nicht automatisch, wer das Ziel erreicht hat.
- Spielende ist im Spielmenü änderbar, mit Rückgängig. Nicht bei Wizard, Kniffel, Phase 10, Ergebnis- und Tischspielen.
- Reihenfolge am Tisch ist im Spielmenü änderbar; der Geber ergibt sich danach aus der neuen Reihenfolge.
- Banner: Auswahl direkt unter dem Banner (antippen), nicht mehr unten auf der Seite. Eigenes Foto hat Vorrang,
  ein Motiv ersetzt es wieder. Das Foto bleibt auf dem Gerät und ist in der Sicherung enthalten.

## Einstellungen je Serie, Mindestzahl und beste Partien (11.12.2026)
- Banner, Name, Platzpunkte und Wertung stehen gesammelt in einem Blatt „Einstellungen“ (Zahnrad oder Banner antippen),
  nicht mehr unten auf der Seite.
- „Mindestens Partien“: Wer weniger hat, steht ausgegraut ohne Platz am Ende der Tabelle, bekommt keine Krone, keine Rote Laterne
  und keine Bewegung. Anlass: Sebbl führte mit einer Partie und 2,0× vor Jakob mit 15 Partien.
- „Beste Partien zählen“: nur die besten X Platzpunkte zählen für Punkte und Schnitt; Leistung bleibt über alle Partien.
- Beim Turnier gibt es nur Banner und Name.

## Turnier: Gruppen, Standardspiel, Endstand; Löschen (11.12.2026)
- Gruppenphase: Eine Gruppe spielt gemeinsam an einem Tisch (passt zu den meisten Spielen der App), keine Jeder-gegen-jeden-Duelle.
  Wertung nach Platzsumme, bei Gleichstand mehr Siege, dann Auslosung. Wer bei einer Partie fehlt, zählt als Letzter.
  Danach K.-o. über Kreuz (A1 gegen B2, B1 gegen A2), damit sich Spieler einer Gruppe erst spät wieder treffen.
- Standardspiel ersetzt „Ein Spiel für alle“: Es ist vorausgewählt, schließt andere Spiele aber nicht aus. Das zuletzt gewählte
  ist beim nächsten Turnier wieder voreingestellt (nur auf dem Gerät).
- Endstand: Wer in derselben K.-o.-Runde ausscheidet, teilt sich den Platz; in der Gruppenphase entscheidet der Gruppenplatz.
- Löschen einer Serie entfernt nur die Serie; die Partien bleiben im Verlauf und in der Statistik.
- Alle Plätze ausspielen: Verliererbäume laufen in denselben Runden wie der Hauptbaum, das Turnier wird also nicht länger.
  Nur bei Duellen (auch nach der Gruppenphase), nicht bei Tischen. Wer in der Gruppenphase ausscheidet, spielt nicht um Plätze.

## Eingabe im Zettel, Motive, Krönung (11.12.2026)
- Standard ist die Eingabe direkt im Zettel; Spielerseiten sind eine Option im Spielmenü und gelten für alle Spiele.
  Wizard, Binokel und Rollen-Spiele brauchen die Seiten weiter, dort gibt es den Schalter nicht.
- Eigene Spiele: Motiv folgt zuerst der Spielart (Karten, Würfel, Brett), sonst der Wertung (Leben: Herz, Deckel: Deckel,
  Ergebnis: Pokal, Rang: Krone, Zwei Werte: Karten). Ein gewähltes Motiv bleibt. Foto ersetzt nur das große Bild, das Icon bleibt das Motiv.
- Format im laufenden Turnier: Tischgröße und Weiterkommende gelten ab der nächsten Runde, Best of und Partien je Gruppe sofort.
- Endstand im Turnier zeigt die Leistung über alle Turnierpartien; bei Ergebnissen von Hand bleibt sie leer.
- Siegerbild: Bei genau einem Sieger krönt der Otter ihn; bei Gleichstand bleibt der Otter mit Krone.

- Turnierergebnis zurücknehmen: nur wenn alle späteren Runden noch offen sind (erst Finale und Platzspiele, dann Halbfinale).
  Spätere leere Runden verschwinden, die Plätze werden neu berechnet. Gespielte Partien bleiben im Verlauf und in der Statistik.

- Turnierbäume laufen unabhängig: Sobald die Tische eines Baums in einer Runde entschieden sind, entsteht seine nächste Runde.
  Zurücknehmen sperrt nur, was auf dem eigenen Baum aufbaut. Endstand erst, wenn alle Tische entschieden sind.
- Freilos: wer bisher die wenigsten hatte, bei Gleichstand der Letzte der Setzliste.
- Platzierungsspiele stehen getrennt unter dem Hauptbaum; ein Bereich (etwa Platz 5 bis 8) bleibt mit seinen Folgespielen zusammen.
- Paarung ändern: Tausch nur zwischen offenen Tischen (ohne Partie) im selben Baum derselben Runde.

## Online mit Accounts (Entwurf 11.12.2026, noch nicht umgesetzt)
- Lokal zuerst bleibt: Jede Partie gehört einem Gerät (Gastgeber), nur dieses schreibt. Andere sehen live zu.
- Später optional: Mitspieler tragen nur die eigene Zeile ein (eine Zelle hat genau einen Besitzer, daher keine Konflikte).
- Spieler übertragen: Einladungslink je lokalem Spieler; wer ihn annimmt, verknüpft sein Konto mit diesem Spieler,
  die bisherigen Partien werden ihm zugeordnet. Zusammenführen nur mit Zustimmung beider Seiten.

## 12.12.2026: Startseite als Kacheln, Einzelseiten ausgeblendet
- Spielarten, Eigenes Spiel, laufende Serien und Strichlisten sind Kacheln zu zweit nebeneinander, ohne Pfeil. Eine offene Kachel bleibt stehen
  und bekommt einen Rahmen, ihre Liste geht unter ihrer Reihe auf. So springen die anderen Kacheln nicht.
  Zu Beginn alle zu; Favoriten bleiben oben offen. Serien und Strichlisten sind leicht abgesetzt (gestrichelte Linie, getönte Kacheln).
- „Eigenes Spiel“ zeigt alle eigenen Spiele, auch die, die zusätzlich unter einer Spielart stehen.
- Suche nur noch als Lupe im Kopf; sie öffnet das Suchfeld.
- Einzelseiten bringen keinen Wert: Eingabe „Einzeln“ und Spielerseiten sind überall aus, der Code bleibt, um sie bei Bedarf Spiel für Spiel zurückzuholen.
- Turnier-Auszeichnungen brauchen Spielstände; ohne sie zählen nur Dinge aus dem Baum (Siege, Siege gegen besser Gesetzte, Freilose).
- Binokel: Wer abgeht, spielt nicht; die anderen behalten ihre Meldung, ihre Stiche bleiben leer.

## 12.12.2026: Liga als Saison, Serie bleibt lose Sammlung
- Serie: jede Partie zählt, wer da ist, spielt mit, kein festes Ende.
- Liga: feste Teilnehmer, gewertet wird der Spieltag (Ligapunkte nach Platz am Spieltag, wer fehlt 0), damit ein
  Abend mit vielen Partien nicht mehr zählt als einer mit wenigen. Saisonlänge optional und änderbar, Streichergebnisse.
- Jeder gegen jeden für Duelle: Spielplan im Kreisverfahren, Rückrunde zuschaltbar, Sieg 3, Unentschieden 1.
- Kein vorgegebenes Spiel je Spieltag (bewusst weggelassen). Auf- und Abstieg zwischen Ligen vorerst nicht.
- Ältere Ligen ohne Einrichtung laufen weiter wie bisher (Tabelle nach Partien).
- Offene Duelle lassen sich verlegen: auf jeden Spieltag, der noch nicht fertig gespielt ist, oder auf einen neuen am Ende.
  Gegner bleiben fest, sonst wäre es nicht mehr jeder gegen jeden. Zwei Duelle am selben Tag sind erlaubt (Nachholspiel),
  leere Spieltage fallen weg. Rückrundenspiele sind markiert (`Fixture.leg`), damit das Abschalten nach dem Verlegen stimmt.

## 12.12.2026: Schrift eine Stufe feiner
- Jost bleibt, alle Schnitte eine Stufe leichter (Fließtext 400 statt 500, Halbfett 500 statt 600, Fett 600 statt 700).
  Verglichen mit Josefin Sans und Barlow Semi Condensed: Jost feiner wirkt ruhiger, ohne den runden Charakter zu verlieren.

## 12.12.2026: Startseiten-Kacheln als Spielkarten
- Spielarten und Eigenes Spiel sind Karten auf einem kleinen Stapel, leicht schräg. Die Anzahl steht oben links wie der Kartenwert
  (mit Karo), unten rechts ein Punkt. Serien und Strichlisten sind getönte Karten ohne Stapel.
- Eigene Farben `--card*` für Hell (Kartenpapier) und Dunkel (Mitternacht etwas heller als die Fläche), damit Icons in beiden Modi lesbar bleiben.
- Eigene Spiele stehen unter „Eigenes Spiel“ (mit Anzahl) und zusätzlich bei ihrer Spielart.

## 13.12.2026: Turnier vereinfacht
- Ergebnisse lassen sich ändern statt nur zurücknehmen: Die neuen Sieger übernehmen in späteren Runden die Plätze der alten.
  Erlaubt, solange deren nächste Tische noch ohne Partie sind (Freilose zählen als offen). Zurücknehmen bleibt für den ganzen Baum.
- Gruppenphase wahlweise alle an einem Tisch (Platzsumme) oder jeder gegen jeden (Siege, Unentschieden zählt nicht).
  Die Reihenfolge der Paarungen vermeidet, dass jemand zweimal hintereinander spielt, soweit möglich (bei 3 und 4 geht es nicht).
- Paarung „von Hand“ nicht mehr über die Reihenfolge der Auswahl, sondern im Blatt „Einteilen“ je Spieler mit Gruppe oder Tisch.
- Ein Standardspiel ist eine Kachel unter anderen; „Jedes Mal wählen“ ersetzt den Schalter Freie Wahl/Standardspiel.
- Einstellungen gehören ins Zahnrad-Blatt, die Seite selbst bleibt dem Spiel (Strichlisten; Serie, Liga und Turnier mit Beenden und Wertung).
  Bleibt auf der Seite, was zum Spielablauf gehört: Spieltag abschließen, Partie starten, Eintragen im Spiel, Fortsetzen.

## 13.12.2026: Wizard zu zweit
- Wizard ist offiziell für 3 bis 6, zu zweit wird es trotzdem oft gespielt. Erlaubt mit 30 Runden (60 Karten durch 2).
- Reicht die Spielerzahl nicht, sagt der Knopf „Mindestens N Spieler“ statt „Spieler wählen“.

## 13.12.2026: Liga geht in der Serie auf
- Die App war mit Serie, Liga und Turnier zu verschachtelt. Es bleiben Serie und Turnier.
- Eine Serie kann einen Spielplan „Jeder gegen jeden“ haben (`GameEvent.league`), Hin- und Rückrunde wählbar, Sieg 3, Unentschieden 1.
- Paarungen bleiben anpassbar: verlegen, Gegner tauschen, löschen, dazunehmen. Beim Tauschen tauschen spätere offene Duelle derselben Runde mit, damit jedes Paar genau einmal vorkommt.
- Alte Ligen werden beim Laden zur Serie (`migrateEvent`); `cuts`, Ligapunkte nach Platz, Streichergebnisse und Saisons fallen weg.
- Die Rote Laterne wird eine Auszeichnung der Serie.


## Turnier: Zurücknehmen und Partien herausnehmen (14.12.2026)
- Ein Ergebnis lässt sich immer zurücknehmen. Spätere Tische, die darauf aufbauen, fallen mit weg und entstehen neu, sobald die Runde wieder entschieden ist.
- Vorher kommt immer eine Erinnerung „Fällt mit weg“ mit jedem betroffenen Tisch (Name und Spieler) und der Zahl der Partien, die das Turnier verlassen.
- Partien aus zurückgenommenen Tischen bleiben im Verlauf, gehören aber zu keiner Serie mehr, damit Auszeichnungen und Titelseite zum Baum passen.
- Wird eine Turnierpartie gelöscht oder einer anderen Serie gegeben, gilt dasselbe: Erinnerung, dann wird ihr Tisch aus den übrigen Partien neu gerechnet; von Hand eingetragene Duelle bleiben.
- Fertig gespielte Turniere enden von selbst; Zurücknehmen öffnet sie wieder, von Hand beendete bleiben beendet.

## Abkürzungen beim Eintragen (14.12.2026)
- Leitlinie: den häufigsten Fall abkürzen, ohne einen Weg wegzunehmen. Eintippen, Plus und Minus bleiben überall.
- Eine Taste, die einen Spieler fertig macht („Raus“), springt gleich weiter. Tasten mit Werten, die noch verändert werden (Null 23 bei Skat, dann „Verloren“), springen nicht.
- Wizard hält nach den Ansagen an: Während gespielt wird, steht der Block mit den Ansagen offen.
- Turnier und Liga bieten das zuletzt in der Serie gespielte Spiel als Hauptknopf an; ein festes Turnierspiel geht vor.

## Meldungen für Gruppenrunden (17.12.2026)
- Meist wird in Gruppen gespielt. „Wer lag vor wem“ zwischen zwei Leuten einer Vierer-Runde ist kein Duell.
- Duell-Meldungen, Dauerduell und der Kasten „Duell des Abends“ zählen nur Partien mit genau zwei Leuten; der Kasten nur, wenn die mindestens den halben Abend ausmachen.
- In einer Serie zählt die Gesamttabelle: Wechsel an der Spitze, Kletterer, wiederkehrende Plätze, Leute ohne Sieg, enge oder klare Abstände, der Seriensieg.
- Tabelle wie in der Serie: mit Spielplan nach Platzpunkten, sonst nach Leistung (Standard der Serienseite).

## Partien in mehreren Serien (17.12.2026)
- Eine Partie kann zu mehreren Serien zählen, z. B. „Südamerika 2026“ und „Kniffel-Jahr“. Die erste ist die Hauptserie (Name im Verlauf, Turnier, Spielplan).
- Ein Turnier steht immer vorn und höchstens eines; weitere Serien sind nur offene Serien.
- Wird eine Serie gelöscht, rückt die nächste Serie der Partie nach.

## Spielplan ist ein Zusatz (17.12.2026)
- Jede Serie ist zuerst offen: jede Partie zählt für Tabelle und Auszeichnungen. Ein Spielplan „jeder gegen jeden“ kommt optional dazu und hat eine eigene Tabelle der Duelle.


## Pechvogel und Siege in Folge (17.12.2026)
Pechvogel einer Serie ist, wer die meisten Partien ohne Sieg hat (ab 2), nicht mehr wer am häufigsten Letzter ist; die Rote Laterne deckt den letzten Platz ab.
Siege in Folge zählen über alle Partien der Serie: fehlt jemand bei einer Partie, beginnt die Zählung neu.

## Liga von Hand (17.12.2026)
Ist die Mehrheit der gespielten Duelle von Hand eingetragen, entstehen keine Titelseiten und Stars aus den App-Partien dieser Serie, weil sie den Stand nicht abbilden.

## Klassen und Stufen statt Sieg-Titel (17.12.2026)
Reiz zum Sammeln kommt aus Leistung: zehn Klassen aus Erfahrung (Partien und geschlagene Mitspieler) und Bronze, Silber, Gold je Spiel.
Titel nur für viele Siege entfallen. Kennzahlen werden beim Beenden gespeichert und für ältere Partien einmal nachgerechnet.
Pech gibt es in zwei Stufen, damit auch schlechte Abende eine Geschichte haben. Einzelheiten in `docs/STUFEN.md`.

## Gestaltet statt verspielt (17.12.2026)
Formen wirken wie gestaltet: wenige große Flächen, an Rändern verankert, ein Motiv. Punkteraster passen nicht (wieder entfernt). Kein Konfetti, keine verstreuten Sticker.

## Krone nur für die Spitze (17.12.2026)
In Liga-Duellen ist der Sieger grün hinterlegt; die Krone trägt nur der Führende der Tabelle.

## Auszeichnungen statt Stufen oben rechts
Auszeichnungen sind keine Stufen. Sie stehen nur oben rechts im Profil (die drei besten, Antippen zeigt alle), die Klasse nur unter dem Namen. Gold ist ein eigenes Abzeichen je Spiel mit dem Zeichen des Spiels. Stammgast entfällt, weil er nur die Partienzahl wiederholt.

## Strengere, einheitliche Stufen
Jede Stufe verlangt einen Sieg (Schocken und Chic: nicht verloren), Runden zählen ab 8 (Wizard ab 10). Schwellen angehoben, z. B. Kniffel 300 ist Silber, Qwixx 150 ist Gold, Siege in Folge 3, 5, 8. Gold soll selten bleiben.

## Teilen als Datei statt Konto (18.12.2026)
Partien und Serien gehen als Datei `.oinano` über das Teilen-Menü (WhatsApp, AirDrop, Mail), ohne Konto und ohne Server.
Nur beendete Partien, keine Fotos. Beim Empfang ordnet man die Spieler zu, gleiche Namen sind vorgewählt; die App merkt sich die Zuordnung (`aliases`),
damit eine nachgeschickte Serie nur Neues und Geändertes bringt.

## Stufen nachgerechnet (18.12.2026)
Bronze etwa jede 10. Partie, Silber jede 40., Gold jede 150. oder seltener, für einen durchschnittlichen Spieler. Per Simulation geprüft.
Wo die Zahl der Leute die Chancen verschiebt, hängt die Schwelle davon ab (Anteil Runden, Deckel, Siege in Folge). Tabelle in `docs/STUFEN.md`.
## Ziel nach dem App-Store-Start (17.12.2026)
- Oina no? soll gezielt auch Fremde erreichen, mit wenig Geld: Weitersagen, Sticker, Instagram, Gemeinschaften.
- Die App selbst ist das wichtigste Werbemittel: geteilte Bilder und der Tisch führen zur App.
- Keine bezahlte Werbung, kein Tracking, keine Werbung in der App. Gemessen wird über Kampagnen-Links in App Store Connect.
- Konto und Freunde erst, wenn die App spürbar genutzt wird. Plan in `docs/ROADMAP.md`.

## EU-Händlerstatus (18.12.2026)
- In App Store Connect als **„Kein Händler“** (DSA) angegeben: kostenlose Hobby-App ohne Einnahmen, keine Umsatzsteuer.
- Ohne Angabe ist die App in allen EU-Ländern gesperrt.
- Sobald Geld verdient wird (Plus-Kauf, Trinkgeld, Abo), auf „Händler“ umstellen. Dann werden Adresse, Telefon und E-Mail im App Store angezeigt.

## Nächstes Update ist 1.1.0 (18.12.2026)
App Store Connect nimmt für eine freigegebene Version keine neuen Builds an. Jedes Update nach einer Freigabe bekommt daher
eine neue Versionsnummer in `package.json` (der TestFlight-Workflow liest sie von dort). 1.1.0 bringt das Teilen.

## Fotos im Format der App zuschneiden (18.12.2026)
Profilbild, Serien-Banner und Bild eigener Spiele haben feste Formate. Statt automatisch mittig zuzuschneiden, wählt man den Ausschnitt selbst.
Das Original bleibt auf dem Gerät, damit der Ausschnitt später geändert werden kann. Partien speichern nur das fertige Bild.

## Pechvogel und erneutes Einlesen (18.12.2026)
Pechvogel einer Serie ist, wer die wenigsten Siege hat; bei Gleichstand, wer dabei die meisten Partien gespielt hat.
Es zählt nur, wer die Mindestzahl an Partien der Serie erreicht (ohne Einstellung zwei). Anzeige: „0 Siege in 14 Partien“.
Liest man eine Datei mit Partien oder einer Serie ein, die hier gelöscht wurden, kommen sie zurück: Wer sie noch einmal einliest, will sie haben.
Beim Absender gelöschte Partien bleiben gelöscht.
Das Titelbild einer Serie wird beim Teilen mitgeschickt, nur als fertiger Ausschnitt (`bannerPhoto`); Original und Ausschnitt-Werte bleiben auf dem Gerät.
Spielerfotos bleiben weiter zu Hause.

## Alle Partien ansehen (18.12.2026)
Serie, Profil und Spielseite zeigen alle Partien in einem aufklappbaren Bereich mit Zahl, anfangs zu (wie die Titelseiten).
Im Profil bleiben die letzten acht offen, der Rest steht unter „Ältere Partien“, damit keine Partie doppelt erscheint.

## Kniffel-Stufen (18.12.2026)
Kniffel ohne Zusatzfelder: Bronze 270, Silber 300, Gold 340 Punkte (vorher 260, 290, 320). Jakob: 300 ist im normalen Spiel Silber.
Mit Zusatz-Kniffel bleibt 280, 360, 440.

## Gemeinsam spielen mit Konto (18.12.2026)
- **Keine eigene „Runde“**, sie überschneidet sich mit der Serie. Stattdessen bekommen Partien, Serien und Turniere Mitspieler mit Konto.
- **Offline zuerst und live:** Das Gerät bleibt die Quelle, eine Person trägt ein, die anderen sehen zu; die neuere Änderung je Feld gewinnt.
- **Supabase** (Region Irland, EU), nicht Airtable: Airtable hat kein Live, keine Zugriffsregeln je Zeile und kein Apple-Login.
- **Anmelden mit Apple und Google**, keine E-Mail-Anmeldung. Google für Android-Mitspieler in der Web-Version.
- **Spieler-Tab mit Umschalter** Freunde und Lokal statt zwei Abschnitten untereinander, weil viele lokale Spieler die Freunde verdrängen.
- **Freunde sehen nicht alle Partien**, nur gemeinsame. Öffentlich unter Freunden sind Kennzahlen (Leistung, Ø Platz, Form) und
  Anteile der Spiele ohne Anzahl, abschaltbar. Sonst müssten alle, die bei jemandem mitspielen, einverstanden sein.
- **Turniere leitet eine Person** (Aufbau, Paarungen), abgebbar. Einzelne Partien darf jedes Mitglied eintragen.
- **Kommt mit 1.2**, nicht in 1.1: 1.1 ist fertig, Anmeldung macht Apples Prüfung strenger und braucht neue Datenschutzangaben.

## Darstellung ohne „Automatisch“ (18.12.2026)
Im Einstellungsblatt nur Hell und Dunkel. Ohne eigene Wahl folgt die App weiter dem iPhone, markiert ist das gerade gezeigte Design. Jakob: „Automatisch“ ergibt dort keinen Sinn.

## 18.12.2026: Markierung lokaler Spieler, Rangliste unter Freunden
- Lokale Spieler (ohne Konto) bekommen ein kleines „l“ am Avatar, in allen Übersichten. Nur sichtbar, wenn es Freunde gibt,
  sonst wäre jeder Spieler markiert. Freunde und man selbst bleiben unmarkiert.
- „Ohne Konto“ heißt „Lokal“, passend zum Umschalter im Spieler-Tab.
- Auf jeder Spielseite eine Rangliste „Unter Freunden“ nach Leistung in diesem Spiel, aus allen Partien der Freunde.
  Öffentlich ist dafür nur die Leistung je Spiel, ohne Anzahl. Der Schalter „Statistik für Freunde zeigen“ gilt auch hier.
- Volle Klicktests laufen nur noch einmal pro Arbeitspaket direkt vor dem Push, im Hintergrund. Dazwischen reichen
  Typprüfung, Unit-Tests und gezielte Screenshots.

## 18.12.2026: Community aus Nutzersicht aufgeräumt
- Kein Knopf „Mitglied entfernen“: Mitglied einer Serie ist, wer darin vorkommt. Die Leitung nimmt jemanden aus dem
  Turnier oder der Serie, dann endet die Mitgliedschaft von selbst.
- Mitglieder sehen keine Einstellungen, die sie nicht ändern dürfen: nur „Leitung“ und „Verlassen“.
- „Mitspielen“ ersetzt das Spielmenü, statt darüber zu liegen.
- Mit Konto, aber ohne „Das bin ich“ steht im Konto „Wer bist du?“; ohne diese Wahl zählt nichts für einen selbst.
- Im Tab „Lokal“ kein „l“ an den Spielern, dort ist ohnehin jeder lokal.

## 18.12.2026: Apple-Anmeldung in der iPhone-App mit eigenem Plugin
- Kein Fremdpaket: `@capacitor-community/apple-sign-in` 7.1.0 passt nicht zu Capacitor 8 (Swift-Paket verlangt Version 7).
  Ein eigenes Plugin mit rund 60 Zeilen Swift (AuthenticationServices) hat keine Abhängigkeiten und ist leicht zu prüfen.
- Nativer Dialog statt Safari: kein Umweg über `oinano://`, die Anmeldung bleibt in der App.
- TestFlight-Builds mit Community nur über das Häkchen im Workflow, damit der App-Store-Build ohne Community bleibt.

## 18.12.2026: Design-Durchsicht der Community-Ansichten
- Freunde erscheinen überall mit dem normalen Avatar (`friendFace`), keine eigenen Kreise mehr.
- Freundesprofil: Bilanz als „Avatar 3 zu 2 Avatar“ statt „Du und Lena“, je Partie der Avatar des Besseren, bei Gleichstand nichts.
  So steht der Name nur einmal oben.
- Leere Freundesliste ohne zweiten Hinzufügen-Knopf, das „+“ oben reicht.
- Mitspielen-Blatt: Überschrift „Mitspielen“, wenn mehrere Plätze zur Wahl stehen, damit der Name nicht doppelt steht.
- QR-Code in der Palettenfarbe statt Schwarz. Teilen-Text in gesprochenem Deutsch.

## 18.12.2026: Konto und Freunde schon in Version 1.1
- Jakob hat PR #72 vor dem Hochladen von 1.1 gemergt und will Apple-Login in 1.1. Version zurück auf 1.1.0, Community in den
  echten Builds an. Lokale Builds und Klicktests bleiben ohne, damit die Tests unverändert laufen.
- Apple verlangt beim Löschen eines Kontos den Widerruf der Apple-Anmeldung (Richtlinie 5.1.1(v)). Gelöst ohne gespeicherte Tokens:
  vor dem Löschen einmal bei Apple bestätigen, der Server tauscht den frischen Code und widerruft sofort.

## 18.12.2026: Angemeldet-Stand sofort und offline
- Der Anmeldestatus kommt aus der gespeicherten Sitzung (`getSession`) statt vom Server (`getUser`). Vorher galt man ohne Netz
  oder bis zur Antwort als abgemeldet, und die Spieler-Seite sprang zwischen „Spieler“ und „Freunde und Lokal“.
- Letzter Stand (angemeldet, Freunde, Statistik-Schalter) liegt in `localStorage` (`oinano.community.cache`) und ist beim Start sofort da.
  Alle Ansichten teilen sich diesen Stand und eine einzige Abfrage; Abmelden leert ihn.

## 18.12.2026: Durchsicht online und offline
- Zuletzt geladene Serverdaten (Freundesstatistik, Rangliste unter Freunden) liegen im Gerät (`src/sync/offline.ts`, Schlüssel `oinano.c.*`)
  und werden beim Abmelden gelöscht. Offline gibt es nie ein falsches „Keine Statistik“ oder „Code ungültig“, sondern „Gerade keine Verbindung“.
- Blätter, die nur online gehen (eigener Code, Mitspielen-QR), zeigen offline nur die Meldung statt leerer Kästen.
- Der Statistik-Schalter springt zurück, wenn er nicht gespeichert werden konnte.
- Der Community-Teil (`supabase-*.js`) liegt im Zwischenspeicher der Web-App; vorher ging er offline nicht zu laden.
- „Das bin ich“ wird in Partien gegen die aktuelle Spielerliste geprüft (die Kopie in der Partie trägt es nicht): kein „l“ und kein Mitspielen-Platz für mich.
- Offline Liegengebliebenes geht raus, sobald wieder Netz da ist oder die App in den Vordergrund kommt (`onReconnect`), und bei
  jedem Abholen alle 15 s. Vorher erst mit der nächsten Änderung. Die eigene Statistik wird dann ebenfalls nachgeholt.

## 18.12.2026: Turnier- und Ligaergebnisse von anderen Geräten
- Geht eine Turnier- oder Ligapartie auf einem anderen Gerät zu Ende, trägt jedes Gerät das Ergebnis beim Empfang selbst ein
  (`applyShared`, `matchId` steht jetzt im Verlauf). Vorher rückte der Baum nur auf dem Gerät vor, auf dem eingetragen wurde, und
  die Leitung bekam den neuen Stand nie. Doppelt zählt nichts: Turnier und Liga übergehen Partien, die schon drin sind.
- Vermutete Grenze (noch nicht mit zwei Geräten geprüft): Spieler ohne Konto haben auf jedem Gerät eigene IDs. Trägt ein Mitglied eine Partie mit solchen Spielern ein,
  findet das Gerät der Leitung sie nicht im Baum; dann entscheidet die Leitung den Tisch von Hand.

## 18.12.2026: Übertragen bringt Partien und Serien wirklich mit
- Fertige Partien von anderen Geräten bekommen ihr Endergebnis auf dem empfangenden Gerät (`settleRemote`), sonst fehlten sie im Verlauf.
- Eine Serie ist gemeinsam, sobald ein Freund mit Konto in ihr oder in einer ihrer Partien mitspielt. Einfache Serien nennen ihre Spieler
  nicht selbst, deshalb zählen die Partien mit (`peopleOf` mit Verlauf). Neu gesendet wird auch, wenn ein Spieler ein Konto bekommt.
- Wird eine Serie neu geteilt, gehen ihre Partien mit Freunden einmal erneut raus, jetzt mit Serie; das Gerät des Freundes trägt die Serie nach.
- Server setzt beim Anlegen von Partien, Plätzen und Serien die eigene Zeit (Migration 007). Übertragene Partien trugen sonst ihr altes Datum
  und wurden von Geräten übersehen, die schon weiter abgeholt hatten.

## 18.12.2026: Ganze Serien, Profilbild, Einladungsseite
- Mitglieder einer gemeinsamen Serie bekommen **alle** ihre Partien, auch die ohne sie am Tisch. Die Leitung sendet einmal je Serie
  alle Partien (Merker `seriesAll:{id}`), neue Partien einer gemeinsamen Serie gelten als gemeinsam (`isShared`). Eine Serie, die neu
  auf einem Gerät ankommt, holt ihre Partien ganz, egal wie alt (`pullShared` mit `series`).
- Jedes Gerät holt einmal alle Partien neu (`pulledAll:1`). Damit kommen auch Partien ohne Serie an, die frühere Fassungen wegen alter
  Zeitstempel übergangen haben, ohne dass auf dem Server echte Daten geändert werden müssen. Abholen geht seitenweise geordnet:
  Bei mehr als 1000 Änderungen rückt der Merker nur bis zur letzten geholten Zeile vor.
- Profilbild: klein (96 × 96 JPEG, etwa 2–5 KB) in `profiles.photo` (Migration 008). Freunde sehen es überall, wo der verknüpfte Spieler
  auf ihrem Gerät kein eigenes Bild hat. Ein lokal gewähltes Bild hat Vorrang.
- Einladungslinks und QR-Codes führen auf `einladung.html#<token>` mit „In der App öffnen“ (`oinano://einladung/<token>`) und
  „Im Browser öffnen“. Alte Links (`#/einladung/`) gehen weiter. Direkt in die App ohne Zwischenseite ginge nur mit Universal Links,
  die eine eigene Domain brauchen (GitHub Pages erlaubt die nötige Datei im Wurzelverzeichnis nicht).

## 18.12.2026 abends: Freundesseite wie die Spielerseite, Partien sofort beendet
- Die Freundesseite ist das normale Spielerprofil des verknüpften Spielers. Teilt der Freund seine Statistik, kommen Klasse,
  Auszeichnungen, Leistung, Ø Platz, Spiele, Form und beste Spiele vom Server (aus allen seinen Partien, Migration 009 für
  Auszeichnungen und Klasse). Statt „Rivale“ steht dort „Vergleich“: der Direktvergleich mit mir aus den gemeinsamen Partien,
  darunter die gemeinsamen Partien. Ohne Statistik vom Server: das Profil aus den gemeinsamen Partien, ebenfalls mit Vergleich.
- Spieler-Tab ohne Umschalter Freunde/Lokal: eine Liste, Spieler ohne Konto tragen ein kleines Handy am Bild („nur auf diesem Gerät“).
- Ursache „Partie lief bei mir weiter, obwohl sie beim Freund schon beendet war“ (schnelles Spiel 18.12.): Nach „Beenden“ ist
  die Partie nicht mehr offen, und gesendet wurde nur die offene Partie. Das Ende kam nie auf dem Server an. Jetzt geht der
  letzte Stand beim Beenden raus. Auf dem anderen Gerät schließt sich eine offene Partie, sobald sie beendet ankommt.
- Sofort-Änderungen kamen nie an: Die App meldet sich für games, entries und series an, series fehlte in der Veröffentlichung,
  und der Server lehnt dann die ganze Anmeldung ab. Nur die Abfrage alle 15 s lief (Migration 010). Jetzt 2 bis 6 s.
  Änderungen, die während eines laufenden Abholens kommen, lösen danach ein weiteres Abholen aus.
- Freunde als Spieler werden gespeichert, bevor abgeholt wird. Sonst entstand derselbe Freund doppelt, und Einträge zählten für
  den falschen Spieler (Partie fehlte im Verlauf). Einträge ziehen bei einer neuen Zuordnung mit.
- Lokale Spieler gibt es auf jedem Gerät für sich. Wer sie ändert (Name, Farbe, Foto), ändert sie nur auf seinem Gerät.
  In gemeinsamen Partien reist nur der Name des Platzes mit.

## 18.12.2026 nachts: Gleiche Titelseiten, Update-Hinweis, aufklappbare Spielerauswahl
- Titelseiten wählen ihre Fassung aus dem Tag und den Namen, nicht mehr aus der Zahl der Abende auf dem Gerät und den Spieler-IDs.
  „Premiere“ heißt jetzt: niemand vom Tisch hat vorher gespielt. So liest sich ein gemeinsamer Abend auf beiden Geräten gleich,
  solange beide dieselben Partien des Abends haben und dieselbe Frech-Stufe eingestellt ist.
- iPhone-App fragt höchstens alle 12 Stunden den App Store nach der Version (nativ, wegen CORS). Ist sie neuer: kleiner Punkt am
  Zahnrad und „Update auf …“ neben der Versionsnummer, verlinkt in den App Store. Die Web-Version aktualisiert sich selbst.
- Spielerauswahl: Gruppen „Freunde“ und „Lokal“ lassen sich aufklappen. Ab 9 Spielern in einer Gruppe ist sie anfangs zu,
  die Gewählten bleiben sichtbar, die Zahl zeigt „2 von 12“.

## 18.12.2026 nachts: Kontosicherung zwischen eigenen Geräten
- Jakobs Wunsch: lokale Daten sollen auf allen eigenen iPhones gleich sein. Schalter „Alles mit meinem Konto sichern“, ab Werk an, gilt je Gerät.
- Server: eine Tabelle `user_backup` (Konto, Tabelle, Schlüssel, Datensatz als JSON) statt eigener Tabellen je Art. Nur das Konto selbst
  liest und schreibt (RLS). Ein älterer Stand vom Gerät überschreibt keinen neueren (Trigger), Serverzeit für den Merker beim Abholen.
- Ablauf in `useLive`: erst Sicherung holen, dann Freunde als Spieler anlegen und gemeinsame Partien holen, damit nichts doppelt entsteht.
  Danach alle 15 Sekunden und sofort bei Änderungen (Realtime) holen und senden. Hat sich etwas geändert, lädt der Store neu (`reloadFromDb`).
- Doppelte Spieler von zwei Geräten: gleiche Person heißt „ich“, gleiches Konto oder (lokal) gleicher Name. Der ältere bleibt, der andere ist gelöscht
  mit `mergedIntoId`, Verweise in Partien, Eingaben, Ergebnissen, Serien und Strichlisten werden umgeschrieben. Jedes Gerät macht das selbst
  und kommt zum selben Ergebnis, umgeschriebene Partien behalten ihr Datum (kein erneutes Senden).
- Gemeinsame Partien merken sich die Platz-ID auf dem Server (`seatIds`), sonst entstünden nach dem Zusammenführen oder beim Übernehmen
  einer empfangenen Partie neue Plätze.
- Original-Fotos fallen weg, wenn ein Datensatz sonst zu groß wäre (über 900 000 Zeichen); der Ausschnitt bleibt.
- Ausschalten löscht die Sicherung sofort vom Server; Einschalten lädt neu und sendet alles.

## 19.12.2026: Widgets statt Listen, Abgleich-Punkt, eigenes Konto sichtbar
- Jakob möchte das Gefühl von Listen vermeiden und keine Pfeile. Spielerauswahl und Spielerseite sind jetzt Kacheln,
  aufklappbare Gruppen haben keinen Pfeil mehr: zugeklappt eine Kachel mit Zahl, in der Auswahl eine „+n“-Kachel.
- Spielerauswahl: ich stehe bei den Freunden (nicht mehr bei „Lokal“).
- Spielerseite bleibt nach Jakobs Wunsch eine Liste, oben ein schneller Filter Alle, Freunde, Lokal (nur wenn es beides gibt).
  Reihenfolge: ich, dann nach Zahl der Partien. Gewählte zeigen ihre Platznummer am Bild.
- Mit „Update-Hinweis“ meinte Jakob den Abgleich: Der Punkt am Zahnrad (Startseite) und neben dem Spielnamen (Partie)
  pulsiert, solange Änderungen noch nicht gesendet sind oder gerade etwas vom Server kommt, und steht grau still ohne Netz.
  Abholen im 15-Sekunden-Takt zeigt ihn nicht, nur ausgelöste Änderungen. Die Kontosicherung sendet jetzt 1,5 s nach jeder Änderung.
- Kontosicherung: ein Spieler, der mit meinem eigenen Konto verknüpft ist, zählt beim Zusammenführen als „ich“.
- Freunde gehören sich selbst (18.12., Jakob): Ein Spieler mit Konto (`linkedUserId`, nicht ich) ist auf meinem Gerät nur lesbar.
  Name, Farbe und Foto kommen aus seinem Profil. Übertragen an einen Freund geht nur online.
- Neue Serie fragt einmal alles ab (18.12., Jakob): Name, Bild, Spieler, Art auf einer Seite statt einer leeren Hülle.
  Die Spieler werden als `members` der Serie gespeichert und über die Personenliste mit geteilt.
- Turnier (19.12., Jakob: „intuitive einfache Erstellung, flexible Bedienung, schöner Abschluss“): Spieler werden nur einmal gewählt,
  die Spielweise folgt direkt beim Anlegen. Abschluss mit Podest statt Siegerkarte; der Baum bleibt darunter zum Nachsehen und Korrigieren.
- Offene Serien sind für Spieleabende und wechselnde Runden ohne Ende gedacht (19.12., Jakob): Anlegen geht ohne Spieler,
  wer mitspielt, kommt mit der Partie dazu. Sie enden nie von selbst und bekommen keinen Turnier-Abschluss; enden nur von Hand.
- Beispiel mit Freunden (19.12., Jakob will die Online-Funktionen offline zeigen können): eigener Modus mit eigener Datenbank
  statt Beispieldaten in den echten Daten. Erzeugt mit der Spiel-Logik selbst, damit alles stimmig rechnet. Hilft auch der App-Prüfung.
- Freundesprofil = normale Spielerseite (19.12., Jakob): Rang, Auszeichnungen, Filter nach Zeitraum, Serie und Spiel,
  gerechnet aus den Partien auf dem Gerät. Die Kennzahlen vom Server (profile_stats) zeigt das Profil nicht mehr.
  Der Vergleich steht als Rivale „ich“ zugeklappt da, wie bei jedem Spieler.
- Nachtrag (19.12., Jakob): Rang und Auszeichnungen oben im Freundesprofil zählen alle Partien des Freundes (vom Server, offline der letzte Stand);
  ohne Serverstand wie bei jedem Spieler aus den Partien hier.
- Gelöschte Partien kommen in einen Papierkorb im Verlauf und lassen sich zurückholen (19.12., Jakob). Sie bleiben dafür als gelöscht markiert in der Datenbank.
- Auf der Startseite ist immer nur eine Kachel offen (19.12., Jakob).
- Offline angemeldet bleiben (19.12.): Eine gespeicherte Sitzung gilt, bis der Server sie wirklich ablehnt; ein fehlgeschlagenes Erneuern ohne Netz meldet nicht ab.
- Lieblingsspiele statt beste Spiele (19.12., Jakob): sortiert nach Zahl der Partien, Leistung klein darunter.
- Großes Verlaufsdiagramm quer (19.12., Jakob: „seitlich aufklappen, mehr Platz“): Im Hochformat ist die Ansicht um 90 Grad gedreht, man dreht das Handy.
- Auszeichnungen der Serie aufklappbar (19.12., Jakob): je Auszeichnung die ersten fünf, beim Pechvogel die wenigsten Siege zuerst, mit Zahl der Partien.
- Spieler in der Serie als Kartenfächer statt ausgelegter Spielkarten (19.12., Jakob).
- Ab 9 Leuten in der Serie zwei Fächer übereinander statt eines engen (19.12., Jakob).
- Freundesprofil zeigt oben die eigenen Kennzahlen des Freundes, nicht die aus gemeinsamen Partien (20.12., Jakob). Mit Filter auf Spiel, Serie oder Vergleich bleiben es die gemeinsamen Partien. Siege und Zahl der Partien gehen dafür mit auf den Server.
- Ob eine Serie läuft, gilt für alle Mitglieder, nicht mehr je Gerät (20.12., Jakob: Simon soll Latin Amerika sehen).
- Server-Datenbank bleibt bei dieser Reparatur unverändert: Die Partie wird nach ihren Einträgen angestoßen, statt Einträgen eine eigene Server-Zeit zu geben.

- Zusammenführen von Hand (19.12., Jakob): nur lokale Spieler, nur wenn beide nie zusammen gespielt haben; der gewählte bleibt.
  Läuft über `mergedIntoId` wie das automatische Zusammenführen, damit alle Geräte zum selben Ergebnis kommen.
- Titelbild der Serienübersicht ohne Übergang (19.12., Jakob bestätigt).
- Extra-Kniffel zählen für die Kniffel-Schwellen nur in Partien, in denen jemand ein Extra-Feld gefüllt hat (19.12., Jakob):
  Wer nur auf die Vorlage mit Extra-Feldern gestoßen ist, wird mit den normalen Schwellen bewertet.
- Freundesprofil: Rang und Auszeichnungen vom Server nur, wenn sie mindestens so viele Klassenpunkte ergeben wie die Partien im Gerät (19.12.).
  Ein Server-Stand von einer älteren App-Version verdeckt so nichts.
- Live-Partie: Trägt jemand anderes ein, gilt der Serverstand ganz, auch gegen offline Eingetragenes (19.12.). Sonst hätten Geräte
  dauerhaft verschiedene Ergebnisse.
- Verwerfen einer gemeinsamen Partie löscht sie beim Besitzer auch auf dem Server, die anderen verwerfen sie dann mit (19.12.).
  Verwirft jemand anderes, bleibt sie für die übrigen bestehen.
- `docs/ARCHITEKTUR.md` beschreibt Gerät, Server und Abgleich und wird bei jeder Änderung daran mitgepflegt (19.12., Jakob).
- Eine empfangene gemeinsame Serie läuft auf jedem Gerät, solange die Leitung sie nicht beendet (20.12.).
  Sonst stand sie beim Beenden einer Partie nur beim Gastgeber zur Wahl.
- Freundesliste wird mit jedem Abholen (alle 15 s) nachgesehen, statt nur beim Start (20.12.).
- Live-Partie als Spiegel (20.12., Jakob): Die Eintragende schickt den ganzen Zettel in einem Stück, alle anderen übernehmen
  ihn genau, statt Feld für Feld abzugleichen. Liegt in `games.settings` (keine Datenbank-Änderung); die Einzelfelder in
  `entries` werden weiter geschrieben, damit ältere App-Versionen mitlesen.
- Zwei Stände einer Live-Partie (20.12., Jakob): Statt still den Serverstand zu nehmen, fragt das Gerät, dessen Stand seit dem
  letzten gemeinsamen abweicht. Wahl: fremden übernehmen oder eigenen behalten. Ohne eigene Änderung wird weiter still gespiegelt.
  Löst die Regel vom 19.12. („Serverstand gilt ganz“) für diesen Fall ab.
- Zwei Stände, Feinschliff (20.12., Jakob: „beide Stände ansehen“): Das Blatt zeigt beide Zettel zum Umschalten. Gefragt wird
  nur, wenn auf diesem Gerät selbst etwas eingetragen wurde, das nie oben ankam. Hat dort jemand beendet und hier lief die
  Partie noch, wird nur das Ergebnis angeboten (eine beendete Partie wird für andere nicht wieder geöffnet). War sie hier
  beendet und dort läuft sie weiter, gibt es beide Wege.
- Vor dem Senden wird geprüft, ob oben noch der gemeinsame Stand steht (Inhalt, nicht Fassungsnummer). Sonst wird gefragt
  statt überschrieben.
- Live-Partien laufen nur über den Zettel, nicht zusätzlich über die Kontosicherung (20.12.).
- Titelbild der Serie geht verkleinert an alle Mitglieder (20.12., Jakob). Das Original bleibt auf dem Gerät der Leitung; ohne mitgeschicktes Bild (ältere Version) behält ein Mitglied sein eigenes.
- Testkonto mit E-Mail und Passwort statt anonymer Anmeldung (20.12., Jakob wollte kein zweites Apple-Konto): keine neue Servereinstellung, niemand kann sich ohne die Zugangsdaten anmelden, nichts davon im Code.
- Kniffel-Bonus (weitere Kniffel je 100) ist in beiden Sprachen aus, Schalter auf der Spielseite und in der Partie (21.12., Jakob: englische Partien
  liefen mit der Zeile, ohne sie zu nutzen, und hoben so die Schwellen der Auszeichnungen). Leere Zeilen früherer Partien entfallen.
- Kniffel „So wird gezählt“ als eigene, aufklappbare Spalte statt Text unter der Kategorie (21.12., Jakob). Ausdrücklich
  gewünscht, daher Ausnahme von der Regel „keine Erklär-Hinweise“; standardmäßig zu.
- Nur die Leitung ändert eine gemeinsame Serie (21.12., Jakob: „sauberer Flow“). Mitglieder spielen Duelle, ihre Partien
  kommen über den Server zur Leitung, die sie einträgt. Kein Ergebnis von Hand für Mitglieder, weil es nie ankäme.
- Zwei Partien für dasselbe Duell zählen nicht beide: die erste zählt vorläufig, die Leitung wählt (21.12., Jakob).
- Zurücknehmen eines Duell-Ergebnisses nur durch Leitung oder wer die Partie eingetragen hat (21.12., Jakob).
- Löschen nimmt eine Partie nicht aus ihrer Serie (21.12., Jakob). Aus der Serie nehmen ist eine eigene Frage beim Löschen:
  sofort als Leitung oder wer eingetragen hat, sonst als Anfrage an die Leitung (neue Tabelle `series_requests`,
  ohne Echtzeit, damit die Echtzeit-Anmeldung nicht an einer fehlenden Tabelle scheitert). Mehrfach-Löschen im Verlauf
  lässt Serienpartien in ihrer Serie.
- Eigene Spiele, die man bei anderen mitgespielt hat, kommen automatisch zu den eigenen Spielen (21.12., Jakob).
  Einmal-Partien ohne gespeicherte Vorlage nicht, gelöschte eigene Spiele kommen nicht wieder.
- Anmeldung ohne Apple mit Benutzername und Passwort statt des versteckten Test-Logins (22.12., Jakob). Versteckte
  Funktionen verbietet Apple (2.3.1). Kein Mailversand, deshalb kein „Passwort vergessen“; Code per E-Mail bleibt vorgemerkt.
- Freundeslink fest und für viele (22.12., Jakob): auch in Gruppen nutzbar, erneuerbar. Universal Links über ein eigenes
  Repo `jakob2-oss.github.io` statt eigener Domain, dazu ein QR-Scanner in der App.
- Qwixx speichert den ganzen Zettel als Bitmaske je Reihe (Feld `rotX` usw., Bit 11 das Schloss) neben der Zahl der
  Kreuze (27.12., Jakob: „setz das so um“). So rechnen Punkte, Bestenlisten und Abgleich unverändert. Nur das letzte
  Kreuz einer Reihe lässt sich wieder wegnehmen, alles andere geht über Rückgängig. Direkt eingetragene Punkte
  (Feld `pts`) gehen vor den Kreuzen.
- Liga „Gegner tauschen“ (23.12.): Nach dem Tausch werden die offenen Duelle der anderen Spieltage so neu verteilt, dass
  niemand an einem Tag zweimal spielt; jedes Duell bleibt möglichst auf seinem Tag. Ausgleich nur, wenn beide neuen
  Paarungen noch offen anstehen. War eine neue Paarung schon gespielt, wird sie eben ein Rückspiel.
- Qwixx-Zettel immer quer, per Drehung um 90 Grad wie der große Punkteverlauf (29.12., Jakob). Die App bleibt hochkant,
  keine neue Berechtigung, im Browser genauso. Die Summenzeile entfällt, weil Reihenpunkte und Summe schon sichtbar sind.
- Qwixx: Die letzte Zahl einer Reihe darf man auch mit weniger als fünf Kreuzen ankreuzen, dann ohne Schloss und ohne
  Schließen (29.12., Jakob, abweichend von der gedruckten Regel).
- Qwixx: Eine Reihe können mehrere gleichzeitig schließen (29.12., Jakob). Ohne Wurf-Reihenfolge in der App gilt: In
  einer von anderen geschlossenen Reihe ist nur noch die letzte Zahl frei, und nur mit fünf Kreuzen davor.
- Tier-Avatare sind Standard (1.1.2027, Jakob). Das Tier folgt fest aus der Spieler-ID, damit es auf jedem Gerät gleich
  bleibt, ohne Abgleich. Eine eigene Wahl bleibt am Spieler (`animal`) und geht nicht an Freunde; dort sieht man das
  Tier aus der ID oder das Profilbild. Der Seehund entfiel neben der Robbe, weil beide zu ähnlich aussahen.
- Turnier mit Teams (1.1.2027, Jakob): Teams gelten nur im Turnier (`bracket.teams`), keine eigenen Personen. Teams
  werden reihum gleich groß gebildet, ein übriger Spieler macht ein kleineres Team. Ein Team bekommt ein Tier aus
  seiner ID als Wappen.
- Eigene Zettel (2.1.2027, Jakob: „bei Qwixx hilfreich, seinen eigenen Zettel vor sich zu haben“): Der Server führt die
  Felder je Platz zusammen (`write_own_cells`), statt dass Geräte ganze Zettel austauschen. So kann niemand fremde Felder
  überschreiben, und zwei Handys tragen gleichzeitig ein, ohne „Zwei Stände“. Schreiben darf jede Person nur den Platz
  ihres Kontos; Gäste ohne Konto und das Beenden bleiben bei der Leitung. Geht ein eigenes Feld oben verloren (der ganze
  Zettel der Leitung kam dazwischen), schickt das Handy es von selbst wieder. Standard an für Kniffel und Qwixx, im
  Spielmenü abschaltbar, falls jemand ohne Handy am Tisch sitzt.
- Siegerseite (2.1.2027, Jakob): Otter-Spruch nur, wenn es etwas Besonderes gibt; Tier in der Szene nur, wenn es als
  Profilbild gewählt ist, nicht das automatische.
- Tier-Stil (2.1.2027, Jakob): Nach zwei verworfenen Entwürfen („Kindergartenzeichnungen“, „zu rund und überall
  gleich, das Spiel ist kein Kinderbuch“) gilt der mutige Stil aus `docs/tiere/`: eigene Silhouette je Tier, halbe
  Lider, erwachsene Palette. Erst nach Freigabe in die App übernehmen.
- Eigene Zettel, Übernahme (2.1.2027, nach Code-Prüfung): Die Leitung kann den Platz eines Freundes mit Konto antippen
  und hier übernehmen, ohne globalen Schalter. Gespeichert nur auf dem Gerät der Leitung; trägt der Freund trotzdem
  weiter ein, gewinnt die jüngere Eingabe, weil unveränderte eigene Felder beim Spiegeln dem Stand oben folgen.
