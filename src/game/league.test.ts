import { describe, expect, it } from 'vitest';
import { addFixture, currentDay, dropFixtureGame, pickFixtureGame, leagueMoves, leagueTable, migrateEvent, moveFixture, moveTargets, planDone, recordFixture, removeFixture, restDay, roundRobin, scheduleDays, setFixture, setTwice, swapFixture, swapTargets, type League } from './league';

const uidGen = () => { let n = 0; return () => 'f' + (++n); };

describe('Spielplan jeder gegen jeden', () => {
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
    const t = leagueTable(l);
    expect(t[0]).toMatchObject({ playerId: f1.b, points: 3, wins: 1, played: 1 });
    expect(t.find(r => r.playerId === f2.a)).toMatchObject({ points: 1, draws: 1 });
    l = setFixture(l, f2.id, null);
    expect(leagueTable(l).find(r => r.playerId === f2.a)!.played).toBe(0);
    l = setTwice(l, true, uid);
    expect(scheduleDays(l.schedule!)).toBe(6);
    l = setTwice(l, false, uid);
    expect(scheduleDays(l.schedule!)).toBe(3);
    expect(planDone(l)).toBe(false);
    for (const f of l.schedule!) l = setFixture(l, f.id, 'a');
    expect(planDone(l)).toBe(true);
    expect(Object.keys(leagueMoves(l)).length).toBe(4);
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

/** Alle Paarungen einer Runde als Menge („ab“, „ac“ …) */
const pairSet = (l: League, leg = 1) => l.schedule!.filter(f => (f.leg ?? 1) === leg).map(f => [f.a, f.b].sort().join('')).sort();

describe('Paarungen anpassen', () => {
  it('Gegner tauschen: heute andere Duelle, trotzdem jeder einmal gegen jeden', () => {
    const uid = uidGen();
    let l: League = { players: ['a', 'b', 'c', 'd', 'e', 'f'], schedule: roundRobin(['a', 'b', 'c', 'd', 'e', 'f'], false, uid) };
    const before = pairSet(l);
    const [f1, f2] = l.schedule!.filter(f => f.day === 1);
    const x = f1.a, y = f2.a, a = f1.b, b = f2.b;
    expect(swapTargets(l, f1.id)).toContain(y);
    l = swapFixture(l, f1.id, x, y);
    const n1 = l.schedule!.find(f => f.id === f1.id)!, n2 = l.schedule!.find(f => f.id === f2.id)!;
    expect([n1.a, n1.b].sort()).toEqual([y, a].sort());
    expect([n2.a, n2.b].sort()).toEqual([x, b].sort());
    expect(pairSet(l)).toEqual(before);
    // gespieltes Duell lässt sich nicht mehr tauschen
    l = setFixture(l, f1.id, 'a');
    expect(swapFixture(l, f1.id, n1.a, x)).toBe(l);
  });
  it('Duell löschen und dazunehmen', () => {
    const uid = uidGen();
    let l: League = { players: ['a', 'b', 'c'], schedule: roundRobin(['a', 'b', 'c'], false, uid) };
    const days = scheduleDays(l.schedule!), f = l.schedule![0];
    l = removeFixture(l, f.id);
    expect(l.schedule!).toHaveLength(2);
    expect(scheduleDays(l.schedule!)).toBe(days - 1);   // leerer Spieltag fällt weg
    l = addFixture(l, f.a, f.b, 99, uid);
    expect(l.schedule!).toHaveLength(3);
    expect(l.schedule![2].day).toBe(scheduleDays(l.schedule!));
    expect(addFixture(l, 'a', 'a', 1, uid)).toBe(l);
    expect(addFixture(l, 'a', 'z', 1, uid)).toBe(l);
  });
});

describe('Alte Ligen werden zur Serie', () => {
  it('mit Spielplan bleibt er, freie Spieltage werden eine gewöhnliche Serie', () => {
    const s = roundRobin(['a', 'b'], false, uidGen());
    const old = { id: 'L', name: 'Liga', kind: 'liga', cuts: ['x'], league: { players: ['a', 'b'], schedule: s, season: 2, holder: 'a', twice: false } };
    const m = migrateEvent(old as never) as Record<string, unknown>;
    expect(m.kind).toBe('serie');
    expect(m.cuts).toBeUndefined();
    expect(m.league).toEqual({ players: ['a', 'b'], schedule: s });
    const free = migrateEvent({ id: 'F', kind: 'liga', cuts: [], league: { players: ['a', 'b'], days: 5 } } as never) as Record<string, unknown>;
    expect(free).toMatchObject({ kind: 'serie', league: null });
    const serie = { id: 'S', kind: 'serie' };
    expect(migrateEvent(serie)).toBe(serie);
  });
});

describe('Partie fällt weg', () => {
  it('öffnet das Duell wieder, andere bleiben', () => {
    let l: League = { players: ['a', 'b', 'c'], schedule: roundRobin(['a', 'b', 'c'], false, uidGen()) };
    const [f1, f2] = l.schedule!;
    l = recordFixture(l, f1.id, 'g1', [{ playerId: f1.a, place: 1 }, { playerId: f1.b, place: 2 }]);
    l = recordFixture(l, f2.id, 'g2', [{ playerId: f2.a, place: 2 }, { playerId: f2.b, place: 1 }]);
    const d = dropFixtureGame(l, 'g1');
    expect(d.schedule!.find(f => f.id === f1.id)!.result).toBeNull();
    expect(d.schedule!.find(f => f.id === f2.id)!.result).toBe('b');
    expect(dropFixtureGame(l, 'gx')).toBe(l);
  });
});

describe('Mehrere Partien für ein Duell', () => {
  const win = (x: string, y: string) => [{ playerId: x, place: 1 }, { playerId: y, place: 2 }];
  it('eine zweite Partie zählt nicht von selbst, die Leitung wählt; Wegfallen der wartenden lässt das Ergebnis', () => {
    let l: League = { players: ['a', 'b'], schedule: [{ id: 'f1', a: 'a', b: 'b', day: 1 }] };
    l = recordFixture(l, 'f1', 'g1', win('a', 'b'));
    l = recordFixture(l, 'f1', 'g2', win('b', 'a'));
    expect(l.schedule![0]).toMatchObject({ result: 'a', games: ['g1'], alt: ['g2'] });
    // dieselbe Partie noch einmal: nichts ändert sich
    expect(recordFixture(l, 'f1', 'g2', win('b', 'a'))).toBe(l);
    const picked = pickFixtureGame(l, 'f1', 'g2', win('b', 'a'));
    expect(picked.schedule![0]).toMatchObject({ result: 'b', games: ['g2'], alt: [] });
    const dropped = dropFixtureGame(l, 'g2');
    expect(dropped.schedule![0]).toMatchObject({ result: 'a', games: ['g1'], alt: [] });
  });
  it('von Hand entschieden: eine Partie wartet auf die Wahl, statt verloren zu gehen', () => {
    let l: League = { players: ['a', 'b'], schedule: [{ id: 'f1', a: 'a', b: 'b', day: 1 }] };
    l = setFixture(l, 'f1', 'a');
    l = recordFixture(l, 'f1', 'g1', win('b', 'a'));
    expect(l.schedule![0]).toMatchObject({ result: 'a', alt: ['g1'] });
    expect(setFixture(l, 'f1', null).schedule![0]).toMatchObject({ result: null, games: [], alt: [] });
  });
  it('Gegner tauschen bei sechs Spielern: jede Paarung einmal, niemand zweimal am selben Spieltag', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const base: League = { players: ids, schedule: roundRobin(ids, false, uidGen()) };
    for (const f of base.schedule!.filter(x => x.day === 1)) for (const x of [f.a, f.b]) for (const y of swapTargets(base, f.id, x)) {
      const l = swapFixture(base, f.id, x, y), s = l.schedule!;
      expect(new Set(s.map(z => [z.a, z.b].sort().join())).size).toBe(15);
      for (let d = 1; d <= 5; d++) { const p = s.filter(z => z.day === d).flatMap(z => [z.a, z.b]); expect(new Set(p).size).toBe(p.length); }
    }
  });
  it('nach dem Verlegen: kein Tausch mit sich selbst oder dem eigenen Gegner', () => {
    let l: League = { players: ['a', 'b', 'c', 'd'], schedule: [
      { id: 'f1', a: 'a', b: 'b', day: 1 }, { id: 'f2', a: 'b', b: 'c', day: 1 }, { id: 'f3', a: 'c', b: 'd', day: 1 }] };
    // b spielt an Tag 1 zweimal: a darf nicht mit seinem eigenen Gegner b tauschen
    expect(swapTargets(l, 'f1', 'a')).toEqual(['c', 'd']);
    expect(swapFixture(l, 'f1', 'a', 'b')).toBe(l);
    // b tauscht mit c: das Duell, in dem b selbst steht, kommt dafür nicht in Frage
    expect(swapTargets(l, 'f1', 'b')).toEqual(['c', 'd']);
    l = swapFixture(l, 'f1', 'b', 'c');
    expect(l.schedule!.map(f => f.a + f.b)).toEqual(['ac', 'bc', 'bd']);
  });
});
