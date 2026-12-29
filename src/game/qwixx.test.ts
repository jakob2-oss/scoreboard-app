import { describe, expect, it } from 'vitest';
import type { Player } from '../model/types';
import type { Clock } from '../lib/id';
import { createGame, liveRounds, roundFull, scoreOf } from './engine';
import { gameDef } from './games';
import { canCross, closedBy, closedRows, crossCount, fehlOf, isQxFull, maskOf, qxFehl, qxOver, qxSettle, qxTap, LOCK, has } from './qwixx';

const clock = (): Clock => { let n = 0, t = Date.UTC(2026, 0, 1); return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() }; };
const players = (...names: string[]): Player[] => names.map((name, i) => ({ id: 'p' + i, name, color: '#000', createdAt: '', updatedAt: '' }));
const start = () => { const c = clock(); return { c, s: createGame(gameDef('qwixx')!.template, players('Anna', 'Ben', 'Cleo'), c) }; };
/** Zahl auf dem Zettel antippen (Rot/Gelb: 2 ist Feld 0, Grün/Blau: 12 ist Feld 0) */
const idx = (row: string, n: number) => (row === 'gruen' || row === 'blau' ? 12 - n : n - 2);

describe('Qwixx mit ganzem Zettel', () => {
  it('ist für neue Partien Standard', () => { expect(isQxFull(start().s)).toBe(true); });
  it('Kreuze nur nach rechts, Übersprungenes ist weg, Punkte wie auf dem Block', () => {
    let { s, c } = start();
    for (const n of [2, 3, 5, 6, 8]) s = qxTap(s, 'p0', 'rot', idx('rot', n), c);
    expect(crossCount(maskOf(s, 'p0', 'rot'))).toBe(5);
    expect(canCross(s, 'p0', 'rot', idx('rot', 4))).toBe(false);
    expect(qxTap(s, 'p0', 'rot', idx('rot', 4), c)).toBe(s);
    s = qxFehl(s, 'p0', 1, c);
    const r = liveRounds(s)[0].id;
    expect(scoreOf(s, r, 'p0')).toBe(15 - 5);
    // Grün läuft von 12 abwärts
    s = qxTap(s, 'p0', 'gruen', idx('gruen', 12), c); s = qxTap(s, 'p0', 'gruen', idx('gruen', 9), c);
    expect(canCross(s, 'p0', 'gruen', idx('gruen', 11))).toBe(false);
    expect(scoreOf(s, r, 'p0')).toBe(15 + 3 - 5);
  });
  it('die letzte Zahl geht immer, schließt aber erst ab fünf Kreuzen; mit ihr kommt das Schloss, die Reihe ist für alle zu', () => {
    let { s, c } = start();
    for (const n of [2, 3, 4]) s = qxTap(s, 'p1', 'gelb', idx('gelb', n), c);
    expect(canCross(s, 'p1', 'gelb', 10)).toBe(true);
    s = qxTap(s, 'p1', 'gelb', 10, c);
    expect(has(maskOf(s, 'p1', 'gelb'), 10)).toBe(true);
    expect(has(maskOf(s, 'p1', 'gelb'), LOCK)).toBe(false);
    expect(closedRows(s)).toEqual([]);
    expect(scoreOf(s, liveRounds(s)[0].id, 'p1')).toBe(10);
    for (const n of [2, 3, 4, 5]) s = qxTap(s, 'p0', 'rot', idx('rot', n), c);
    s = qxTap(s, 'p0', 'rot', idx('rot', 6), c);
    s = qxTap(s, 'p0', 'rot', 10, c);
    expect(has(maskOf(s, 'p0', 'rot'), LOCK)).toBe(true);
    expect(crossCount(maskOf(s, 'p0', 'rot'))).toBe(7); // sechs Zahlen und das Schloss
    expect(scoreOf(s, liveRounds(s)[0].id, 'p0')).toBe(28);
    expect(closedBy(s, 'rot')).toEqual(['p0']);
    expect(canCross(s, 'p1', 'rot', 0)).toBe(false);
    // letztes Kreuz wieder weg: Schloss auch, Reihe wieder offen
    s = qxTap(s, 'p0', 'rot', 10, c);
    expect(closedRows(s)).toEqual([]);
    expect(crossCount(maskOf(s, 'p0', 'rot'))).toBe(5);
  });
  it('zwei schließen dieselbe Reihe gleichzeitig: mitschließen nur mit der letzten Zahl und ab fünf Kreuzen', () => {
    let { s, c } = start();
    for (const n of [2, 3, 4, 5, 6]) s = qxTap(s, 'p0', 'gelb', idx('gelb', n), c);
    for (const n of [3, 5, 7, 8, 9]) s = qxTap(s, 'p1', 'gelb', idx('gelb', n), c);
    for (const n of [2, 4]) s = qxTap(s, 'p2', 'gelb', idx('gelb', n), c);
    s = qxTap(s, 'p0', 'gelb', 10, c);
    expect(closedBy(s, 'gelb')).toEqual(['p0']);
    expect(canCross(s, 'p1', 'gelb', idx('gelb', 10))).toBe(false); // normale Zahl in geschlossener Reihe
    expect(canCross(s, 'p2', 'gelb', 10)).toBe(false); // nur zwei Kreuze
    expect(canCross(s, 'p1', 'gelb', 10)).toBe(true);
    s = qxTap(s, 'p1', 'gelb', 10, c);
    expect(closedBy(s, 'gelb')).toEqual(['p0', 'p1']);
    expect(closedRows(s)).toEqual(['gelb']);
    expect(scoreOf(s, liveRounds(s)[0].id, 'p1')).toBe(28);
  });
  it('nur das letzte Kreuz lässt sich wegnehmen', () => {
    let { s, c } = start();
    s = qxTap(s, 'p1', 'blau', idx('blau', 11), c); s = qxTap(s, 'p1', 'blau', idx('blau', 7), c);
    expect(qxTap(s, 'p1', 'blau', idx('blau', 11), c)).toBe(s);
    s = qxTap(s, 'p1', 'blau', idx('blau', 7), c);
    expect(crossCount(maskOf(s, 'p1', 'blau'))).toBe(1);
  });
  it('Spielende beim vierten Fehlwurf oder bei zwei geschlossenen Reihen; Auswerten füllt mit 0', () => {
    let { s, c } = start();
    for (let k = 0; k < 4; k++) s = qxFehl(s, 'p2', 1, c);
    expect(qxFehl(s, "p2", 1, c)).toBe(s);
    expect(fehlOf(s, 'p2')).toBe(4);
    expect(qxOver(s)).toBe(true);
    s = qxFehl(s, 'p2', -1, c);
    expect(qxOver(s)).toBe(false);
    for (const row of ['rot', 'gelb']) { for (const n of [2, 3, 4, 5, 6, 12]) s = qxTap(s, 'p0', row, idx(row, n), c); }
    expect(closedRows(s)).toEqual(['rot', 'gelb']);
    expect(qxOver(s)).toBe(true);
    const r = liveRounds(s)[0].id;
    expect(roundFull(s, r)).toBe(false);
    s = qxSettle(s, c);
    expect(roundFull(s, r)).toBe(true);
    expect(scoreOf(s, r, 'p1')).toBe(0);
  });
});
