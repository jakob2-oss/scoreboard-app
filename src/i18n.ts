/** Sprache der App: Deutsch ist die Quelle, Englisch steht direkt daneben (tr('Neuer Spieler', 'New player')).
 *  Begriffe der Spiele nach docs/GLOSSAR.md. Die Sprache folgt dem Gerät und lässt sich umstellen (lädt neu). */
export type Lang = 'de' | 'en';
const KEY = 'pz:lang';
/** Englisch ist erst fertig, wenn alle Schritte aus docs/GLOSSAR.md erledigt sind. Bis dahin nur von Hand
 *  einschaltbar (localStorage pz:lang = en, für Tests), ohne Umschalter und ohne Gerätesprache. */
export const EN_READY = true;

function deviceLocale(): string {
  if (typeof navigator === 'undefined') return 'de-DE';
  return navigator.languages?.[0] ?? navigator.language ?? 'de-DE';
}
function detect(): Lang {
  // Unit-Tests laufen immer auf Deutsch
  if (import.meta.env?.MODE === 'test') return 'de';
  try { const v = localStorage.getItem(KEY); if (v === 'de' || v === 'en') return v; } catch { /* egal */ }
  if (!EN_READY) return 'de';
  return deviceLocale().toLowerCase().startsWith('de') ? 'de' : 'en';
}

export const LANG: Lang = detect();
export const isEn = LANG === 'en';
/** Format für Datum und Zahlen */
export const LOCALE = isEn ? (deviceLocale().toLowerCase().startsWith('en') ? deviceLocale() : 'en-GB') : 'de-DE';

/** Text in der aktuellen Sprache */
export const tr = (de: string, en: string): string => (isEn ? en : de);
/** Einzahl oder Mehrzahl, z. B. plural(n, 'Partie', 'Partien', 'game', 'games') */
export const plural = (n: number, de1: string, deN: string, en1: string, enN: string): string =>
  `${n} ${isEn ? (n === 1 ? en1 : enN) : (n === 1 ? de1 : deN)}`;

/** Sprache wechseln: merken und neu laden */
export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* egal */ }
  if (typeof location !== 'undefined') location.reload();
}

if (typeof document !== 'undefined') document.documentElement.lang = LANG;

/** Englische Ordnungszahl: 1st, 2nd, 3rd, 4th … */
export const ordinal = (n: number): string => {
  const t = n % 100, e = n % 10;
  return n + (t >= 11 && t <= 13 ? 'th' : e === 1 ? 'st' : e === 2 ? 'nd' : e === 3 ? 'rd' : 'th');
};

/**
 * Gespeicherte Begriffe fester Spiele (Spielname, Kategorien, Reihen, Tasten) bleiben deutsch in den Daten
 * und werden erst beim Anzeigen übersetzt. So passen alte und neue Partien in beiden Sprachen.
 */
const STORED: Record<string, string> = {
  // Spielnamen
  Kniffel: 'Yahtzee', Siedler: 'Catan', Arschloch: 'President', 'Rommé': 'Rummy', 'Anderes Spiel': 'Other game',
  // Yahtzee-Block (Milton Bradley)
  Einser: 'Aces', Zweier: 'Twos', Dreier: 'Threes', Vierer: 'Fours', 'Fünfer': 'Fives', Sechser: 'Sixes',
  Dreierpasch: '3 of a kind', Viererpasch: '4 of a kind', 'Kleine Straße': 'Sm. Straight', 'Große Straße': 'Lg. Straight', 'Kniffel-Bonus': 'Yahtzee Bonus',
  // Qwixx
  Rot: 'Red', Gelb: 'Yellow', 'Grün': 'Green', Blau: 'Blue', 'Fehlwürfe': 'Penalties',
  // Binokel
  Meldung: 'Meld', Meldungen: 'Meld', Stiche: 'Tricks', Abgehen: 'Concede', Verfehlt: 'Bid missed',
  // Skat-Farben (ISkO englisch), Schocken-Würfe
  Karo: 'Diamonds', Herz: 'Hearts', Pik: 'Spades', Kreuz: 'Clubs', 'Straße': 'Straight', Zahl: 'Number', 'Schock aus': 'Schock out',
  // Tasten und Einheiten
  Raus: 'Out', Ausgleich: 'Balance', Verloren: 'Lost', 'Wer spielt?': 'Who plays?',
  Punkte: 'Points', Platz: 'Place', Siegpunkte: 'Victory points'
};
export const shown = (s: string): string => (isEn ? STORED[s] ?? s : s);
