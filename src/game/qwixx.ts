import { tr } from '../i18n';
import type { GameState } from './engine';
import { fieldOf, liveRounds, seated, setField, sheetOf } from './engine';
import type { Clock } from '../lib/id';

/**
 * Qwixx mit ganzem Zettel: jedes Kreuz wird einzeln gesetzt. Gespeichert je Spieler und Reihe als Bitmaske im Feld
 * `<reihe>X` (Bit 0 bis 10 die Zahlen in Zettel-Reihenfolge, Bit 11 das Schloss). Die Zahl der Kreuze steht wie beim
 * Endstand im Feld der Reihe, so rechnen Punkte, Bestenlisten und Abgleich unverändert.
 */
export const QX_ROWS = ['rot', 'gelb', 'gruen', 'blau'] as const;
export type QxRow = typeof QX_ROWS[number];
export const LOCK = 11;
const UP = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Zahlen einer Reihe in Zettel-Reihenfolge: Rot und Gelb aufsteigend, Grün und Blau absteigend */
export const qxNumbers = (row: string) => (row === 'gruen' || row === 'blau' ? [...UP].reverse() : UP);
export const maskKey = (row: string) => row + 'X';

/** Partie mit ganzem Zettel (Vorlage mit `full`); ohne bleibt Qwixx beim Endstand */
export const isQxFull = (s: GameState) => !!sheetOf(s) && !!s.game.rules.params?.full;
const ref = (s: GameState) => liveRounds(s)[0]?.id ?? null;

export const maskOf = (s: GameState, pid: string, row: string) => { const r = ref(s); return r ? fieldOf(s, r, pid, maskKey(row)) ?? 0 : 0; };
export const has = (mask: number, i: number) => (mask & (1 << i)) !== 0;
export const crossCount = (mask: number) => { let n = 0; for (let i = 0; i <= LOCK; i++) if (has(mask, i)) n++; return n; };
/** Letztes Kreuz der Reihe (Zahlen), −1 ohne */
export const lastCross = (mask: number) => { for (let i = 10; i >= 0; i--) if (has(mask, i)) return i; return -1; };
export const fehlOf = (s: GameState, pid: string) => { const r = ref(s); return r ? fieldOf(s, r, pid, 'fehl') ?? 0 : 0; };

/** Wer die Reihe geschlossen hat (Schloss angekreuzt) */
export const closedBy = (s: GameState, row: string) => seated(s).filter(p => has(maskOf(s, p.id, row), LOCK)).map(p => p.id);
export const closedRows = (s: GameState) => QX_ROWS.filter(r => closedBy(s, r).length > 0);

/** Lässt sich Feld i ankreuzen? Nur rechts vom letzten Kreuz und solange die Reihe offen ist. Die letzte Zahl geht
 *  immer, schließt die Reihe aber nur ab fünf Kreuzen davor (dann kommt das Schloss dazu). Hat jemand anderes die
 *  Reihe gerade geschlossen, darf man sie im selben Wurf mitschließen: dann nur noch die letzte Zahl, ab fünf Kreuzen. */
export function canCross(s: GameState, pid: string, row: string, i: number): boolean {
  const m = maskOf(s, pid, row);
  if (i < 0 || i > 10 || has(m, i) || i <= lastCross(m)) return false;
  return !closedBy(s, row).length || (i === 10 && canLock(s, pid, row));
}
/** Schließt das Kreuz auf der letzten Zahl die Reihe? Erst ab fünf Kreuzen in der Reihe */
export const canLock = (s: GameState, pid: string, row: string) => crossCount(maskOf(s, pid, row) & ((1 << LOCK) - 1)) >= 5;
/** Feld i lässt sich wieder wegnehmen, wenn es das letzte Kreuz der Reihe ist */
export const canUncross = (s: GameState, pid: string, row: string, i: number) => { const m = maskOf(s, pid, row); return has(m, i) && lastCross(m) === i; };

/** Spielende: vierter Fehlwurf oder zwei geschlossene Reihen */
export const qxOver = (s: GameState) => closedRows(s).length >= 2 || seated(s).some(p => fehlOf(s, p.id) >= 4);

/** Alle Reihen eines Spielers zählen ab dem ersten Kreuz als 0 (sonst gälte das Ergebnis als unvollständig) */
function complete(s: GameState, r: string, pid: string, clock: Clock): GameState {
  let ng = s;
  for (const row of sheetOf(s) ?? []) if (fieldOf(ng, r, pid, row.key) === null) ng = setField(ng, r, pid, row.key, 0, clock);
  return ng;
}
const write = (s: GameState, r: string, pid: string, row: string, mask: number, clock: Clock) =>
  setField(setField(s, r, pid, maskKey(row), mask, clock), r, pid, row, crossCount(mask), clock);

/** Feld ankreuzen oder (als letztes Kreuz) wieder wegnehmen. Mit der letzten Zahl kommt das Schloss dazu. */
export function qxTap(s: GameState, pid: string, row: string, i: number, clock: Clock): GameState {
  const r = ref(s); if (!r) return s;
  const m = maskOf(s, pid, row);
  if (canUncross(s, pid, row, i)) return complete(write(s, r, pid, row, m & ~(1 << i) & ~(i === 10 ? 1 << LOCK : 0), clock), r, pid, clock);
  if (!canCross(s, pid, row, i)) return s;
  return complete(write(s, r, pid, row, m | (1 << i) | (i === 10 && canLock(s, pid, row) ? 1 << LOCK : 0), clock), r, pid, clock);
}

/** Fehlwurf dazu (höchstens vier) oder mit −1 wieder weg */
export function qxFehl(s: GameState, pid: string, d: 1 | -1, clock: Clock): GameState {
  const r = ref(s); if (!r) return s;
  const n = Math.max(0, Math.min(4, fehlOf(s, pid) + d));
  if (n === fehlOf(s, pid)) return s;
  return complete(setField(s, r, pid, 'fehl', n, clock), r, pid, clock);
}

/** Vor dem Auswerten: wer noch gar nichts hat, steht mit 0 da */
export function qxSettle(s: GameState, clock: Clock): GameState {
  const r = ref(s); if (!r) return s;
  return seated(s).reduce((g, p) => complete(g, r, p.id, clock), s);
}

/** Name der Reihe in der aktuellen Sprache */
export const qxName = (row: string) => ({ rot: tr('Rot', 'Red'), gelb: tr('Gelb', 'Yellow'), gruen: tr('Grün', 'Green'), blau: tr('Blau', 'Blue') } as Record<string, string>)[row] ?? row;
