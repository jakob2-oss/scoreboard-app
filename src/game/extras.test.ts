import { describe, expect, it } from 'vitest';
import type { Clock } from '../lib/id';
import type { Player } from '../model/types';
import { createGame, giveTokens, liveRounds, seated, sendOut, setScore, type GameState } from './engine';
import { gameDef } from './games';
import { resultExtras } from './extras';

function clock(): Clock { let n = 0, t = Date.UTC(2026, 0, 1); return { uid: () => 'id' + ++n, now: () => new Date(t += 1000).toISOString() }; }
const players = (...names: string[]): Player[] => names.map((name, i) => ({ id: 'p' + i, name, color: '#000', createdAt: '', updatedAt: '' }));
function play(s: GameState, values: number[], c: Clock) {
  let id = 'new';
  seated(s).forEach((p, i) => { const r = setScore(s, id, p.id, values[i], c); s = r.state; id = r.roundId!; });
  return s;
}

describe('Kennzahlen für Auszeichnungen', () => {
  it('Kniffel: Extra-Kniffel zählen nur, wenn sie eingetragen sind', () => {
    const c = clock(), kn = gameDef('kniffel')!.template;
    const t = { ...kn, params: { ...kn.params, categories: [...kn.params!.categories!, { label: 'Yahtzee Bonus', section: 'low' as const, quick: [100], extra: true }] } };
    let s = createGame(t, players('A', 'B'), c);
    const chance = liveRounds(s).find(r => r.cat?.label === 'Chance')!;
    s = setScore(s, chance.id, 'p0', 20, c).state;
    expect(resultExtras(s).p0.xk).toBeUndefined();
    s = setScore(s, liveRounds(s).find(r => r.cat?.extra)!.id, 'p1', 100, c).state;
    expect(resultExtras(s).p0.xk).toBe(1);
  });
  it('Skyjo: Rundensieg hat die wenigsten Punkte, Gleichstand aller zählt nicht', () => {
    const c = clock();
    let s = createGame(gameDef('skyjo')!.template, players('A', 'B'), c);
    s = play(s, [3, 10], c); s = play(s, [12, 4], c); s = play(s, [5, 5], c); s = play(s, [1, 9], c);
    const ex = resultExtras(s);
    expect(ex.p0.rw).toBe(2); expect(ex.p1.rw).toBe(1); expect(ex.p0.v).toBe(3);
  });
  it('Uno: Rundensieg hat die meisten Punkte', () => {
    const c = clock();
    let s = createGame(gameDef('uno')!.template, players('A', 'B', 'C'), c);
    s = play(s, [40, 0, 0], c); s = play(s, [0, 25, 0], c);
    expect(resultExtras(s).p0.rw).toBe(1);
  });
  it('Chic: eiskalt, wer sich im letzten Duell rausschickt', () => {
    const c = clock();
    let s = createGame(gameDef('chic')!.template, players('A', 'B', 'C'), c);
    s = giveTokens(s, 'p0', 5, null, c); s = giveTokens(s, 'p1', 3, null, c);
    s = sendOut(s, 'p0', c); s = sendOut(s, 'p2', c);
    const ex = resultExtras(s);
    expect(ex.p2.clutch).toBe(1); expect(ex.p0.clutch).toBeUndefined();
    expect(ex.p0.taken).toBe(5); expect(ex.p2.taken).toBe(0); expect(ex.p2.tot).toBe(13);
  });
});
