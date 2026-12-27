# Qwixx ganz in der App (Entwurf, 27.12.2026)

Wunsch von Jakob: Qwixx komplett in der App spielen, mit dem echten Zettel für jeden Spieler. Wer angemeldet ist,
kreuzt auf seinem eigenen Handy. Daneben bleibt der schnelle Weg, nur den Endstand einzutragen. Alles läuft unter „Qwixx“.

Bilder: `*-hell.png` und `*-dunkel.png` in diesem Ordner. Quelle: `entwurf.html?s=<Ansicht>&t=dark`.

## Ansichten

| Bild | Inhalt |
|---|---|
| `spielseite` | Auswahl unter „Eintragen“: **Ganzer Zettel** (Standard) oder **Nur Endstand** |
| `zettel` | eigener Zettel: vier Reihen wie auf dem Block, Schloss, Fehlwürfe, Summenzeile |
| `schliessen` | Rot geschlossen: Reihe kräftiger gefärbt, Schloss angekreuzt, zählt als Kreuz |
| `ueberblick` | alle Zettel als Tabelle, geschlossene Reihen oben markiert |
| `kreuze` | Endstand aus den Kreuzen je Farbe (wie heute), die App rechnet |
| `punkte` | Endstand direkt als Zahl |

## Zettel

- Rot und Gelb laufen von 2 bis 12, Grün und Blau von 12 bis 2, am Ende das Schloss.
- Antippen kreuzt an. Kreuze gehen nur nach rechts. Übersprungene Felder werden blass und lassen sich nicht mehr ankreuzen.
- Die letzte Zahl (12 bzw. 2) geht erst ab fünf Kreuzen. Mit ihr wird das Schloss mit angekreuzt (zählt als Kreuz),
  die Reihe ist für alle geschlossen. Bei den anderen steht dann „Geschlossen von Ben“ und die Reihe ist grau.
- Punkte je Reihe stehen rechts in der Kopfzeile, gestaffelt 1, 3, 6, 10 … 78. Unten die Summenzeile wie auf dem Block.
- Unten im Daumenbereich: Rückgängig und „Fehlwurf“.
- Ende von selbst beim vierten Fehlwurf oder bei der zweiten geschlossenen Reihe, dann „Auswerten“.

## Wer trägt ein

- Oben die Spielerleiste mit dem aktuellen Stand. Antippen wechselt den Zettel.
- Spieler mit Konto kreuzen auf ihrem eigenen Handy. Bei den anderen ist ihr Zettel nur zum Ansehen
  („trägt selbst ein“). Spieler ohne Konto trägt das Handy ein, auf dem die Partie läuft.
- Ohne Konto oder ohne Netz geht alles wie bisher auf einem Gerät: Zettel für Zettel.

## Nur Endstand

- Wie heute: Blatt Spieler für Spieler, oben umschaltbar zwischen **Kreuze** (je Farbe zählen, die App rechnet)
  und **Punkte** (Zahl direkt).
- Danach Überblick und Auswerten wie bei jedem Spiel.

## Technik (für die Umsetzung)

**Stand 27.12.:** Stufe 1 (ein Handy für alle Zettel) ist umgesetzt, siehe `src/game/qwixx.ts` und `src/ui/Qwixx.tsx`.
Stufe 2 (eigenes Handy je Spieler) wartet auf die Migration.

- Neue Spielart in `engine.ts` mit Tests: Kreuze je Spieler und Reihe, Schloss, Fehlwürfe, geschlossene Reihen,
  Punkte, Spielende. Der bisherige Endstand (`sheet` mit Kreuzen je Farbe) bleibt als „Nur Endstand“.
- Jeder Spieler schreibt nur seinen eigenen Zettel: Heute darf nur die Eintragende (`scorer_id`) eine Partie ändern.
  Für Qwixx braucht es eine Ausnahme: Einträge des eigenen Platzes darf dessen Konto schreiben (neue Migration,
  RLS auf `entries` über `seats.user_id`). Geschlossene Reihen gelten für alle und kommen über die Einträge mit.
- Gleichzeitiges Ankreuzen zweier Handys: jeder schreibt nur eigene Felder, deshalb keine Konflikte.
