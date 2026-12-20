import { describe, expect, it } from 'vitest';
import { classPoints, gameMedals, playerClass } from './awards';
import type { HistGame } from './stats';

let day = 0;
const g = (key: string, rs: [string, number, number, Record<string, number>?][]): HistGame => ({
  id: key + ++day, key, name: key, finishedAt: `2026-01-${String(day).padStart(2, '0')}T12:00:00Z`,
  results: rs.map(([playerId, place, total, extra]) => ({ playerId, place, total, ...(extra ? { extra } : {}) }))
});
const steps = (list: HistGame[], pid: string, key: string) => gameMedals(list, pid).find(m => m.key === key)!;

describe('Klassen', () => {
  it('1 Punkt je Partie und 1 je geschlagenem Mitspieler', () => {
    const list = [g('uno', [['a', 1, 0], ['b', 2, 0], ['c', 3, 0]]), g('uno', [['a', 2, 0], ['b', 2, 0], ['c', 1, 0]])];
    expect(classPoints(list, 'a')).toBe(3 + 1);
    expect(classPoints(list, 'b')).toBe(2 + 1);
    expect(playerClass(list, 'a')).toMatchObject({ level: 1, next: 10 });
  });
  it('Aufstieg ab 10 Punkten', () => {
    const list = Array.from({ length: 4 }, () => g('uno', [['a', 1, 0], ['b', 2, 0], ['c', 3, 0]]));
    expect(playerClass(list, 'a')).toMatchObject({ level: 2, points: 12, from: 10, next: 30 });
  });
});

describe('Spiel-Auszeichnungen', () => {
  it('Wizard nach getroffenen Ansagen, erste Partie je Stufe', () => {
    const a = g('wizard', [['a', 1, 200, { rounds: 15, hits: 12 }], ['b', 2, 100, { rounds: 15, hits: 5 }]]);
    const b = g('wizard', [['a', 1, 300, { rounds: 15, hits: 15 }], ['b', 2, 100, { rounds: 15, hits: 5 }]]);
    const m = steps([a, b], 'a', 'wizard');
    expect(m.steps.map(s => s.hit?.gameId)).toEqual([a.id, b.id, b.id]);
    expect(m.steps[2].hit!.value).toBe('100 %');
    expect(steps([g('wizard', [['a', 2, 0, { rounds: 15, hits: 15 }], ['b', 1, 0]])], 'a', 'wizard').steps[0].hit).toBeNull();
  });
  it('Wizard erst ab 10 Runden', () => {
    expect(steps([g('wizard', [['a', 1, 0, { rounds: 8, hits: 8 }], ['b', 2, 0]])], 'a', 'wizard').steps[0].hit).toBeNull();
  });
  it('Kniffel mit Zusatz-Kniffel braucht mehr Punkte', () => {
    expect(steps([g('kniffel', [['a', 1, 300], ['b', 2, 200]])], 'a', 'kniffel').steps.map(s => !!s.hit)).toEqual([true, true, false]);
    expect(steps([g('kniffel', [['a', 2, 300], ['b', 1, 320]])], 'a', 'kniffel').steps[0].hit).toBeNull();
    // ohne Zusatzfelder: 270 Bronze, 300 Silber, 340 Gold
    expect(steps([g('kniffel', [['a', 1, 299], ['b', 2, 200]])], 'a', 'kniffel').steps.map(s => !!s.hit)).toEqual([true, false, false]);
    expect(steps([g('kniffel', [['a', 1, 340], ['b', 2, 200]])], 'a', 'kniffel').steps.map(s => !!s.hit)).toEqual([true, true, true]);
    expect(steps([g('kniffel', [['a', 1, 300, { xk: 1 }], ['b', 2, 200, { xk: 1 }]])], 'a', 'kniffel').steps.map(s => !!s.hit)).toEqual([true, false, false]);
     // Eine Partie mit Extra-Kniffeln hebt die Schwellen nur für diese Partie, nicht für alle anderen
    const mixed = [g('kniffel', [['a', 1, 300, { xk: 1 }], ['b', 2, 200, { xk: 1 }]]), { ...g('kniffel', [['a', 1, 305], ['b', 2, 200]]), id: 'k2', finishedAt: '2026-12-02T20:00' }];
    expect(steps(mixed, 'a', 'kniffel').steps.map(s => !!s.hit)).toEqual([true, true, false]);
  });
  it('Rommé: Sieg, ab 8 Runden, Anteil gewonnener Runden', () => {
    const won = g('romme', [['a', 1, 20, { rn: 10, wins: 7 }], ['b', 2, 90, { rn: 10, wins: 4 }]]);
    expect(steps([won], 'a', 'romme').steps.map(s => !!s.hit)).toEqual([true, false, false]);
    expect(steps([won], 'b', 'romme').steps[0].hit).toBeNull();
    // zu dritt reichen weniger Runden: 7 von 10 ist Silber
    const three = g('romme', [['a', 1, 20, { rn: 10, wins: 7 }], ['b', 2, 90], ['c', 3, 120]]);
    expect(steps([three], 'a', 'romme').steps.map(s => !!s.hit)).toEqual([true, true, false]);
    expect(steps([three], 'a', 'romme').steps[0].rule).toBe('Sieg mit gewonnenen Runden: 70 % zu zweit, 55 % zu dritt, 45 % zu viert, 40 % ab fünf; ab 8 Runden');
  });
  it('Phase 10: Gold nur ohne Fehlversuch', () => {
    const m = steps([g('phase10', [['a', 1, 50, { ph: 10, fail: 1 }], ['b', 2, 90, { ph: 8, fail: 3 }]])], 'a', 'phase10');
    expect(m.steps.map(s => !!s.hit)).toEqual([true, true, false]);
  });
  it('Binokel: nie abgegangen, dann Anteil als Spielmacher', () => {
    const ok = g('binokel', [['a', 1, 1000, { roles: 10, sp: 6, ab: 0 }], ['b', 2, 600, { roles: 8, sp: 2, ab: 1 }], ['c', 3, 400]]);
    expect(steps([ok], 'a', 'binokel').steps.map(s => !!s.hit)).toEqual([true, true, true]);
    const ab = g('binokel', [['a', 1, 1000, { roles: 8, sp: 4, ab: 1 }], ['b', 2, 600]]);
    expect(steps([ab], 'a', 'binokel').steps[0].hit).toBeNull();
  });
  it('Arschloch: Sieg ohne Arschloch, dann Anteil Präsident', () => {
    const m = steps([g('arschloch', [['a', 1, 0, { rn: 10, praes: 6, arsch: 0 }], ['b', 2, 0, { rn: 10, praes: 1, arsch: 4 }], ['c', 3, 0]])], 'a', 'arschloch');
    expect(m.steps.map(s => !!s.hit)).toEqual([true, true, false]);
  });
  it('Chic: wenige Deckel und eiskalt im letzten Duell', () => {
    const m = steps([g('chic', [['a', 1, 0, { taken: 0, tot: 13, clutch: 1 }], ['b', 1, 0, { taken: 4, tot: 13 }], ['c', 3, 0, { taken: 9, tot: 13 }]])], 'a', 'chic');
    expect(m.steps.every(s => s.hit)).toBe(true);
    expect(m.special[0].hit).not.toBeNull();
  });
  it('Spiele ohne Kennzahl: Siege in Folge', () => {
    // zu zweit 4, 6, 8 Siege in Folge
    const list = Array.from({ length: 6 }, () => g('siedler', [['a', 1, 0], ['b', 2, 0]]));
    expect(steps(list, 'a', 'siedler').steps.map(s => s.hit?.gameId)).toEqual([list[3].id, list[5].id, undefined]);
    const eight = Array.from({ length: 8 }, () => g('siedler', [['a', 1, 0], ['b', 2, 0]]));
    expect(steps(eight, 'a', 'siedler').steps[2].hit?.gameId).toBe(eight[7].id);
    // zu viert 2, 3, 4
    const four = Array.from({ length: 4 }, () => g('siedler', [['a', 1, 0], ['b', 2, 0], ['c', 3, 0], ['d', 4, 0]]));
    expect(steps(four, 'a', 'siedler').steps.map(s => s.hit?.gameId)).toEqual([four[1].id, four[2].id, four[3].id]);
    expect(steps(four, 'a', 'siedler').steps[0].rule).toBe('Siege in Folge: 4 zu zweit, 3 zu dritt, 2 ab vier');
  });
  it('Pech: dreimal in Folge Letzter', () => {
    const list = [g('uno', [['a', 2, 0], ['b', 1, 0]]), g('uno', [['a', 2, 0], ['b', 1, 0]]), g('uno', [['a', 1, 0], ['b', 2, 0]]), g('uno', [['a', 2, 0], ['b', 1, 0]])];
    expect(steps(list, 'a', 'uno').bad[0].hit).toBeNull();
    expect(steps([...list, list[0], list[1]].map((x, i) => ({ ...x, id: 'x' + i, finishedAt: `2026-02-0${i + 1}` })), 'a', 'uno').bad[0].hit).not.toBeNull();
  });
  it('Schafkopf und Doppelkopf vorerst ohne', () => {
    expect(gameMedals([g('schafkopf', [['a', 1, 0], ['b', 2, 0]])], 'a')).toEqual([]);
  });
});
