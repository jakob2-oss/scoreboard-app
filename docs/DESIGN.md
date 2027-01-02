# Design (festgeschrieben, v1)

Leitbild: **gemütlicher Spieleabend im Stil flacher, geometrischer Spiel-Illustrationen.**
Ruhige Flächen, keine Konturen, weiche Schatten. Farbe kommt von den Spielern und den
Spielwelten, die Oberfläche selbst bleibt zurückhaltend.

Referenz-Umsetzung: `prototype/punktezettel.html`. Tokens in der App: `src/styles/tokens.css`.

## Farben

Zwei Themen mit Umschalter. Ohne eigene Wahl folgt die App dem System.

| Rolle | Hell: Papier & Indigo | Dunkel: Mitternacht |
|---|---|---|
| Hintergrund `--bg` | `#f3f0ea` | `#272748` |
| Fläche `--surface` | `#ffffff` | `#33335c` |
| Text `--fg` | `#2e2b4f` | `#f7eedc` |
| Gedämpft `--muted` | `#7c7896` | `#a9a6c8` |
| Hauptaktion `--primary` | `#4644a6` (Indigo) | `#f07a4f` (Koralle) |
| Hervorhebung `--sun` | `#f5c25b` | `#f3b847` |
| Gut / Schlecht | `#2f9a6f` / `#d9534a` | `#6fcf97` / `#ff8a7a` |

**Spielerfarben** (für beide Themen): Koralle `#ef7a5c`, Türkis `#3fb39b`, Senf `#f0b13e`,
Rosa `#e2709a`, Himmelblau `#5fa8d3`, Violett `#9a7ad6`, Grün `#7cb85a`, Orange `#f09a4a`.
Text auf Spielerfarbe wird nach Helligkeit automatisch weiß oder dunkel gesetzt.

**Spielwelten** (Szene und Icon je Spiel, gleich in beiden Themen):

| Spiel | Grundfarbe | Akzent |
|---|---|---|
| Wizard | Nachtviolett `#2f2563` | `#7a5cc9` |
| Rommé | Koralle `#e8684f` | Kartentisch-Grün `#2f6f62` |
| Kniffel | Petrol `#2f8f86` | Senf `#f6c565` |
| Skyjo | Himmelblau `#78bde6` | Kartenfarben −2 bis 12 |
| Phase 10 | Warmes Orange `#f6b85e` | Stufen in Rot, Blau, Grün, Gelb |

**Keine knalligen Farben.** Szenen und Icons der Spiele nutzen pastellige Hintergründe
(Flieder `#e4def2`, Apricot `#f6d5cb`, Mint `#d3eadd`, Himmel `#d3e6f4`, Blassgrün `#d9eed6`)
und für Objekte nur die Spielerfarben der Palette. Kräftige, gesättigte Flächen wirken
künstlich und sind zu vermeiden. Die Tabelle unten beschreibt die Motive, nicht mehr die Farbwerte.

## Schrift

- **Jost** (geometrisch, Futura-artig) für alles: Text, Überschriften, Zahlen.
- Schnitte eine Stufe feiner: Fließtext 400, Hervorhebungen 500, Überschriften und Zahlen 500–600 (seit 12.12.2026).
- **Abschnittstitel** in Großbuchstaben, gesperrt (`letter-spacing: .16em`), 12 px.
- **Schriftzug** zweizeilig: PUNKTE in Koralle, ZETTEL in Textfarbe, gesperrt.
- Zahlen mit festen Ziffernbreiten (`tabular-nums`).

## Formen

- **Punkte** sind das wiederkehrende Motiv: Seitenanzeige, Schnelltasten, Phasen-Fortschritt,
  Avatare, Aufzählungen.
- **Kacheln** mit großem Radius (16–22 px) statt Tabellenlinien; leere Felder als Punkt.
- **Pillen** für Tasten und Knöpfe, Hauptknöpfe in Versalien.
- **Avatare**: runder Kreis in Spielerfarbe mit Initiale. Das eigene Konto trägt ein kleines „Ich“ am Bild
  (Spielerauswahl, Spielerseite), lokale Spieler ein kleines Handy.
- **Widgets statt Listen** (Jakob, 18.12.): Spielerauswahl als Kacheln (Bild mit Namen), Gruppen als Karten mit Zahl rechts. Die Spielerseite bleibt eine Liste mit Filter.
  Keine Pfeile und Chevrons. Zugeklappte Gruppen sind kleine Kacheln mit Zahl, Weiteres zeigt eine „+n“-Kachel.
- **Schatten** weich und flach (`--soft`), keine Konturen, keine harten Sticker-Schatten.
- **Hervorhebung im Fließtext** wie mit Textmarker in der jeweiligen Akzentfarbe.

## Illustration

Flach, geometrisch, in Schichten (Hintergrund-Fläche, Himmel mit Sternen, Hügel, Vordergrund),
ohne Umrisse. Das Logo-Motiv ist ein echter Punktezettel mit Bleistift, Würfel und Spielfigur.
Spielszenen folgen demselben Aufbau. Alle Illustrationen sind eigene Zeichnungen.

## Tiere (Stand 2.1.2027, Entwurf)

Festgelegter Stil für die Tier-Avatare, Vorlage in `docs/tiere/` (`entwurf.cjs`, Bogen hell und dunkel):
- Jedes Tier mit **eigener Silhouette und Haltung** (eingerollter Fuchs, Flamingo auf einem Bein, treibender Otter),
  kein gemeinsamer Sitz-Bausatz, kein Kinderbuch-Rund.
- Spitze und runde Formen gemischt, **zwei Töne je Fläche**: die rechte Seite eine Stufe dunkler als Schattenseite.
- **Blick mit Haltung:** Augen mit halbem Lid in Fellfarbe, gelassen bis frech; geschlossene Augen als Bogen.
- Erwachsene Palette (Terrakotta, Petrol, Ocker, Nachtblau, Altrosa), keine Konturen.
- Symmetrische Tiere genau auf der Mittelachse, Figur ganz im Bild, auch im runden Ausschnitt erkennbar.

## Abläufe

- **Start in max. 3 Taps:** Spiel → (Spielseite) „Los“ mit den letzten Spielern.
- **Der Überblick ist die Zentrale.** Unten ein Knopf für den nächsten Schritt
  („Runde 3 eintragen“, „Ansagen“, „Stiche“, „Zug · Name“).
- **Eingabe auf den Spielerseiten**, Spieler für Spieler. Nach dem letzten Spieler geht es
  automatisch zurück in den Überblick.
- **Bearbeiten bleibt überall möglich:** Zelle antippen, zur Spielerseite wischen, Runde im
  Verlauf antippen. Rückgängig ist immer erreichbar.
- **Bedienung unten** im Daumenbereich, große Tippflächen, keine Systemtastatur für Zahlen.

## Texte

Kurz, freundlich, in ganzen Sätzen. Regeln als kurzer Fließtext mit hervorgehobenen
Kernpunkten und einem Rechenbeispiel statt Stichpunktlisten.

## Szenen und Icons (Stand 12.11.)
- Icon = ein einzelnes, klares Symbol des Spiels. Szene = die Situation dazu. Beide ergänzen sich, nie dasselbe Motiv zweimal.
- Szenen-Hintergrund über `sky(…, muster)` in `src/ui/art.ts`, je Spiel ein eigenes Muster.
- Bewegung nur dezent (Klassen `an-*` in `app.css`), bei „Bewegung reduzieren“ ausgeschaltet.

## App-Hintergrund (Stand 12.11.)
- Grundton bleibt (Mitternachtsblau bzw. Papier). Darüber große, blasse Kreise, an den Rändern verankerte Flächen (`src/ui/Backdrop.tsx`). Keine Punkteraster.
- Gestaltet statt verspielt (17.12.2026): keine verstreuten kleinen Sticker und kein Konfetti. Je Spiel genau ein großes Motiv (Würfel, Karte, Stern, Wabe …), sonst eine Scheibe am Rand.
- Bewegung sehr langsam (26–42 s), in der laufenden Partie noch blasser; bei „Bewegung reduzieren“ still.

## Siegerseite (Stand 12.11.)
- Trophäenzimmer mit Otter als Maskottchen: warmes Holz, Lampe, Bild des gespielten Spiels, Punktezettel, Band „Gewonnen“.
- Erwachsener Stil: schlanke Proportionen, keine Kinderbacken, gedeckte warme Töne mit Pastell-Akzenten.
