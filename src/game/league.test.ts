import { describe, expect, it } from 'vitest';
import { currentDay, dayRanks, leagueMoves, leaguePlaces, leagueTable, moveFixture, moveTargets, nextSeason, recordFixture, restDay, roundRobin, scheduleDays, seasonDone, setFixture, setTwice, type League } from './league';
import type { HistGame } from './stats';

const uidGen = () => { let n = 0; return () => 'f' + (++n); };
let gid = 0;
const game = (at: string, ...ids: string[]): HistGame => ({ id: 'g' + (++gid), key: 'k', name: 'K', finishedAt: at, results: ids.map((playerId, i) => ({ playerId, total: 0, place: i + 1 })) });

describe('Liga mit freien Spieltagen', () => {
  const l: League = { players: ['a', 'b', 'c', 'd'] };
  it('Ligapunkte je Spieltag nach Platz, wer fehlt bekommt 0', () => {
    const games = [game('2026-12-01T20:00', 'a', 'b', 'c'), game('2026-12-01T21:00', 'b', 'a', 'c'), game('2026-12-01T22:00', 'a', 'c', 'b'),
      game('2026-12-08T20:00', 'd', 'c', 'b')];
    // Tag 1: a 3+2+3, b 2+3+1, c 1+1+2 → a 4, b 3, c 2 Ligapunkte; Tag 2: d 4, c 3, b 2, a fehlt
    expect(dayRanks(games.slice(0, 3), l.players, [3, 2, 1])).toEqual({ a: 1, b: 2, c: 3 });
    const t = leagueTable(l, games, [3, 2, 1]);
    expect(t.map(r => [r.playerId, r.points, r.present, r.dayWins])).toEqual([['b', 5, 2, 0], ['c', 5, 2, 0], ['a', 4, 1, 1], ['d', 4, 1, 1]]);
    expect(Object.fromEntries(t.map(r => [r.playerId, r.points]))).toEqual({ a: 4, b: 5, c: 5, d: 4 });
    expect(t[0].points).toBe(5);
    // Gleiche Punkte, mehr Tagessiege vorn
    expect(t.slice(2).map(r => r.playerId)).toEqual(['a', 'd']);
    expect(leaguePlaces(t)).toEqual([1, 1, 3, 3]);
  });
  it('Streichergebnis: der schlechteste Spieltag zählt nicht', () => {
    const games = [game('2026-12-01T20:00', 'a', 'b'), game('2026-12-08T20:00', 'b', 'a'), game('2026-12-15T20:00', 'b', 'a')];
    const t = leagueTable({ ...l, drop: 1 }, games, [3, 2, 1]);
    const a = t.find(r => r.playerId === 'a')!, c = t.find(r => r.playerId === 'c')!;
    expect([a.points, a.dropped]).toEqual([7, 3]);       // 4 + 3 + 3, eine 3 gestrichen
    expect([c.points, c.present]).toEqual([0, 0]);       // nie dabei, steht trotzdem in der Tabelle
    expect(t).toHaveLength(4);
  });
  it('Bewegung seit dem letzten Spieltag und Saisonende', () => {
    const games = [game('2026-12-01T20:00', 'a', 'b', 'c', 'd'), game('2026-12-08T20:00', 'd', 'c', 'b', 'a'), game('2026-12-08T21:00', 'd', 'c', 'b', 'a')];
    const mv = leagueMoves(l, games, [3, 2, 1]);
    expect(mv.d).toBeGreaterThan(0);
    expect(mv.b).toBeLessThan(0);
    expect(seasonDone({ ...l, days: 2 }, 1)).toBe(false);
    expect(seasonDone({ ...l, days: 2 }, 2)).toBe(true);
    expect(seasonDone(l, 9)).toBe(false);                // offen: endet nie von selbst
  });
});

describe('Liga jeder gegen jeden', () => {
  it('Spielplan: jeder gegen jeden genau einmal, je Spieltag höchstens ein Duell, Rückrunde gespiegelt', () => {
    const s = roundRobin(['a', 'b', 'c', 'd', 'e'], true, uidGen());
    expect(scheduleDays(s)).toBe(10);
    const pairs = s.filter(f => f.day <= 5).map(f => [f.a, f.b].sort().join(''));
    expect(new Set(pairs).size).toBe(10);
    for (let d = 1; d <= 10; d++) { const ids = s.filter(f => f.day === d).flatMap(f => [f.a, f.b]); expect(new Set(ids).size).toBe(ids.length); }
    expect(restDay({ players: ['a', 'b', 'c', 'd', 'e'], schedule: s }, 1)).toHaveLength(1);
    const first = s[0], back = s.find(f => f.day > 5 && f.a === first.b && f.b === first.a);
    expect(back).toBeTruthy();
  });
  it('Sieg 3, Unentschieden 1; Ergebnis aus der Partie oder von Hand; Rückrunde nachträglich', () => {
    const uid = uidGen();
    let l: League = { players: ['a', 'b', 'c', 'd'], schedule: roundRobin(['a', 'b', 'c', 'd'], false, uid) };
    const [f1, f2] = l.schedule!.filter(f => f.day === 1);
    l = recordFixture(l, f1.id, 'g1', [{ playerId: f1.b, place: 1 }, { playerId: f1.a, place: 2 }]);
    l = setFixture(l, f2.id, 'draw');
    expect(currentDay(l.schedule!)).toBe(2);
    const t = leagueTable(l, [], [3, 2, 1]);
    expect(t[0]).toMatchObject({ playerId: f1.b, points: 3, wins: 1, played: 1 });
    expect(t.find(r => r.playerId === f2.a)).toMatchObject({ points: 1, draws: 1 });
    l = setFixture(l, f2.id, null);
    expect(leagueTable(l, [], [3, 2, 1]).find(r => r.playerId === f2.a)!.played).toBe(0);
    l = setTwice(l, true, uid);
    expect(scheduleDays(l.schedule!)).toBe(6);
    l = setTwice(l, false, uid);
    expect(scheduleDays(l.schedule!)).toBe(3);
    expect(seasonDone(l, 0)).toBe(false);
    for (const f of l.schedule!) l = setFixture(l, f.id, 'a');
    expect(seasonDone(l, 0)).toBe(true);
    const n = nextSeason(l, 'a', uid);
    expect(n).toMatchObject({ season: 2, holder: 'a' });
    expect(n.schedule!.every(f => !f.result)).toBe(true);
  });

});

describe('Duelle verlegen', () => {
  it('offene Duelle wandern auf offene Spieltage oder ans Ende, leere Spieltage fallen weg', () => {
    const uid = uidGen();
    let l: League = { players: ['a', 'b', 'c', 'd'], schedule: roundRobin(['a', 'b', 'c', 'd'], false, uid) };
    const [f1, f2] = l.schedule!.filter(f => f.day === 1);
    expect(moveTargets(l, f1.id)).toEqual([2, 3, 4]);
    l = moveFixture(l, f1.id, 4);
    expect(l.schedule!.find(f => f.id === f1.id)!.day).toBe(4);
    l = setFixture(l, l.schedule!.find(f => f.day === 2)!.id, 'a');
    expect(moveTargets(l, f2.id)).toEqual([2, 3, 4, 5]);
    l = moveFixture(l, f2.id, 4);
    expect(scheduleDays(l.schedule!)).toBe(3);
    expect(l.schedule!.filter(f => f.day === 3).map(f => f.id)).toContain(f1.id);
    const done = l.schedule!.find(f => f.result)!;
    expect(moveTargets(l, done.id)).toEqual([]);
    expect(moveFixture(l, done.id, 3)).toBe(l);
  });
  it('Rückrunde lässt sich nach dem Verlegen wieder abschalten', () => {
    const uid = uidGen();
    let l: League = { players: ['a', 'b', 'c', 'd'], twice: true, schedule: roundRobin(['a', 'b', 'c', 'd'], true, uid) };
    l = moveFixture(l, l.schedule![0].id, 7);
    l = setTwice(l, false, uid);
    expect(l.schedule!.length).toBe(6);
    expect(l.schedule!.every(f => f.leg !== 2)).toBe(true);
  });
});
