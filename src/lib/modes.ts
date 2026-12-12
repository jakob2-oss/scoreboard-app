/**
 * Eingabe je Spiel: „block“ ist die eigens gestaltete Oberfläche (z. B. Wizard: Ansagen im Block, Stiche auf einem Blatt),
 * „simple“ die einfache Eingabe pro Spieler. Gemerkt je Spiel auf dem Gerät; ohne Speicher gilt „block“.
 */
export type EntryMode = 'block' | 'simple';
const KEY = (k: string) => 'pz:mode:' + k;
/**
 * Einzelseiten (Eingabe „Einzeln“ und Spielerseiten) sind vorerst überall ausgeblendet; der Code bleibt, um sie Spiel für Spiel
 * zurückzuholen. Der Klicktest schaltet sie mit pz:single = 1 wieder ein, um den alten Weg weiter zu prüfen.
 */
export function singleHidden(): boolean {
  try { return typeof localStorage === 'undefined' || localStorage.getItem('pz:single') !== '1'; } catch { return true; }
}
export function entryMode(key: string): EntryMode {
  if (singleHidden()) return 'block';
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY(key)) === 'simple' ? 'simple' : 'block'; } catch { return 'block'; }
}
export function setEntryMode(key: string, mode: EntryMode) {
  try { localStorage.setItem(KEY(key), mode); } catch { /* privater Modus */ }
}
/** Spiele mit eigener Oberfläche (nur dort gibt es die Wahl) */
export const hasBlockMode = (key: string, scoring: string) => scoring === 'bids' || key === 'wizard';

/** Wie frech der Otter kommentiert: brav (nur freundlich auf der Siegerseite), frech, atzig (cool und artsy) */
export type QuipLevel = 'brav' | 'frech' | 'atzig';
export function quipLevel(): QuipLevel {
  try { const v = localStorage.getItem('pz:quip'); return v === 'brav' || v === 'atzig' ? v : 'frech'; } catch { return 'frech'; }
}
export function setQuipLevel(v: QuipLevel) {
  try { localStorage.setItem('pz:quip', v); } catch { /* privater Modus */ }
}

/** Spielerseiten (eine Seite je Spieler zum Wischen) statt Eingabe direkt im Zettel; ohne Wahl aus */
export function playerPages(): boolean {
  if (singleHidden()) return false;
  try { return typeof localStorage !== 'undefined' && localStorage.getItem('pz:pages') === '1'; } catch { return false; }
}
export function setPlayerPages(on: boolean) {
  try { localStorage.setItem('pz:pages', on ? '1' : '0'); } catch { /* privater Modus */ }
}
