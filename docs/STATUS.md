# Status

Wird am Ende jeder Arbeitseinheit aktualisiert. Stand: 23.12.2026 (Version 1.0.0 im App Store, Deutsch und Englisch)

## Für das nächste Update: Version 1.1.0 (nach 1.0.0)
- **Eigene Zettel bei Kniffel und Qwixx (2.1.2027, Jakob):** In Live-Partien führt jede Person mit Konto ihren Zettel auf
  dem eigenen Handy, die Leitung trägt sich selbst und Gäste ohne Konto ein und beendet. Im Spielmenü abschaltbar.
  Migration 014 (`write_own_cells`, mit Prüfung fremder Eintrags-IDs) ist auf dem Server eingespielt (2.1.2027, über die Verwaltungs-Schnittstelle, Rechte geprüft: nur angemeldete Konten).
  Mit zwei Handys in TestFlight prüfen: gleichzeitig eintragen, offline eintragen, Beenden bei der Leitung.
- **Neuer Tier-Stil festgelegt, noch nicht umgesetzt (2.1.2027, Jakob: „merke dir diesen Stil, implementiere ihn
  noch nicht“):** Entwurf mit 12 Tieren in `docs/tiere/` (Bogen hell und dunkel, Zeichenskript). Noch offen im Entwurf:
  Schwanzspitze Fuchs, Knie Flamingo, Haiflosse mittig. Danach alle Tiere in diesem Stil, in Runden von 12 mit Bogen.
  Die Tiere in der App sind bis dahin noch die alten.
- **Eigene Zettel, Übernahme je Platz (2.1.2027):** Tippt die Leitung den Platz eines Freundes an, der selbst einträgt,
  kommt „Lena trägt selbst ein“ mit „Hier eintragen“ (etwa wenn Lena ohne Handy am Tisch sitzt). Gilt nur auf diesem
  Gerät und für diese Partie. Noch offen aus dem Vorschlag: fremd geführte Spalten gedimmt zeigen, „Selbst eintragen“
  am eigenen Spaltenkopf. Phase 10 bleibt zentral (Jakob).
- **Siegerseite neu (2.1.2027, Jakob):** Szene kleiner, Sieger als erste, hervorgehobene Zeile der Rangliste statt
  Punkte neben dem Titel, die übrigen Plätze als Liste statt Treppchen. Der Otter spricht nur bei Besonderem (knapp, Kantersieg, Neuigkeit in der Serie), dann als Sprechblase.
  Die Tier-Figur als Sieger in der Szene ist vorbereitet, aber bis zum neuen Tier-Stil ausgeblendet (`SHOW_ANIMAL`), dort steht die Spielfigur. „Speichern“ heißt „Fertig“, Serie und „Oina no?“ bleiben.
- **Tier-Avatare (1.1.2027, Jakob: „mindestens 50 passende Tiere“):** 67 Tiere in `src/ui/animals.ts`, flach und
  geometrisch, je zwei bis drei Töne, Accessoire in der Spielerfarbe. Standard für jeden Spieler ohne Foto, fest aus
  der ID. In „Bearbeiten“ wählbar, dort auch zurück zum Anfangsbuchstaben. Fotos und Profilbilder von Freunden gehen vor.
- **Turnier als Teams (1.1.2027, Jakob):** „Als Teams antreten“ beim Anlegen, Teamgröße, neu mischen oder von Hand
  einteilen. Teams spielen wie Spieler, jede Partie ist eine Teampartie, Titel und Platz zählen für alle Mitglieder.
- **Qwixx ganz in der App (27.12., Jakob):** Stufe 1 umgesetzt, Entwurf mit Bildern in `docs/qwixx/`.
  - „Ganzer Zettel“ ist Standard und liegt immer quer (29.12., Jakob). Hochkant gehalten ist er um 90 Grad gedreht,
    man dreht das Handy. Vier Reihen mit Schloss, Kreuze nur nach rechts, Übersprungenes verblasst.
  - Die letzte Zahl (12 bzw. 2) lässt sich immer ankreuzen. Erst ab fünf Kreuzen davor kommt das Schloss dazu und
    die Reihe ist für alle zu (29.12., Jakob).
  - Gleichzeitig schließen (29.12., Jakob): Hat jemand eine Reihe geschlossen, darf ein anderer sie mit der letzten
    Zahl mitschließen, wenn er dort fünf Kreuze hat. Die Reihe zeigt dann „Geschlossen von Anna und Ben“.
  - Fehlwürfe und Rückgängig unten, Punkte je Reihe links, Summe in der Leiste. Leiste oben zum Wechseln, dazu Wischen.
    Der gezeigte Spieler ist in der Leiste in seiner Farbe gefüllt, der Zettel in dieser Farbe hinterlegt. Wechsel
    ohne Zwischenstopp (vorher sprang die Leiste beim weichen Blättern kurz über andere Spieler).
  - Vierter Fehlwurf oder zwei geschlossene Reihen: „Auswerten“.
  - „Nur Endstand“ auf der Spielseite: Kreuze zählen wie bisher oder „Punkte“ direkt eintippen (Feld `pts`).
  - Logik in `src/game/qwixx.ts` mit Tests, Klicktests in `core` und `games`.
  - **Offen, Stufe 2:** jeder kreuzt auf dem eigenen Handy. Braucht eine Migration (Einträge des eigenen Platzes
    darf dessen Konto schreiben) und Jakobs Freigabe. Bis dahin trägt ein Handy alle Zettel, andere sehen live zu.
- **Prüfrunde 23.12. (Jakob offline):** Regeltexte aller 17 Spiele durchgesehen, passen. Chic: „einen Deckel“ steht jetzt
  ausdrücklich in den Regeln (jedes Antippen bewegte schon immer genau einen). Neu ein Zufallstest
  (`src/game/bracket.fuzz.test.ts`): 600 Turniere aller Formen und 300 Ligen komplett durchgespielt. Er fand zwei Fehler:
  **Liga „Gegner tauschen“** ließ ab 5 Spielern fast immer jemanden an einem späteren Spieltag doppelt spielen, nach dem
  Verlegen war sogar ein Tausch mit sich selbst möglich. Jetzt werden die späteren offenen Duelle neu auf die Spieltage
  verteilt. **Turnier mit Gruppen und Duellen:** Tausch zwischen Gruppen ließ die Duelle beim alten Namen, die Gruppe
  ließ sich nicht fertigspielen. Startseite nennt bei laufenden Partien die nächste Runde („Runde 3 mit …“ wie der
  Knopf, vorher die letzte). Großer Punkteverlauf und Serienbanner mit iPhone-Rändern geprüft. Live mit drei
  Wegwerfkonten gegen den Server: Benutzername-Konto, Freundescode (derselbe feste Code für zwei Personen), gemeinsame
  Partie live beim Freund, Verlauf, Serie beim Mitglied. Konten und ihre Partien danach gelöscht.
- **Anmeldung mit Benutzername (22.12., Jakob):** „Mit Benutzername anmelden“ unter dem Apple-Knopf, Konto anlegen,
  „Passwort ändern“. Ersetzt den versteckten Test-Login (Apple-Regel 2.3.1). Mit dem Server geprüft.
- **Freunde per Link (22.12., Jakob):** fester Freundeslink für viele (auch Gruppen), „Neuen Link erstellen“, Einladungsseite
  mit Code und „Oina no? laden“, Universal Links direkt in die App, QR-Scanner in der App. Freundesbilder kommen beim
  Zurückkehren in die App an. Migration 013 ist auf dem Server. **Offen:** Repo `jakob2-oss.github.io` mit der Apple-Datei,
  bei Apple „Associated Domains“ für `de.oinano.app` einschalten, auf dem iPhone prüfen.
- **Serien mit mehreren Konten (21.12., Jakob, „1 vs. 1“ kam von Gaven nicht an):** Ursache: Nach einem Neustart wusste
  ein Gerät nicht mehr, wem eine Serie gehört. Gaven galt dann als Leitung, seine Ergebnisse blieben auf seinem Handy,
  Partien gingen ohne Serie raus. Jetzt holt jedes Abholen zuerst die Leitung aller Serien. Mitglieder sehen den Stand
  der Leitung, spielen Duelle, tragen aber nichts von Hand ein. Zwei Partien für ein Duell: die Leitung wählt.
  Zurücknehmen nur Leitung oder wer eingetragen hat. Einzelheiten in `docs/ARCHITEKTUR.md`, „Serien mit mehreren Konten“.
- **Löschen und Serie (21.12., Jakob):** Gelöschte Serienpartien bleiben in ihrer Serie. Beim Löschen kommt die Frage
  „Auch aus … nehmen?“: als Leitung oder wer eingetragen hat sofort, sonst als Anfrage an die Leitung (oben auf der
  Serienseite: Entfernen oder Behalten). Migration `012_serien_anfragen.sql` ist auf dem
  Server (22.12.).
- **Freund entfernen (21.12.):** im Freundesprofil ganz unten, gilt für beide.
- **Eigene Spiele von Mitspielern (21.12., Jakob):** Spielt man ein eigenes Spiel eines Freundes mit, steht es danach
  bei den eigenen Spielen. Einmal-Partien ohne gespeicherte Vorlage nicht.
- **Cambio 20.12. und High Low Jack 19.12. wieder falsch (21.12.):** Die von Hand eingefügte letzte Runde war wieder
  weg: Jakobs Handy hatte die Einträge ohne gültige Runde und `repushOwn` (lief nach dem Zurücksetzen erneut) hat sie
  gelöscht bzw. auf Runde 1 verschoben. Server neu korrigiert (Cambio 46, 55, 66, 93; High Low Jack Simon 6, Jakob 4,
  Holly 2). Code: Einträge ohne Runde kommen in ihre Zeile (`rehomeOrphans`, beim Holen), `repushOwn` löscht nur noch
  wirklich gelöschte Einträge.
- **Kniffel: So wird gezählt (21.12., Jakob):** Fragezeichen oben links neben einem kleinen schrägen Würfel klappt eine
  eigene Spalte rechts neben den Kategorien auf, Wortlaut der gedruckten Blöcke (deutsch „nur Einser zählen“, englisch
  Milton Bradley „Count and add only aces“). Gemerkt auf dem Gerät (`pz:howto`).
- **Kniffel: Kniffel-Bonus nur auf Wunsch (21.12., Jakob):** Die Zeile „Kniffel-Bonus“ (englisch „Yahtzee Bonus“, je 100)
  gibt es in beiden Sprachen nur noch per Schalter auf der Spielseite (`params.xk`) oder im Blatt „Kategorien“ der Partie.
  Frühere Partien: leere Bonus-Zeilen werden beim Start einmal entfernt, die Kennzahlen neu gerechnet (Version 4),
  damit gelten wieder die Schwellen ohne Bonus (Simons 317 ist Würfelkönig statt Glückswürfel).
- **Kniffel bei Freunden ohne Bonus (21.12., gefunden bei Simon):** Beendete Kniffel-Partien kamen ohne Kategorien an,
  dadurch fehlten oben die 35 Bonuspunkte (Simon 282 statt 317, Jakob 273 statt 308). Kategorien kommen jetzt aus der
  Vorlage der Partie, alles wird einmal neu geholt und das Endergebnis neu gerechnet.
- **Kontosicherung ohne Endergebnisse (21.12.):** Nachträglich gerechnete Ergebnisse trugen den alten Zeitpunkt der Partie
  und wurden darum nie hochgeladen (Simons Sicherung hatte kein einziges gültiges Ergebnis). Jetzt mit Zeitstempel von jetzt.
- **Server von Hand korrigiert (21.12.):** Cambio 20.12. und High Low Jack 19.12. hatten je eine Runde verloren
  (zwei Runden auf derselben Nummer, alte Version). Fehlende Runde als letzte Runde eingetragen, Stand wie auf Jakobs Handy.
  Auf Jakobs Handy fehlt die Zeile noch auf dem Zettel (Punkte ohne Runde), Endstand stimmt.
- **Offen:** lokal gelöschte Partien bleiben nach dem Teilen unsichtbar (Lösch-Markierung bleibt beim Zusammenführen
  stehen).
- **Freund eines früheren Kontos löschbar (20.12., Jakob):** Nach dem Wechsel aufs Testkonto ließ sich Simon nicht löschen.
  Gesperrt ist ein Spieler mit Konto jetzt nur, solange er mit dem angemeldeten Konto befreundet ist.
- **Testkonto für das zweite Handy (20.12., Jakob):** fünfmal auf „Konto“ tippen, dann Anmeldung mit E-Mail und Passwort.
  Das Konto legt Jakob im Supabase-Dashboard an (Authentication, Users, Add user, Auto Confirm User).
- **Titelbild der Serie für Freunde (20.12., Jakob):** Die Leitung schickt das Titelbild verkleinert mit
  (`shrinkPhoto`: höchstens 780 breit, JPEG, unter 200 000 Zeichen, sonst schmaler; Feld `sharedBanner` in `settings.event`).
  Mitglieder übernehmen es, Ausschnitt-Daten bleiben bei der Leitung. Eine Serie geht nur neu raus, wenn sie sich ändert
  (Merker `seriesSent:<id>` übersteht Neustarts), damit nicht bei jedem Start das Bild mitgeht.
- **Abgleich repariert (20.12., Simon sah falsche Spielstände):** Ein Eintrag ohne gültige Runde landete in Runde 0,
  stieß dort auf den echten (ein Feld je Platz und Runde), und das ganze Paket von 200 Einträgen scheiterte und wurde
  nach 5 Versuchen verworfen. So fehlten auf dem Server 117 von 661 Einträgen über alle Spiele, und Simon holte Partien
  nur zum Teil. Jetzt: solche Einträge gehen nicht mehr mit, abgelehnte werden einzeln nachgesendet (`syncOnce`),
  ein Konflikt am selben Feld löscht den alten Server-Eintrag, nach den Einträgen wird die Partie angestoßen
  (Warteschlange `touch`, Server-Zeit), damit andere Geräte sie ganz neu holen. Einmalig: eigene Partien und Partien
  eigener gemeinsamer Serien neu senden (`repushOwn`, Merker `pushedAll:1`), alle Partien neu holen (`pulledAll:2`).
  Kommt eine fertige Partie vollständiger an, wird ihr Endergebnis neu gerechnet (`resettle`).
  Empfangene Runden mit gleicher Nummer werden nicht mehr doppelt angelegt.
- **Serie „läuft“ geht mit (20.12.):** `active` wird übertragen, die Serie steht bei Freunden oben bei den laufenden.
- **Freundesprofil (20.12.):** Ohne Spiel- oder Serienfilter zeigen Leistung, Siege, Ø Platz, „Gespielt“ und Form die
  Werte des Freundes aus allen seinen Partien (profile_stats). Siege und Partien stecken in der Spalte `klass`.
- **Zwei Stände (20.12., Jakob):** Laufen zwei Stände derselben Partie auseinander (offline weitergemacht, während jemand
  übernommen hat, Senden abgelehnt, zwei eigene Geräte, eine Seite schon beendet), fragt die App mit dem Blatt „Zwei Stände“.
  Beide Zettel lassen sich vorher ansehen, Abweichungen sind farbig. Wahl: anderen Stand übernehmen oder eigenen behalten.
  Hat dort jemand beendet, wird das Ergebnis übernommen. Unterwegs behoben: Status wurde still überschrieben, zwei eigene
  Geräte schickten sich endlos denselben Stand, Werte gingen verloren, wenn eine Partie vor ihren Plätzen ankam,
  die Kontosicherung mischte Live-Partien, erster Eintrag nach „Weiter eintragen“ konnte überschrieben werden.
  Live-Tests: sieben Reihen, 131 Prüfungen bestanden (neu lv6 und lv7 mit allen Fällen).
- **Live-Partie spiegelt den ganzen Zettel (20.12., Jakob: „sehr robust“):** Wer einträgt, schickt den kompletten Stand
  als ein Stück (`games.settings.sheet`), alle anderen spiegeln ihn genau. Schneller Weg bei Realtime (etwa 2 s statt bis 17 s),
  frisches Holen beim Übernehmen, nie Zurückspiegeln älterer Antworten, Verwerfen ohne Wiederauferstehen.
  Live-Tests: 83 Prüfungen in fünf Reihen bestanden, Cambio-Nachbau mit zwei Funklöchern 19 von 19.
- **Cambio-Partie Jakob und Simon (20.12.):** In der alten TestFlight-Version kam nach Runde 1 nichts mehr an
  (Server hatte nur Runde 1). Ursache: doppelte Runden beim Gastgeber, der Server lehnte ein Feld ab, und damit blieb jede
  weitere Sendung hängen. Mit dem Nachbau (gleiche Vorlage, 12 Runden, Übernahmen, ältere Werte ändern) nachgestellt:
  alte Version bleibt nach Runde 1 stehen, neue Version 17 von 17. Behoben schon mit den Live-Korrekturen vom 19.12.
- **Große Testreihe mit Live-Konten (20.12., Jakob):** vier Testkonten, fünf Browser, 63 Prüfungen bestanden.
  Behoben: Kennzahlen kamen seit der Version mit Auszeichnungen bei niemandem mehr an (Server lehnte das Paket ab,
  darum fehlten Simons Awards). Neuer Freund erschien bei dem, der den Code zeigt, erst nach Neustart. Partie, die jemand
  anderes beendet, landete nicht in der Serie. Abholen von vor einer Übernahme setzte die Leiste zurück.
  Serien mit älterer ID: Partie kam beim Gastgeber ohne Serie zurück. „Auswählen“ im Verlauf ist ein Knopf.
- **Live-Partien echt getestet (19.12. nachts, Jakob):** Drei Testkonten, drei Browser gegen Supabase: 36 Prüfungen bestanden
  (Grundablauf, Sonderfälle, Mitspielen per QR). Gefunden und behoben: eigener Platz ging ohne Konto raus (Freunde bekamen
  den Gastgeber als lokalen Spieler), doppelte Runden und Felder beim Gastgeber, offline Eingetragenes blieb nach Übernahme
  abweichend, „Beenden“ nach Übernahme kam nicht an, Verwerfen blieb auf dem Server, Eintragende nach Neuladen unbekannt.
  Neue Doku `docs/ARCHITEKTUR.md` (Gerät, Server, Abgleich, Live-Partie, Spieler zuordnen), wird bei jeder Änderung angepasst.
- **Kniffel-Auszeichnungen (19.12., Jakob):** Extra-Kniffel zählen je Partie nur, wenn das Feld auch genutzt wurde
  (`EXTRA_VERSION` 3 rechnet alles neu). Freundesprofil: Server-Kennzahlen nur, wenn sie nicht weniger Klassenpunkte ergeben als
  die Partien im Gerät (Simons Serverstand kam von einer älteren App ohne Auszeichnungen).
- **Rekorde aufklappbar (19.12., Jakob):** Auf der Spielseite zeigt ein Rekord beim Antippen die ersten fünf mit Datum (`gameRecordTop`); eine Zeile öffnet die Partie. Kachel „Eigene Spiele“ / „Own games“.
- **Zusammenführen (19.12., Jakob):** Bearbeiten-Seite eines lokalen Spielers: „Mit anderem Spieler zusammenführen“.
  Zur Wahl stehen lokale Spieler, die nie mit ihm in einer Partie saßen (auch „Das bin ich“). Partien, Eingaben, Ergebnisse,
  Serien und Strichlisten zeigen danach auf den Bleibenden (`repo.mergePlayers`, nutzt `mergeDuplicates` über `mergedIntoId`,
  so ziehen andere Geräte über die Kontosicherung nach). Titelbild der Serienübersicht bleibt ohne Übergang (bestätigt).
- **Nachschlag (19.12. nachts):** Startseite: Spielkarten fliegen beim Aufklappen einzeln vom Stapel an ihren Platz
  (Web Animations in `TilePanel`, aus bei reduzierter Bewegung), Favoriten tragen ein Herz in der Ecke.
  Serie: Auszeichnung antippen zeigt die ersten fünf (`seriesAwardTop`). Wizard: Rekord „Beste Ansagen“ (Quote einer Partie).
  Großes Verlaufsdiagramm liegt im Hochformat quer (`.race-big.turned`).
  Spieler der Serie als Kartenfächer (Jakob), fächert sich beim Öffnen auf; ab 9 Leuten zwei Fächer übereinander.
- **Große Rückmeldeliste (19.12. abends):**
  Turnier ohne Rote Laterne, „Fortsetzen“ als Zeile unten. Spielerseite mit „Serien und Turniere“ (Platz je Serie, Spielplan, Turnier)
  und „Lieblingsspiele“ nach Partien. Spieleseite: Beispiele ohne Punkte, keine „Längste Partie“ bei fester Rundenzahl.
  Startseite: immer nur eine Kachel offen (Klicktests mit `pz:tiles="all"` bleiben mehrfach offen, Merker `pz:tiles-multi`).
  Verlauf mit Filter (Spiel, Person), Auswählen und Löschen, Papierkorb „Gelöscht“ zum Zurückholen (`restoreGame`).
  Einstellungen: E-Mail des Kontos und „Abgeglichen heute um …“ (`oinano.lastSync`).
  Serien: Plus oben, Bildkarten, Titelbild bis unter die Statusleiste, Titelseiten mit Spiel-Geschichten (Rekord, Bestwert, Ergebnis),
  weiche Verlaufskurven, Abschlussbild zum Teilen (`seriesArt.ts`). Englisch: „By game“ statt doppeltem „Games“.
- **Abmelde-Fehler behoben (19.12.):** Ohne Netz und mit abgelaufenem Zugang galt man als abgemeldet (`getSession` liefert dann
  keine Sitzung). Jetzt zählt die gespeicherte Sitzung (`sessionUser` in `account.ts`). Server zeigte Jakobs Sitzungen alle gültig.
- **Varianten entschieden (19.12., Jakob):** Startseiten-Listen als Kärtchen, Spieler in der Serie als Spielkarten
  (runder Tisch war zu groß; als Alternativen gezeigt: Kartenfächer, schmaler Tisch), Auszeichnungen als Leiste zum Wischen.
  Titelseiten stehen in der Serie jetzt unten. Teilen-Symbol oben: bei beendeter Serie Auswahl „Abschlussbild“ oder „Datei exportieren“.
  Profilkopf: Name über die volle Breite, Rang und Auszeichnungen darunter. Titelbild der Übersicht: ohne Übergang (noch nicht bestätigt).
  Lokale Spieler mit anderem Namen auf zwei Geräten: Vorschlag „Zusammenführen“ mit gemerktem Zweitnamen.
- **Freundesprofil wie jede Spielerseite (19.12.):** `FriendBody`, `useFriendStats` und der offene Vergleich sind weg;
  Rivale ist bei Freunden zuerst „ich“. Plus oben auf der Spielerseite wie im Verlauf (`page-add`, weiß im Dunkeln).
- **Beispiel mit Freunden (19.12.):** Schalter in den Einstellungen unter „Vorschau“. Eigene Datenbank `oinano-beispiel`,
  die echten Daten bleiben unberührt; nichts geht an den Server (auch keine Statistik). Inhalt aus `src/demo/beispiel.json`,
  erzeugt mit der echten Spiel-Logik: `npx vite-node scripts/beispiel.ts` (Alex mit Lena, Tom, Mia als Freunde,
  vier lokale Spieler, 67 Partien, offener Spieleabend, beendetes Hüttenwochenende, fertiges Turnier mit Podest,
  Uno-Spielplan, laufendes Rommé, das Lena einträgt, Strichliste). Beim Laden rücken alle Daten auf heute vor.
- **Turniere von vorne bis hinten (19.12.):** Anlegen in einem Zug: Neue Serie mit Art Turnier, „Weiter“ führt zu
  Spielweise und Auslosung (`TournamentPlan`), „Turnier starten“ legt Serie und Baum zusammen an.
  Spielwahl kurz (`GameChoice`: die fünf meistgespielten, Rest hinter „Alle Spiele“), auch im Tisch-Blatt.
  Sieger von Hand als Kacheln mit Avatar. Laufend: unter dem Namen die aktuelle Runde, der Baum springt dorthin,
  Auszeichnungen erst am Ende. Abschluss: Banner „TURNIERSIEG“, Podest für die ersten drei (`#tn-champ`), darunter Endstand,
  Auszeichnungen und Turnierbaum; kein „Fortsetzen“ und kein doppelter Siegertext mehr.
- **Rückmeldung zur TestFlight-Version (18.12.), umgesetzt:** Zahnrad und Suche wieder oben rechts im Banner
  (CSS `#open-settings{position:relative}` entfernt). Spielerauswahl zählt nur noch „n“ statt „x von n“.
  Neue Serie: eigener Bildschirm `NewSeries.tsx` mit Name, Bild (Motiv oder Foto), Spielern als Kacheln (`PickCards`)
  und Art (Serie, Jeder gegen jeden, Turnier). Gewählte Spieler stehen in `GameEvent.members` und gleich auf der Serienseite;
  bei Jeder gegen jeden steht der Spielplan sofort, beim Turnier sind sie im Setup vorausgewählt.
  Turnier- und Spielplan-Auswahl nutzen jetzt auch die Kacheln.
  Freunde (Spieler mit Konto) lassen sich nicht mehr umbenennen, färben, mit Foto versehen, löschen, verknüpfen oder übertragen;
  Name, Farbe und Foto kommen aus ihrem eigenen Profil. Übertragen geht nur mit Netz.
- **Konto und Freunde kommen schon in 1.1 (18.12., Jakobs Entscheidung):** PR #72 ist gemergt, Version zurück auf 1.1.0.
  Community ist in den echten Builds an (`VITE_COMMUNITY=1` in `deploy.yml`, Häkchen in `ios.yml` steht jetzt auf an).
  Konto löschen widerruft in der iPhone-App die Apple-Anmeldung (Edge Function `supabase/functions/delete-account`, auf dem Server aktiv).
  Datenschutzseiten Deutsch und Englisch neu, Angaben für „App-Datenschutz“ und Hinweise für die Prüfung in `docs/APPSTORE.md`.
  **Offen bei Jakob:** Secret `APPLE_PRIVATE_KEY` (Inhalt der .p8-Datei) in Supabase unter Edge Functions, Secrets eintragen.
  Verantwortlicher steht seit 22.12. in der Datenschutzseite. App-Datenschutz in App Store Connect ändern.
  Erledigt: Apple-Schlüssel in Supabase (geprüft), TestFlight-Build 1.1.0 vom `main` erfolgreich (18.12.).
- **Widgets statt Listen (19.12.):** Spielerauswahl als Kacheln mit Platznummer, ich zuerst mit „Ich“, die häufigsten Mitspieler vorn,
  der Rest hinter „+n“. Spielerseite bleibt eine Liste, oben Filter Alle, Freunde, Lokal. Keine Pfeile mehr, zugeklappte Gruppen sind Kacheln.
  Statt des App-Store-Punkts zeigt ein kleiner Punkt am Zahnrad und neben dem Spielnamen, dass noch etwas abgeglichen wird
  (`src/sync/syncState.ts`, `SyncDot.tsx`); der Hinweis „Update auf X“ steht weiter neben der Version.
- **Kontosicherung (18.12. nachts):** Schalter „Alles mit meinem Konto sichern“ in den Kontoeinstellungen, ab Werk an.
  Alle Daten des Geräts gehen in `public.user_backup` (Migration 011, auf dem Server), jedes iPhone mit demselben Konto hat denselben Stand.
  Doppelte Spieler (ich, Freund mit Konto, lokaler Spieler mit gleichem Namen) werden zusammengeführt, der ältere bleibt.
  Ausschalten löscht die Sicherung vom Server. Code in `src/sync/backup.ts`, mit zwei Geräten geprüft. Datenschutzseiten angepasst.
- **Nachts (18.12.):** gleiche Titelseiten auf beiden Geräten, Update-Hinweis in der iPhone-App, aufklappbare Spielerauswahl.
- **Freundesseite und sofortiges Beenden (18.12. spät):** Freundesseite ist das Spielerprofil mit Statistik vom Server und „Vergleich“ mit mir,
  Spieler-Tab als eine Liste mit Handy-Zeichen für lokale Spieler. Beenden geht sofort an alle (vorher nie), Sofort-Änderungen
  funktionieren wieder (Migration 010). Migrationen 009 und 010 sind auf dem Server. Mit zwei Geräten geprüft.
- **Freund bekommt alles (18.12. abends):** alle Partien gemeinsamer Serien, einmal alles neu holen, Profilbild für Freunde
  (Migration 008 auf dem Server), Einladungsseite `einladung.html` mit „In der App öffnen“ (`oinano://`, braucht neuen iPhone-Build).
  Mit zwei Geräten geprüft: 8 von 8 Partien, Serie mit 7 Partien, Profilbild sichtbar. Details in `docs/ENTSCHEIDUNGEN.md`.
  **Offen bei Jakob:** App-Datenschutz zusätzlich „Fotos oder Videos“ (Profilbild) angeben.
- **Nach TestFlight 11 (18.12.):** Knöpfe auf dem Serien-Titelbild sitzen direkt unter der Statusleiste (Abstand war doppelt).
  Hier gelöschte Partien und Serien kommen beim erneuten Einlesen zurück (`applyImport` mit `gone`), vorher hieß es „Nichts Neues dabei“.
  Pechvogel: wenigste Siege, dann meiste Partien, ab Mindestzahl; Zahl und Zusatz brechen in der Karte um.
  Das Titelbild einer Serie reist beim Teilen mit (fertiger Ausschnitt, kein Original). Alle Partien ansehen: Serienseite „Partien“ (aufklappbar, nach Tag),
  Profil „Ältere Partien“ unter den letzten acht, Spielseiten „Partien“ dieses Spiels (aufklappbar, nach Monat; `src/ui/GameList.tsx`).
- **App bleibt am Rand stehen (16.12.):** der Rahmen der iPhone-App federt nicht mehr über den Rand (`ios.scrollEnabled: false` in `capacitor.config.ts`),
  Listen und Blätter federn nur in sich selbst nach (`overscroll-behavior` am Ende von `app.css`). Kopfleiste und Leiste unten bleiben dabei stehen. Die Startseite federt gar nicht, weil dort Banner und Inhalt zusammen scrollen. Startseite lässt sich auch seitlich nicht mehr verschieben (Illustration ragte 6 Pixel über den Rand, jetzt abgeschnitten). Keine Scrollbalken mehr (`scrollbar-width`, `::-webkit-scrollbar`).
  In TestFlight prüfen: Eingabefelder weiter unten (Spielername, Feedback) bleiben über der Tastatur sichtbar.
- **Titelseite und Otter für Gruppenrunden (17.12.):** Duelle und „Dauerduell“ nur noch aus Partien mit genau zwei Leuten (`isDuel` in `rivals.ts`).
  Neu `src/game/seriesNews.ts`: Meldungen aus der Gesamttabelle einer Serie (neue Spitze, Auftakt, Spitze verteidigt, geteilte Spitze, Kopf an Kopf, Vorsprung,
  Kletterer, Absturz, Stammplatz, erster Seriensieg, noch ohne Sieg, Seriensieg). Jeder Abend einer Serie bekommt die Sportseite mit Tabelle.
  Ohne Serie neu: Dauersieger (Abendsieger mehrere Abende in Folge) und Stammplatz. Auf der Siegerseite spricht der Otter große Serien-Neuigkeiten selbst aus,
  kleinere stehen darunter mit dem Seriennamen; das Dauerduell erscheint nur noch bei Zweier-Partien ohne Serie.
- **Serien (17.12.):** Eine Partie kann zu mehreren Serien gehören (Serienauswahl auf der Siegerseite und im Verlauf mit Mehrfachwahl; `alsoIn` an der Partie, `inEvent`/`eventsOf` in `stats.ts`).
  Serie mit Spielplan bleibt eine offene Serie: Tabelle, Spiele und Partien aller Partien wie sonst, die Duelle stehen darunter mit eigener „Tabelle der Duelle“; Platzpunkte auch dort einstellbar.
  Duelle zeigen den Sieger deutlich: grün hinterlegt mit Krone, Ergebnis 1:0 in der Mitte. Allrounder zeigt „3 von 5 Spielen“.
- **Serienseite (17.12.):** Titelbild über die volle Breite wie auf der Spielseite, Zurück und Zahnrad liegen darauf. Titelseiten zugeklappt (antippen öffnet).
  Neu: Verlauf (anfangs Platzpunkte als laufende Summe je Partie) unter der Tabelle, beim Turnier unter dem Endstand (`seriesRace`, `RaceLines`).
  Neues Siegerbild für Serie und Turnier: Profilbild oder Anfangsbuchstabe mit Krone vor flachen Formen (`seriesChampScene`).
  Pechvogel zählt jetzt Partien ohne Sieg; Siege in Folge brechen ab, wenn jemand bei einer Partie fehlt.
- **Liga überwiegend von Hand entschieden:** keine Titelseite und keine Stars aus den App-Partien (`mostlyByHand`).
- **Feedback-Knopf entfernt**, kommt mit der Community zurück.
- **Klassen und Spiel-Auszeichnungen (17.12.):** zehn Klassen und Bronze, Silber, Gold je Spiel im Profil, Pech in zwei Stufen, Chic „Eiskalt“ (`docs/STUFEN.md`).
  Kennzahlen je Ergebnis neu in `src/game/extras.ts`, ältere Partien werden beim Start einmal nachgerechnet. Titel nach Zahl der Siege entfallen.
  Rekord „Am schnellsten auf 500“ für Uno und Binokel mit Ziel.
- **Leistungsdiagramme:** 0×, 1× und 2× ganz leicht vorgezeichnet (Profil „Letzte 5“ und Serienverlauf nach Leistung), Beschriftung links.
- **Verlauf (Serie, Siegerseite):** ab drei Leuten Personen per Knopf unter dem Bild aus- und einblenden, die Achse passt sich an; Knopf oben rechts öffnet das Bild groß über den ganzen Bildschirm.
- **Auszeichnungen nur oben rechts im Profil:** die drei besten, Antippen öffnet alle je Spiel. Gold ist ein eigenes Abzeichen je Spiel (`emblems.ts`). Stammgast gestrichen, die Liste unten im Profil entfällt. Silber und Bronze in derselben Form, Pech als graue Wolke (Pechsträhne) und Rabe im Flug (Unglücksrabe, früher Dauerpech).
- **Eigene Stufennamen je Spiel** (`OWN` in `awards.ts`), Klassen 1 und 2 heißen Rookie und Spieler. Punkteraster aus Hintergrund und Siegerbild wieder entfernt. Diagramme lassen sich nicht mehr markieren oder kopieren.
- **Klasse im Profil:** nur die Punkte, der Ring zeigt den Weg zur nächsten Klasse.
- **Siegerbild:** Bild und Band „Seriensieg“ höher, unten mehr Luft.
- **Liga-Duelle:** Sieger nur grün hinterlegt, die Krone hat nur der Tabellenführer.
- **Verlauf in der Serie** folgt der Tabellenwertung (Leistung, Platzpunkte, Schnitt, Quote).
- **Formen ruhiger:** Hintergrund mit wenigen großen Formen, einem großen Spielmotiv statt verstreuter Sticker; Siegerbild ohne Konfetti, mit Lichthof.
- **Teilen (18.12.):** im Verlauf an der Partie und oben in der Serie ein Knopf zum Senden als Datei `.oinano`. Öffnen der Datei zeigt eine Vorschau
  („3 Partien, davon 1 neu“) mit Zuordnung der Spieler, dann „Übernehmen“. Nachschicken bringt nur Neues. Am Rechner über Einstellungen, Sicherung laden.
  Auf dem iPhone braucht es einen neuen Build (Dateityp in `Info.plist`, Plugin `@capacitor/app`); dort in TestFlight prüfen, ob WhatsApp und AirDrop die Datei mit Oina no? öffnen.
- **Fotos zuschneiden (18.12.):** Nach dem Auswählen eines Fotos öffnet sich „Ausschnitt“ im Format der App: rund fürs Profilbild, breit (1170 × 840) für Serien-Banner und Bilder eigener Spiele. Verschieben mit dem Finger, Vergrößern mit zwei Fingern oder dem Regler. Das Original bleibt gespeichert, „Ausschnitt“ ändert ihn später. Banner waren vorher auf 390 : 150 zugeschnitten und wirkten im hohen Kopfbild der Serie stark vergrößert.
  Geteilte Partien und Serien nehmen keine Fotos mit (auch nicht aus Banner und Aussehen).
- **Verlauf:** Plus oben rechts liest geteilte Partien und Serien ein (auch Sicherungen).
- **Empfangen einer Serie:** Die Serie zählt als neu, auch wenn ihre Partien schon da sind („Neue Serie, alle 12 Partien schon da“); sie kommt im Zustand des Absenders an (laufend oder beendet).
- **Auszeichnungen:** Im Blatt oben nur die erreichten, auch Pech; „Noch offen“ klappt die übrigen auf. Pech erscheint oben rechts im Profil, wenn weniger als drei andere Auszeichnungen da sind.
- Neuerungen-Text: „Die App bleibt beim Wischen über den Rand ruhiger stehen.“ / „The app stays put when you swipe past the edge.“

## Version 1.2: Konto und gemeinsam spielen (in Planung)
- **Stand 18.12.:** Konzept und Entwürfe in `docs/KONTO.md` und `docs/konto/`. Datenbank im Supabase-Projekt „Oinano“ angelegt
  (`supabase/migrations/`), Zugriffsregeln mit Testkonten geprüft (`supabase/tests/regeln.sql`, 28 Fälle bestanden). App noch nicht umgebaut.
- **Code (18.12. nachts):** `src/sync/` mit Schalter, Warteschlange, Senden und Holen, Umrechnung der Partien, Konto und Einladungen, Kennzahlen; dazu Spieler-Tab mit Umschalter Freunde und Lokal und Blatt „Freund hinzufügen“ (nur mit Konto sichtbar, Vorschau mit `oinano.community` = `demo`). Bis 18.12. abends: Schritte 1 bis 5 gebaut (Übertragen, Freundesprofil, Konto in den Einstellungen, Live-Partie, QR-Code, Spielerauswahl mit Freunden). Live-Partie mit zwei Testkonten gegen den echten Server geprüft (Migration 004), Testkonten wieder gelöscht. Danach: „l“ für lokale Spieler, Rangliste unter Freunden, „Mitspielen“-QR und gemeinsame Serien und Turniere mit Leitung (Schritt 6). Es fehlen nur noch Teile, die Jakobs Einrichtung oder einen neuen iPhone-Build brauchen. Stand je Schritt in `docs/KONTO.md`, Abschnitt „Umsetzung“.
- **Als Nächstes:** Apple-Login ist fertig (Web und nativ), Design-Durchsicht erledigt (18.12.). TestFlight-Build vom Branch mit Häkchen „Konto und Freunde einschalten“. Google ist vorbereitet, aber aus (`GOOGLE_ON`), Reste in `docs/KONTO.md`.
- Dazu gehört **Spieler zusammenführen** (zwei „Anna“ zu einer). Feedback kommt später in die Community zurück
  (der Knopf auf der Startseite ist seit 17.12. entfernt).

## Vorgemerkt für spätere Updates
- **Sportspiele:** Darts, Billard und ähnliche. Darts braucht eine eigene Eingabe (Würfe je Aufnahme, Doppel und Triple, Checkout von 501/301).

## Fertig
- **EU-Händlerstatus (18.12.):** Fehlte, deshalb war die App in allen EU-Ländern gesperrt. Als „Kein Händler“ angegeben, Sperre aufgehoben
- **App Store (16.12.):** Version 1.0.0 freigegeben (https://apps.apple.com/app/id6845351969). Web-Version zeigt in Safari Apples App-Banner (`apple-itunes-app`), als Web-App auf iPhone und iPad eine Zeile „Oina no? im App Store“, in der iPhone-App selbst nicht
- **Gerätetest (16.12.):** Umzug von der Web-App in die iPhone-App per Sicherung funktioniert. Erster Versuch meldete „keine Sicherung“; Sprache ist nicht die Ursache (getestet: deutsch gespeichert, englisch eingelesen). Einlesen jetzt robuster (`parseBackup`: BOM, Leerraum, Text drumherum; leere Datei, z. B. noch nicht aus iCloud geladen, bekommt eigene Meldung). Noch offen auf dem Gerät: Foto hochladen, Tastatur bei Qwixx
- **Kein seitliches Wackeln (15.12.):** Bildlaufbereich schneidet seitlich ab (`.scroll` mit `overflow-x: hidden`), die Kopf-Illustration ragte 6 px über den Rand und erzeugte in der iPhone-App einen waagrechten Balken
- **Datenschutzseiten (14.12.):** Service Worker ersetzt `datenschutz.html` und `privacy.html` nie durch die App (`navigateFallbackDenylist`); Klicktest prüft beide
- **Prüfung Spielrunden, Turniere und Ligen (14.12.)**, Maßstab: schnell, einfach, flexibel
  - Rommé und Phase 10: „Raus“ trägt ein, hakt bei Phase 10 die Phase ab (auch auf der Spielerseite) und springt gleich zum Nächsten; ist einer raus, fehlt die Taste bei den anderen (`isOutKey`, `someoneOut`, `markOut`)
  - Binokel: Gebot über Stufen (Grundgebot bis +300), fein weiter mit Plus und Minus
  - Qwixx: Zahl der Kreuze direkt eintippen, Plus und Minus bleiben
  - Wizard und Kniffel bleiben: Halt nach den Ansagen ist gewollt (man spielt und sieht die Ansagen), Kniffel per Feld antippen braucht schon nur zwei Tipps
  - Turnier ohne festes Spiel und Liga: das zuletzt in der Serie gespielte Spiel ist gleich der Knopf „… spielen“, die übrigen hinter „Anderes Spiel“ (`lastGameOf`)
  - Turnier: „Oina no?“ an einem noch offenen Tisch (Best of, Gruppe am Tisch) zählt die neue Partie gleich wieder für ihn
  - Liga: Zurück und Verwerfen führen in die Liga statt zum Start; Duell mit laufender Partie zeigt „Weiter“ und springt hinein
  - Liga: gelöschte oder verschobene Partie öffnet ihr Duell wieder (`dropFixtureGame`); vorher blieb das Ergebnis stehen
  - Liga: „Duell löschen“ mit Rückfrage
  - Liga: gespieltes Duell zeigt seine Partie, antippen öffnet Punkte und Löschen (vorher war eine Ligapartie in der Serie nirgends zu finden)
- **Feedback 14.12. (zweite Runde)**
  - Kopfleiste: Inhalt blendet beim Hochschieben weich aus (Maske, `--fade` aus `main.tsx`); aus, solange ein Blatt offen ist, und nie im Zettel
  - Spiel-Editor: Schnelltasten und eigene Tasten hinter „Tasten: Anpassen“, zu sehen sind nur die Plus-Tasten und eigenen Tasten
  - Spiel-Editor: Vorschau je Wertung (Punkte, Zwei Werte mit Summe beider, Rang, Leben, Deckel, nur am Ende mit Punkten oder Platz) (`ScoringPreview`)
  - Reihenfolge ziehen: auf dem iPhone kein Markieren mehr (`user-select`, `touch-callout`, Klasse `reordering`)
  - Gleiche Farben am Tisch: Der Spätere bekommt für diese Partie die erste freie Farbe (`distinctColors` in `createGame`)
  - Fotos: Laden über `createImageBitmap`, sonst `onload`, sonst data:-URL; `img.decode()` scheiterte in der iPhone-App vermutlich an großen Kamerafotos. Auf dem Gerät noch zu prüfen (neuer TestFlight-Build nötig)
- **Turnier-Feedback (14.12.)**
  - Standardspiel nur, wenn es zur Zahl am Tisch passt (Arschloch braucht 3); sonst gleich die Spielauswahl. Vorher startete „spielen“ ohne Meldung nicht
  - Gruppe jeder gegen jeden: Paarung antippen, dann spielen oder Sieger bzw. Unentschieden von Hand eintragen (`setPairResult`, `pairDone`, `groupPlayed`)
  - Ergebnis zurücknehmen geht immer; spätere Tische, die darauf aufbauen, fallen mit weg. Rückfrage „Fällt mit weg“ nennt jeden Tisch mit Namen und Spielern (`BracketLoss`, `resetImpact`)
  - Partien, die so aus dem Baum fallen, bleiben im Verlauf, gehören aber nicht mehr zum Turnier (`unlinkGames`)
  - Turnierpartie im Verlauf löschen oder einer anderen Serie geben: vorher dieselbe Erinnerung, danach wird ihr Tisch aus den übrigen Partien neu gerechnet (`removeGame`, `leaveBracket`). Vorher blieb das Ergebnis im Baum stehen
  - Fertig gespielte Turniere enden von selbst und stehen unter „Frühere“, auch schon vorhandene (`tournamentState`); Zurücknehmen öffnet sie wieder, von Hand beendete bleiben beendet
  - Profil: „Letzte Partien“ antippen öffnet die Partie mit Plätzen und Punkten aller
  - Titelseiten im Turnier und in der Serie nur aus deren Partien; Nebenspiele des Abends erscheinen dort nicht mehr (`openFront('Tag@Serie')`)
- **iPhone-App: Abstand zur Statusleiste** (13.12.): In der App reichte die Seite unter Statusleiste und Home-Leiste, „Beenden“ und andere Knöpfe oben waren kaum zu treffen.
  `#root` hält jetzt `--safe-top` und `--safe-bottom` frei (aus `env(safe-area-inset-*)`), Blätter, Titelseite und Meldungen nutzen dieselben Variablen.
  Prüfen: `SAFE=1 npm run e2e` (ganze iPhone-Höhe, Ränder 59 und 34; meldet jedes Bedienelement unter Statusleiste oder Home-Leiste) und `SAFE=1 npm run e2e:games`.
  Platz für den Ziffernblock zieht die Home-Leiste ab, die `#root` schon freihält.
- **Startseite Karten (13.12.)**: rote Farben diagonal (♥ Kartenspiele links oben, ♦ Eigenes Spiel rechts unten), jede Karte zeigt ihre Zahl auch bei 0, unten rechts nur ein Punkt in der Kartenfarbe
- **Liga gestrichen, Serie mit Spielplan (13.12.)** (`src/game/league.ts`, `src/ui/League.tsx`)
  - Nur noch Serie und Turnier; beim Anlegen einer Serie Schalter „Jeder gegen jeden“, auch später im Zahnrad-Blatt
  - Spielplan mit Hin- und Rückrunde wählbar, Sieg 3, Unentschieden 1
  - Paarungen anpassbar: verlegen, Gegner tauschen (spätere Duelle tauschen mit, jedes Paar bleibt genau einmal je Runde), Duell löschen, Duell dazunehmen
  - Alte Ligen werden beim Laden zur Serie (`migrateEvent`), ein vorhandener Spielplan bleibt
  - Rote Laterne als Auszeichnung am Ende einer Serie ab 3 Spielern
  - Weggefallen: Ligapunkte nach Platz, Streichergebnisse, Neue Saison, Spieler des Spieltags, „Spieltag abschließen“
- **Feedback-Paket 13.12.**
  - Startseite: Kartenfarben je Kategorie (♥ ♦ ♣ ♠), Favoriten als Karten, Austeil-Effekt beim Aufklappen, Listen ohne Pfeile
  - Wizard-Felder deckend; Zurück aus einer Turnierpartie ohne Schleife
  - Strichlisten: Einstellungen als Blatt (Name, Personen dazu und raus, Ausgleichen, Löschen), einzelne Striche löschen (`leaveTally`)
  - Turnier: Ergebnis ändern, solange die nächsten Partien der Spieler offen sind, auch neben Freilosen (`canCorrect`, `correctWinners`)
  - Turnier: Rundenplan stimmt bei Tischen (`nextCount`, vorher bis zu 20 Runden)
  - Gruppenphase „Jeder gegen jeden“: Paarungen je Gruppe, Tabelle nach Siegen (`GroupStage.duels`, `Match.pairs`, `pairsOf`)
  - Mit allen Plätzen spielen auch die in der Gruppe Ausgeschiedenen ihre Plätze aus; kommende Platzbereiche sind vorgezeichnet (`plannedPlaceRanges`)
  - Einrichtung schlanker: Spiel als Kachel mit „Jedes Mal wählen“, Einteilung ausgelost oder von Hand im Blatt „Einteilen“ (`BracketOpts.fixed`)
  - Siegerfigur mit Profilbild als Kopf; Spielauswahl mit deutlich sichtbaren Kästen
  - Reiter Serien und Spieler: Listen enger, ohne Pfeile
  - Wizard auch zu zweit (30 Runden); Startknopf nennt bei zu wenigen die Mindestzahl; Test startet jedes Spiel mit kleinster und größter Spielerzahl
  - Serie und Turnier: Beenden und Wertung (Leistung, Punkte, Schnitt) im Zahnrad-Blatt; Seite zeigt nur noch Stand und Spiel
- **Feedback-Paket 12.12.**
  - Startseite: Spielarten, Eigenes Spiel (alle eigenen Spiele, auch die mit Spielart), laufende Serien und Strichlisten als Kacheln,
    die sich an Ort und Stelle aufklappen (gemerkt in `pz:tiles`); Serien und Strichlisten leicht abgesetzt; Suche hinter einer Lupe; Serienkarte im Hellen hell
  - Einzelseiten (Eingabe „Einzeln“, Spielerseiten) überall ausgeblendet (`singleHidden()` in `src/lib/modes.ts`), Code bleibt; Klicktest schaltet sie mit `pz:single = 1` ein
  - Wizard: Punkte ohne Plus; Binokel: Abgehen rot, Weiter beim Spielmacher grün, nach Abgehen bleiben die Stiche der anderen leer
  - Strichlisten: Name änderbar, mehrere Personen, später dazunehmen (`Tally.people`)
  - Zurück führt an dieselbe Scrollstelle
  - Turnier: Tausch ändert nur die eigene Runde; Auszeichnungen aus dem Baum (Meiste Siege, Außenseiter, Glückspilz), solange keine Spielstände da sind
  - Profil: Turniere mit Turniersiegen, bestem Platz, Duellsiegen und Platz je Turnier
  - Liga: offene Duelle auf einen anderen Spieltag verlegen
- **Liga als Saison (12.12.)** (`src/game/league.ts`, `src/ui/League.tsx`, `GameEvent.league`)
  - Einrichtung statt leerer Seite: Teilnehmer, Format „Spieltage“ oder „Jeder gegen jeden“
  - Spieltage: Ligapunkte nach Platz am Spieltag (Erster so viele wie Teilnehmer, jeder Platz einen weniger), wer fehlt 0; Saisonlänge offen oder fest, jederzeit änderbar; Streichergebnisse
  - Jeder gegen jeden: Spielplan (Hinrunde, Rückrunde zuschaltbar), Sieg 3, Unentschieden 1; Duell spielen oder Ergebnis von Hand, zurücknehmen; offene Duelle auf einen offenen oder neuen Spieltag verlegen
  - Tabelle mit allen Teilnehmern ab dem Start; „Partie starten“ mit den Teilnehmern vorausgewählt, Partie gehört automatisch zur Liga
  - Saisonende automatisch (letzter Spieltag abgeschlossen oder alle Duelle gespielt), „Neue Saison“ mit Titelverteidiger
- **Feedback 12.12.**
  - Turnier: Jeder Baum läuft für sich weiter (Halbfinale wartet nicht auf Platzspiele und umgekehrt)
  - Freilose reihum: wer die wenigsten hatte, bekommt das nächste
  - Paarung ändern, solange beide Tische offen sind (auch Freilos neu vergeben) (`swapPlayers`, `swapCandidates`)
  - Siegerbild neu: Krone sitzt auf der Figur, Otter klein daneben, Band auf der Bühne; „Turniersieg“ beim Turnier
  - Startseite: laufende Serien und Turniere als kompakte Liste
  - Turnierbaum: Tische mittig zwischen ihren Vorgängern (Finale zwischen den Halbfinals); Platzierungsspiele getrennt darunter, je Platzbereich ein eigener kleiner Baum (`placeTrees`)
- **Feedback 11.12. (zweite Runde)**
  - Eingabe im Zettel ist Standard: „Runde eintragen“ öffnet den Ziffernblock unter dem Zettel, Spieler für Spieler. Spielerseiten im Spielmenü einschaltbar (gemerkt auf dem Gerät, `pz:pages`); Spiele mit Feldern je Runde oder Rollen behalten sie immer (`needsPages`)
  - Eigene Spiele: Motiv (Zettel, Karten, Würfel, Pokal, Krone, Figur, Herz, Deckel) passend zur Spielart oder Wertung, frei wählbar; eigenes Foto als Bild (`Look.motif`, `Look.photo`)
  - Eigene Tasten: ±-Taste für Minuswerte
  - Auswahlknöpfe mit mehr Kontrast (`--seg-on`, `--seg-track`)
  - Siegerbild: Der Otter setzt dem Sieger die Krone auf (`crowning`), bei Partie, Serie und Turnier
  - Turnier: „Turnier mit Gruppenphase“; Tischgröße, Weiterkommende, Best of und Gruppenphase während des Turniers änderbar (`reconfigure`); gespielte Tische öffnen ihre Partie; Endstand mit Leistung
  - Turnier: Ergebnisse zurücknehmen und neu setzen (`canReset`, `resetMatch`), nur wenn keine spätere Runde darauf aufbaut
- **Alle Plätze ausspielen** (11.12.): Schalter bei Duellen und nach der Gruppenphase. Verlierer jeder K.-o.-Runde spielen in einem eigenen Baum
  um die folgenden Plätze weiter („Platz 5 bis 8“, „Spiel um Platz 3“), gleichzeitig mit dem Hauptbaum. Endstand mit festen Plätzen (`bracket.ts`: `places`, `tier`, `placed`, `tierName`).
- **Turnier-Ausbau und Löschen** (11.12.)
  - Serien, Ligen und Turniere lassen sich in den Einstellungen löschen; ihre Partien bleiben im Verlauf ohne Serie (`deleteEvent`, weich über `deletedAt`)
  - Turnierformat „Gruppen“: Gruppen spielen gemeinsam eine feste Zahl Partien, kleinste Platzsumme vorn; die Besten gehen über Kreuz in K.-o.-Duelle (`bracket.ts`: `groups`, `groupTable`)
  - Schaubilder unter der Wahl Serie, Liga, Turnier und unter dem Turnierformat (`src/ui/Diagrams.tsx`)
  - Aus dem Turnier gestartete Partien: Zurück, Speichern und Verwerfen führen ins Turnier; ein laufender Tisch zeigt „Weiter“
  - Standardspiel statt „Ein Spiel für alle“: im Tisch vorausgewählt, anderes Spiel bleibt möglich, in den Einstellungen änderbar, für das nächste Turnier gemerkt
  - Abgeschlossenes Turnier: Endstand mit erreichter Runde und gewonnenen Partien (`standings`), dazu die gespielten Spiele
- **Einstellungen je Serie** (11.12.): Zahnrad oben rechts oder Banner antippen öffnet Banner (Motiv oder Foto), Name, Platzpunkte und Wertung.
  Wertung: „Mindestens Partien“ (darunter ausgegraut ohne Platz am Ende der Tabelle) und „Beste Partien zählen“
  (nur die besten X Partien für Punkte und Schnitt). Logik in `seriesTable(…, opts)`, Felder `minGames`, `bestOf` an der Serie.
- **Limit, Balken und Banner** (11.12.)
  - Spiele mit Punkteziel: Balken in der Summenzeile füllt sich bis zum Limit
  - Spielende-Option „Danach noch eine Runde“: wer das Ziel erreicht, beendet die Runde, dann folgt eine ganze Runde (`End.extra`, `endState`)
  - Spielende (Offen, Runden, Punkte, Limit) im Spielmenü während der Partie änderbar (`setEnd`)
  - Banner einer Serie, Liga oder eines Turniers: Antippen öffnet die Motive, dazu ein eigenes Foto (`bannerPhoto`, 1170 × 450 JPEG auf dem Gerät)
- **Reihenfolge am Tisch während der Partie** (11.12.): im Spielmenü für alle Spiele, Ziehen wie beim Spielstart; Summen wandern mit, der Geber folgt der neuen Reihenfolge
- **App-Store-Prüfung vorbereitet** (10.12.)
  - Privacy Manifest für das iPhone-Projekt (Datei-Zeitstempel und UserDefaults), sonst lehnt App Store Connect den Upload ab
  - `docs/APPSTORE.md`: Altersfreigabe (selten derbe Sprache und Alkohol, voraussichtlich 13+), Hinweis für die Prüfer,
    neuer Abschnitt „Updates“
- **Spiele-Durchgang nach Anleitung** (08.12.)
  - `e2e/games.e2e.cjs` spielt alle 18 Spiele bis zum Ende nach den Regeln, rechnet die Summen nach und sucht im Englischen
    deutsche Wörter (`npm run e2e:games`, einzeln mit `GAME=skat LANG=en`); beide Sprachen bestanden
  - Ziffernblock: nach einer Plus-Taste zählt die getippte Zahl dazu (+50 +20, dann 3 ergibt 73 statt 703)
  - Schafkopf: Laufende springen von 0 auf 3 (Wenz auf 2, höchstens 4)
  - Yahtzee Bonus ist eine Zusatzzeile ohne eigenen Zug und fürs Spielende nicht nötig
  - Monopoly und andere Platz-Spiele: Platz nur noch einmal je Zeile
  - Englisch: Skat-Farben, Matadors, Schocken-Würfe, Deckel-Blatt, Spielende-Texte, Hinweise und „bid“ bei Wizard übersetzt
- **Notizen vom 06.12.** (Version 0.12.0)
  - Startseite: Zahnrad statt Hell/Dunkel. Darin Darstellung (automatisch, hell, dunkel), Sprache und Datensicherung (`src/ui/Settings.tsx`); der Reiter Spieler zeigt nur noch Spieler
  - Favoriten als große Kacheln (drei je Reihe)
  - Serien-Reiter gegliedert in Aktuell, Neu und Frühere; frühere Serien zeigen den Sieger mit Krone und die Teilnehmer
  - Abgeschlossene Serie: Siegerbild oben statt Banner
  - Liga: Spieltage werden mit „Spieltag n abschließen“ beendet (`GameEvent.cuts`, `matchdays(list, cuts)`); ältere Ligen zählen bis zum ersten Abschluss nach Kalendertag
  - Turnier: „Ein Spiel für alle“ legt ein Spiel für jeden Tisch fest (`Bracket.game`)
  - Kniffel: schmalere Namensspalte, breitere und etwas höhere Eintragungsfelder; bis vier Spieler ohne Seitwärts-Wischen
- **Kniffel, Serien und Turnier** (06.12., in 0.12.0)
  - Kniffel: Chance mit Auswahl 5 bis 30 wie die Päsche, Auswahlraster immer fünf Zahlen je Reihe
  - Kniffel anpassen: eigener Kategorien-Editor (`src/ui/CatEditor.tsx`) statt Schnelltasten. Je Kategorie Name, oben oder unten,
    Wertung Augen (Vielfache), fest, Spanne oder frei, verschieben, entfernen, neue Kategorien, Bonus für oben. Logik in `templates.ts` (`cleanCats`, `catParams`)
  - Titelseiten gehören zur Serie, wenn mindestens die Hälfte der Partien des Abends zu ihr zählt; dort als Vorschaubilder.
    Der Verlauf zeigt nur Abende mit Einzelspielen
  - Serie: Spiele antippbar (alle Partien mit Plätzen und Punkten); Turniere listen ihre Partien
  - Turnier anlegen: neue Spieler direkt per Namensfeld
- **Englische Fassung** (0.12.0): ganze App zweisprachig, Sprache folgt dem iPhone, Umschalter im Reiter Spieler
  - `src/i18n.ts`: `tr(de, en)`, `plural`, `ordinal`, `LOCALE`; `shown()` übersetzt gespeicherte Begriffe fester Spiele beim Anzeigen
  - Begriffe je Spiel aus den Originalanleitungen (`docs/GLOSSAR.md`); Yahtzee mit Zeile Yahtzee Bonus
  - Otter-Sprüche und Titelseite mit eigenen englischen Fassungen; `public/help.html`, `public/privacy.html`; Store-Texte in `docs/APPSTORE.md`
  - Prüfung: `npm run e2e:en` startet jedes Spiel auf Englisch und meldet übrig gebliebenes Deutsch
  - iOS-Hinweis für Kamera und Fotos auf Deutsch und Englisch (`InfoPlist.strings`), englische Store-Bilder in `docs/store/en/`
- **Phase 1:** Grundgerüst, PWA, Deployment auf GitHub Pages (PR #1)
- **Phase 2, Paket 1:** Spieler & Partie-Kern (PR #2)
  - Überblick als Spielbrett, Spielerseiten zum Wischen, Ziffernblock, Rückgängig
  - Speicherung auf dem Gerät nach dem Datenmodell
- **Freies Spiel** (PR #3)
  - Name, Gewinner, Spielende, bis zu drei Zählschritte
  - Eigene Vorlagen: beim Start oder spätestens beim Beenden gespeichert, unter „Meine Spiele“
  - Beenden und speichern jederzeit über „Beenden“
  - Spielseiten-Layout (`src/ui/GamePage.tsx`) mit Szene und Icon für das freie Spiel
  - Spielerreihenfolge per Drag-and-drop
  - App-Icon Würfel-Figur

- **Paket 2a** (PR #4): feste Spiele
  - Rahmen: `src/game/games.ts` (Regeln, Texte, Optionen), `src/ui/art.ts` (`GAME_ART`: Icon, Szene),
    `src/ui/GameInfo.tsx` (Spielseite), eigene Schnelltasten über `params.quick` (add, set, mul)
  - Rommé und Skyjo spielbar, Direktstart mit den letzten Spielern
  - Freies Spiel: eigene Zählschritte per Eingabefeld

- **Paket 2b:** Wizard
  - `scoring: 'bids'` in `engine.ts`: `fieldOf`, `setField`, `bidPhase`, `inputOrder`; Punkte über `src/rules/wizard.ts`
  - Ablauf: „Ansagen Runde n“, zurück zum Überblick, „Stiche Runde n“, Geber rotiert
  - Spielerseite mit Feldern Ansage und Stiche (`BidEntry` in `Game.tsx`), Tasten 0 bis Kartenzahl tragen ein und springen weiter
  - Zelle im Überblick antippen öffnet bei Wizard die Spielerseite der Runde

- **Paket 2c:** weitere Spiele und Baustein „Nur das Ergebnis“
  - Uno (bis 500) und Scrabble (×2, ×3) als Rundenspiele
  - `params.resultOnly` + `params.unit`: genau eine Eingabe je Spieler, Knopf „Ergebnis eintragen“,
    kein Verlauf. Siedler (Siegpunkte, hoch gewinnt), Monopoly und „Anderes Spiel“ (Platz 1 bis 6, niedrig gewinnt)
  - Startseite: Gruppen „Neues Spiel“ und „Nur das Ergebnis“
  - Kompakte Szenen über Helfer in `src/ui/art.ts` (`sky`, `unoCard`, `tile`, `hex`, `house`, `podium`)

- **Paket 3 (Teil B Backlog):** lokal vollständig nutzbar
  - Beim Beenden: Platz, Endpunktzahl und Anlass je Partie in Tabelle `results` (DB v3); Wizard zusätzlich Trefferquote
  - Untere Navigation (`TabBar`): Spielen, Verlauf, Spieler
  - Verlauf nach Monat mit Detailansicht, Spielerliste, Profil mit Zeitraum-, Anlass- und Spielfilter,
    Stärken je Spiel, Direktvergleich, letzte Partien. Logik in `src/game/stats.ts`
- Teil A Backlog erledigt: Überblick mit leerer Zeile für die nächste Runde, Pastell-Spielerfarben, kein Farbring,
  Regeln als Stichpunkte

- **Tisch-Modus** (12.11.): `scoring: 'lives' | 'tokens'`, Logik in `engine.ts` (`lifeState`, `loseLife`, `fire`, `tokenState`,
  `giveTokens`, `schockOut`, `moveSeat`), Oberfläche `src/ui/Table.tsx`, Zeichnung `src/ui/tableLayout.ts`.
  Schwimmen und Schocken als feste Spiele, im Erstellungsmodus „Leben verlieren“ und „Deckel verteilen“.

- **12.11. (später):** Name „Oina no?“, Würfel-Icon, Revanche-Knopf, Verlierer-Otter, Chic (zweite Phase „Zurück in die Mitte“),
  Serien als eigener Reiter (starten, beenden, Abschlussseite mit Auszeichnungen), Startseite als Banner mit Suche,
  Gruppen nach Spielart mit Favoriten, Updates in der Homescreen-App. Version 0.9.0.

- **07.12.:** Kniffel ohne Spielerseiten: nur der Zettel, „Zug von …“ öffnet die Kategorien des Spielers (`catturn`),
  Feld antippen öffnet die Werte. Am Spielende ein gemeinsames Verlaufsbild aller Spieler (`src/ui/RaceChart.tsx`):
  Punkte als laufende Summe, Phase 10 als Treppe der Phasen; Kniffel, Ergebnis- und Tischspiele ohne Verlauf.
- **07.12.:** Spielerseite nach Jakobs Skizze: Titel oben rechts (antippen zeigt Gründe), Filter, Kennzahlen,
  Ring der gespielten Spiele und Form der letzten zehn, beste Spiele aufklappbar, ein Rivale (`mainRival`) mit
  Vergleichen und Wechseln, Strichlisten und letzte Partien unten.

## Als Nächstes
Siehe **`docs/ROADMAP.md`** (Fahrplan nach dem App-Store-Start, Stand 17.12.2026). Ideen und Feedback in `docs/BACKLOG.md`, Konto und Freunde in `docs/KONTO.md`.

## Offene Punkte
- Bei „Nur das Ergebnis“ steht auf der Spielerseite noch „Punkte“ in der Karte, auch wenn ein Platz eingetragen wird.
- „Anderes Spiel“ hat noch kein Namensfeld; Idee: Name wählbar, dann eigene Vorlage wie beim freien Spiel.
- Gespeicherte Vorlagen lassen sich noch nicht bearbeiten oder löschen.
- Vorlagen zusammenführen (für Statistik) ist vorbereitet (`rules.key`), aber noch ohne Oberfläche.
- JSON-Backup fehlt noch (wichtig gegen Datenverlust, Paket 3).

- **Teil C** (PR #5): Kniffel, Phase 10, Schafkopf, Doppelkopf, Binokel
  - `scoring: 'categories'` (Kniffel): je Kategorie eine Zeile, Summe oben und Bonus, Zug-Reihenfolge, Kategorien im Menü verwalten
  - `params.phases` (Phase 10): Haken je Runde, Rang nach Phasen, dann Punkten
  - `params.zeroSum` (Schafkopf, Doppelkopf): Hinweis bei Rundensumme ungleich 0
- **Serien** (PR #5): Tabelle `events` (DB v4), Partie per `eventId` zugeordnet
  - Beim Beenden Serie wählen oder neu anlegen (letzte vorbelegt), im Verlauf änderbar
  - Verlauf mit Umschalter Partien und Serien, Statistikseite `src/ui/Series.tsx`
  - Wertung in `stats.ts`: `seriesTable` (Punkte, Schnitt, Quote), `seriesGames`, Platzpunkte anpassbar
- **Eigene Spiele bearbeiten/löschen, Binokel zweiteilig, Ausgleich** (PR #5)
  - `params.split` (zwei Felder je Runde, Summe) nutzt dieselbe Mechanik wie Wizard (`fieldsOf`, `bidPhase`, `setField`)
  - Schnelltaste `op: 'rest'` für Nullsummen-Spiele
  - `updateFreeTemplate`, `deleteTemplate` (weich), `goneKeys`
- **Duell im Profil** (PR #5): `duel()` in `stats.ts`, `DuelView` in `Profile.tsx`, Revanche über `rematch()`;
  Kniffel speichert beim Beenden `extra.kniffel` und `extra.bonus`
- **Kniffel-Auswahl** (PR #6): `catChoices()` in `engine.ts`, `CatPicker` in `Game.tsx`, `Category.range`
- Hinweis: Serien, eigene Spiele bearbeiten, Binokel zweiteilig und Duell kamen nach dem Merge von PR #5 und gehen mit PR #6 live.
- **Leistung** (PR #6): `performance()` in `stats.ts`, Anzeige mit `fmtPerf` („1,6×“)
- **Prüfung lokaler Gebrauch** (PR #6): Sicherung (`exportAll`, `importAll` in `db.ts`, Bereich „Daten“ unter Spieler),
  `navigator.storage.persist()`, Nachfrage bei laufender Partie, Spieler umbenennen, neue Szenen-Hintergründe (`sky()` in `art.ts`)
- **Durchlauf aller 14 Spiele** (starten, eintragen, neu laden, beenden) ohne Fehler; Partie im Verlauf löschen (`deleteGame`)
- **Teil D** (PR #9): Endwertung, Notizfelder (`params.notes`, Werte als `n:<Feld>` im Eintrag), eigene Spiele mit
  `customArt()` (Icon, Szene, `params.look`), Spielseite mit Ansicht und Bearbeiten (`Setup.tsx`), „Eigene Vorlage erstellen“
- **Spieler löschen, Feedback** (PR #10): `deletePlayer` (weich, `formerPlayers` für Namen im Verlauf), Feedback über `navigator.share`
- **Eigene Endwertung, Spielsuche, Kopie fester Spiele** (PR #11): `copyAsOwn`, `customizeGame`, `ownArt` (Originalbild bis eigene Farbe gewählt)

- **Siegerseite** (PR #11): `ResultSheet` als ganze Seite, Kennzahlen aus `highlights()`

- **Mehrere Partien** (PR #12): `parked` im Store, `loadRunningGames` in `db.ts`, `resume(id)`

- **Teams** (PR #13): `createTeamGame`, `membersOf`, `playsIn` in `engine.ts`; Ergebnisse je Mitglied in `finishGame`

- **Arschloch** (PR #14): Wertung `rank` (`roleOf`, `rankIn`, `setOrder`), Verteilung `RankSheet`, Rollen-Statistik
- Prüfung aller Spiele: Ergebnisse und offene Punkte in `docs/BACKLOG.md` (Abschnitt I)

- **Verbesserungen aus der Prüfung** (PR #14): Uno „Wer hat gewonnen?“, Phase im Überblick, „noch X bis Grenze“, Binokel Abgehen/Verfehlt; Erstellungsmodus mit Wertung (Punkte, zwei Werte, Rang), Nullsumme, eigenen Tasten

## Tests
- Unit-Tests: 123 (davon 17 Testspiel-Serien mit 101 Partien) (Logik, Statistik, Speicherung, Abläufe)
- Klicktest `e2e/core.e2e.cjs`: 136 Prüfungen
