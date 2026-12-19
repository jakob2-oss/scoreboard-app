import { describe, expect, it } from 'vitest';
import type { Player } from '../model/types';
import type { Clock } from '../lib/id';
import { TPL } from '../test/fixtures';
import { GAMES } from '../game/games';
import { createGame, seated, setPhase, setScore, type GameState } from '../game/engine';
import { raceSeries, smoothPath } from './RaceChart';

function testClock(): Clock {
  let n = 0; let t = Date.UTC(2026, 0, 1);
  return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() };
}
const ps = (...names: string[]): Player[] => names.map((name, i) => ({ id: 'p' + i, name, color: '#000', createdAt: '', updatedAt: '' }));
function play(s: GameState, values: number[], c: Clock): GameState {
  let id = 'new';
  seated(s).forEach((p, i) => { const r = setScore(s, id, p.id, values[i], c); s = r.state; id = r.roundId!; });
  return s;
}
const tpl = (key: string) => GAMES.find(g => g.template.key === key)!.template;

describe('Verlauf am Spielende', () => {
  it('Punktespiele: laufende Summe ab zwei Runden', () => {
    const c = testClock();
    let s = createGame(TPL.free, ps('A', 'B'), c);
    s = play(s, [10, 5], c);
    expect(raceSeries(s)).toBeNull();
    s = play(s, [-3, 20], c);
    expect(raceSeries(s)).toEqual({ kind: 'points', lines: { p0: [0, 10, 7], p1: [0, 5, 25] } });
  });
  it('Phase 10: geschaffte Phasen je Runde', () => {
    const c = testClock();
    let s = createGame(tpl('phase10'), ps('A', 'B'), c);
    for (const [a, b] of [[true, false], [true, true]]) {
      const r = setPhase(s, 'new', 'p0', a, c); s = r.state;
      s = setPhase(s, r.roundId, 'p1', b, c).state;
      s = setScore(s, r.roundId, 'p0', 5, c).state; s = setScore(s, r.roundId, 'p1', 30, c).state;
    }
    expect(raceSeries(s)).toEqual({ kind: 'phases', lines: { p0: [0, 1, 2], p1: [0, 0, 1] } });
  });
  it('Kniffel hat keinen Verlauf', () => {
    const c = testClock();
    expect(raceSeries(createGame(tpl('kniffel'), ps('A', 'B'), c))).toBeNull();
  });
});

describe('Weiche Linien', () => {
  it('Kurven durch alle Punkte, Lücken trennen, gerade Strecken bleiben flach', () => {
    const d = smoothPath([[0, 10], [10, 20], [20, 20], null, [40, 5], [50, 6]]);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d).toContain('C');
    expect(d).toContain('20.0 20.0');
    expect(d.endsWith('L50.0 6.0')).toBe(true);
  });
});
