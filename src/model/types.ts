// Datenmodell v1 – siehe docs/DATENMODELL.md
// Alle Datensätze: UUID vom Gerät, Zeitstempel für Sync, Löschen nur als Markierung.

export type ISODate = string;

export interface Base {
  id: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  deletedAt?: ISODate | null;
}

/** Person am Tisch, ohne Account. Kann später mit einem Account verknüpft werden. */
export interface Player extends Base {
  name: string;
  color: string;
  linkedUserId?: string | null;
  mergedIntoId?: string | null;
  /** Foto als kleines JPEG (data:-URL), bleibt auf dem Gerät */
  photo?: string | null;
  /** Original des Fotos und gewählter Ausschnitt, damit er sich später ändern lässt */
  photoSrc?: string | null;
  photoCrop?: PhotoCrop | null;
  /** Tier-Avatar (Schlüssel aus ui/animals.ts), 'none' = Anfangsbuchstabe, leer = Standardtier aus der ID */
  animal?: string | null;
  /** Das bin ich (höchstens ein Spieler) */
  self?: boolean;
  /** IDs desselben Menschen auf anderen Geräten (aus empfangenen Partien), für die nächste Zuordnung */
  aliases?: string[] | null;
}

export type Scoring = 'rounds' | 'bids' | 'categories' | 'rank' | 'result' | 'lives' | 'tokens';
export type Win = 'high' | 'low';
export type End =
  | { type: 'none' }
  | { type: 'target'; value: number; /** nach Erreichen noch eine ganze Runde */ extra?: boolean }
  | { type: 'rounds'; value: number }
  | { type: 'categories' };

/** Regeln als Konfiguration aus Bausteinen, versioniert. */
export interface Template {
  key: string;
  version: number;
  name: string;
  scoring: Scoring;
  win: Win;
  end: End;
  players: { min: number; max: number };
  params?: TemplateParams;
  custom?: boolean;
  /** Nur bei gespeicherten eigenen Vorlagen */
  createdAt?: ISODate;
  updatedAt?: ISODate;
  lastUsedAt?: ISODate | null;
  /** In den Regeln einer Partie: false heißt Einmal-Partie ohne gespeicherte Vorlage (wird bei anderen nicht übernommen) */
  saved?: boolean;
  deletedAt?: ISODate | null;
}

/** Schnelltaste: Wert addieren, setzen oder multiplizieren */
/** Schnelltaste. 'rest': Wert so setzen, dass die Runde 0 ergibt (Nullsumme) */
export interface QuickKey { label: string; op: 'add' | 'set' | 'mul' | 'rest'; v: number }

/** Ein Feld einer zweiteiligen Runde, z. B. Binokel: Meldung und Stiche */
export interface SplitField { key: string; label: string; /** Mehrzahl für den Ablauf („Meldungen Runde 2“) */ phase: string; quick?: QuickKey[] }

export interface TemplateParams {
  /** Kniffel: Zeile Kniffel-Bonus für weitere Kniffel (je 100 Punkte) beim Start dazunehmen */
  xk?: boolean;
  /** Zählschritte für die Schnelltasten, z. B. [1, 5, 10] → −10 −5 −1 +1 +5 +10 */
  steps?: number[];
  /** Eigene Schnelltasten eines Spiels; ersetzt die aus steps abgeleiteten */
  quick?: QuickKey[];
  /** Zweiteilige Runde: erst alle das erste Feld, dann alle das zweite; Rundenwert ist die Summe */
  split?: SplitField[];
  /** Nur der Rundensieger bekommt Punkte (Uno): erst Sieger wählen, alle anderen 0 */
  winnerOnly?: boolean;
  /** Geber anzeigen; er rotiert jede Runde reihum (Wizard immer) */
  dealer?: boolean;
  /** Frage im Auswahlblatt bei winnerOnly, z. B. „Wer spielt?“ (Skat); dazu „Eingepasst“ */
  soloPrompt?: string;
  /** Spielart für die Startseite (eigene Spiele): Karten, Würfel, Brett und Legen */
  family?: 'karten' | 'wuerfel' | 'brett';
  /** Tisch-Modus: Leben je Spieler (Schwimmen) */
  lives?: number;
  /** Tisch-Modus: Deckel in der Mitte (Schocken) */
  tokens?: number;
  /** Tisch-Modus, Phasen: nach dem letzten Leben schwimmen (Standard ja) */
  swim?: boolean;
  /** Tisch-Modus, Phasen: so viele verlorene Hälften verlieren die Partie (Standard 2) */
  halves?: number;
  /** Tisch-Modus, zweite Phase bei leerer Mitte: Sieger gibt dem Verlierer (pass, Schocken) oder spielt zurück in die Mitte (return, Chic) */
  phase2?: 'pass' | 'return';
  /** Eigene Schnelltasten (Erstellungsmodus), zusätzlich zu den Zählschritten */
  keys?: QuickKey[];
  /** Notizfelder neben den Punkten (z. B. „Längste Straße“), zählen nicht zur Summe */
  notes?: string[];
  /** Aussehen eigener Spiele: Farbe und Muster der Szene */
  look?: Look;
  /** Kopie eines festen Spiels: Schlüssel des Originals (für Bild und Regeltexte) */
  base?: string;
  /** Nur das Endergebnis wird notiert (eine einzige Eingabe je Spieler), z. B. Siedler oder Monopoly */
  resultOnly?: boolean;
  /** Wertungszettel mit Kreuzen je Reihe (Qwixx): eingetragen wird die Zahl der Kreuze, die Punkte rechnet die App */
  sheet?: SheetRow[];
  /** Kategorien-Zettel (Kniffel); jede Kategorie ist eine Zeile */
  categories?: Category[];
  /** Bonus für die obere Hälfte, z. B. 35 ab 63 */
  bonus?: { at: number; value: number };
  /** Phase 10: Haken „Phase geschafft“ je Runde, Rang erst nach Phase */
  phases?: boolean;
  /** Nullsummenspiel (Schafkopf, Doppelkopf): Rundensumme muss 0 ergeben */
  zeroSum?: boolean;
  /** Rundensieg ist, wer 0 schreibt (Rommé: wer zuerst ablegt) */
  zeroWins?: boolean;
  /** Eigens gestaltete Eingabe direkt im Block (Standard), Einzelseiten als Alternative */
  block?: boolean;
  /** Was eingetragen wird, z. B. „Siegpunkte“ oder „Platz“ */
  unit?: string;
  [key: string]: unknown;
}

export type GameStatus = 'running' | 'finished' | 'abandoned';

/** Team einer Partie (nur innerhalb der Partie, keine eigene Person) */
export interface Team { id: string; name: string; color: string; members: string[] }

export interface Seat { playerId: string; seat: number; team?: string | null }

export interface Game extends Base {
  /** Eingefrorene Kopie der Vorlage – spätere Regeländerungen ändern alte Partien nicht. */
  rules: Template;
  status: GameStatus;
  startedAt: ISODate;
  finishedAt?: ISODate | null;
  seats: Seat[];
  /** Teampartie: Teams spielen wie Spieler (Sitzplätze verweisen auf Team-IDs); members sind echte Spieler */
  teams?: Team[];
  eventId?: string | null;
  /** Weitere Serien, zu denen die Partie zählt (eventId ist die erste) */
  alsoIn?: string[] | null;
  /** Turnier: Tisch, für den diese Partie zählt */
  matchId?: string | null;
  place?: string | null;
  groupId?: string | null;
  /** Live-Partie mit eigenen Zetteln (Kniffel, Qwixx): jede Person mit Konto trägt ihren Platz selbst ein */
  own?: boolean;
  /** Gemeinsame Partie: Platz-ID auf dem Server je Spieler, wenn sie nicht aus dessen ID folgt
   *  (empfangen oder nach dem Zusammenführen doppelter Spieler) */
  seatIds?: Record<string, string> | null;
  /** Vom Server empfangen: Konto, das die Partie angelegt hat, und wer zuletzt eingetragen hat. Fehlt bei eigenen Partien. */
  ownerId?: string | null;
  scorerId?: string | null;
  /** Lokal gelöscht, zählt aber weiter in ihrer Serie (die Serie gehört nicht nur mir) */
  keepInSeries?: boolean;
  /** Aus dieser gemeinsamen Serie (Server-ID) genommen von wer eingetragen hat: geht mit, damit die Leitung es erfährt */
  leftFrom?: string | null;
}

/** Kategorie eines Zettels (z. B. Kniffel): oben zählt für den Bonus */
/** Kniffel-Kategorie. quick: erlaubte Werte, fixed: fester Wert, range: Augensumme von bis (Pasch). Ohne alles: freie Eingabe. */
/** Reihe eines Wertungszettels: ohne `per` zählen Kreuze als Dreieckszahl (1, 3, 6, 10 …), mit `per` je Kreuz fest (Fehlwurf −5) */
export interface SheetRow { key: string; label: string; color: string; max: number; per?: number }
/** extra: Zusatzzeile ohne eigenen Zug (Yahtzee Bonus), zählt nicht fürs Spielende */
export interface Category { label: string; section: 'up' | 'low'; fixed?: number; quick?: number[]; range?: [number, number]; extra?: boolean }

export interface Round extends Base { gameId: string; index: number; cat?: Category }

/** Eingaben je Baustein. Punkte werden daraus berechnet, nicht gespeichert. */
export type EntryValues =
  | { score: number }
  | { bid?: number | null; tricks?: number | null }
  | { rank: number }
  | { phase?: boolean; score?: number };

/** Kleinste Einheit: eine Eingabe pro Spieler und Runde bzw. Kategorie. */
export interface Entry extends Base {
  gameId: string;
  roundId?: string | null;
  categoryKey?: string | null;
  playerId: string;
  values: EntryValues;
  updatedBy?: string | null;
}

export interface Result extends Base {
  gameId: string; playerId: string; total: number; place: number;
  /** Spielspezifische Kennzahlen, z. B. Wizard: { hits, rounds } */
  extra?: Record<string, number | boolean>;
}

/** Serie oder Spieleabend, z. B. „Südamerika 2026“. Partien verweisen per eventId darauf. */
export interface GameEvent extends Base {
  name: string; from?: ISODate | null; to?: ISODate | null;
  /** Läuft gerade: neue Partien gehören automatisch dazu (höchstens eine Serie gleichzeitig) */
  active?: boolean;
  /** Beendet am; die Serie bekommt dann ihre Abschlussseite */
  endedAt?: ISODate | null;
  /** Platzpunkte je Platz (Index 0 = Platz 1); fehlt: Vorschlag 3, 2, 1 */
  points?: number[];
  /** Banner-Motiv (Index in BANNERS); fehlt: ergibt sich aus der ID */
  banner?: number | null;
  /** Eigenes Foto als Banner (JPEG als data:-URL, bleibt auf dem Gerät); hat Vorrang vor dem Motiv */
  bannerPhoto?: string | null;
  /** Original des Banner-Fotos und gewählter Ausschnitt */
  bannerSrc?: string | null;
  bannerCrop?: PhotoCrop | null;
  /** Mindestzahl Partien für einen Platz in der Tabelle; darunter ausgegraut am Ende (fehlt oder 0: keine) */
  minGames?: number | null;
  /** Nur die besten X Partien zählen für Punkte und Schnitt (fehlt oder 0: alle) */
  bestOf?: number | null;
  /** Art: Serie (einfache Tabelle), Liga (Spieltage, Bewegung, Rote Laterne) oder Turnier (K.-o.-System) */
  /** 'liga' nur in alten Daten, wird beim Laden zur Serie */
  kind?: 'serie' | 'liga' | 'turnier';
  /** Turnier: Baum mit Runden und Tischen; fehlt, solange es noch nicht ausgelost ist */
  bracket?: import('../game/bracket').Bracket | null;
  /** Liga: Zeitpunkte, an denen ein Spieltag abgeschlossen wurde; Partien danach gehören zum offenen Spieltag.
   *  Fehlt: Spieltage nach Kalendertag (ältere Ligen) */
  cuts?: ISODate[];
  /** Liga: feste Teilnehmer, Saisonlänge, Streichergebnisse oder Spielplan jeder gegen jeden; fehlt bei älteren Ligen */
  league?: import('../game/league').League | null;
  /** Beim Anlegen gewählte Spieler; erscheinen in der Serie schon vor der ersten Partie */
  members?: string[] | null;
  /** Gemeinsame Serie: Partien (Server-ID), die die Leitung aus der Serie genommen hat. Gilt auf allen Geräten. */
  removed?: string[] | null;
}

/** Ein Strich auf einer Strichliste: für Seite 0 (a) oder 1 (b), optional mit Notiz beim Anlegen und beim Streichen */
export interface TallyMark { id: string; at: ISODate; /** Index in den Personen der Liste */ side: number; note?: string | null; deletedAt?: ISODate | null; deleteNote?: string | null }
/** Strichliste zwischen zwei oder mehr Personen (Wetten, Bierkonto …). Ausgleichen setzt den Stand zurück, die Striche bleiben. */
export interface Tally extends Base {
  /** Erste zwei Personen (ältere Listen kennen nur diese) */
  a: string; b: string;
  /** Alle Personen der Liste, ab zwei; fehlt bei älteren Listen */
  people?: string[];
  name?: string | null;
  marks: TallyMark[];
  /** Zeitpunkte, an denen ausgeglichen wurde; gezählt wird nach dem letzten */
  settled?: ISODate[];
}

/** Motiv eines eigenen Spiels (Icon und Bild) */
export type Motif = 'zettel' | 'karten' | 'wuerfel' | 'pokal' | 'krone' | 'figur' | 'herz' | 'deckel';
/** Aussehen eines eigenen Spiels: Farbe, Muster der Szene, Motiv, eigenes Foto als Bild */
export interface Look { color: string; pattern: string; motif?: Motif; photo?: string | null; photoSrc?: string | null; photoCrop?: PhotoCrop | null }
/** Ausschnitt eines Fotos: Mitte (0 bis 1) und Zoom (1 = füllt den Rahmen) */
export interface PhotoCrop { x: number; y: number; z: number }
