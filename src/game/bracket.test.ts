import { describe, expect, it } from 'vitest';
import { champion, createBracket, plannedRounds, standings, recordGame, roundName, setWinners } from './bracket';

const uidGen = () => { let n = 0; return () => 'm' + (++n); };
const win = (a: string, b: string) => [{ playerId: a, place: 1 }, { playerId: b, place: 2 }];

describe('Turnier im K.-o.-System', () => {
  it('Duelle mit Freilos, nächste Runde entsteht automatisch, Best of 3, Sieger am Ende', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e'], { size: 2, advance: 1, bestOf: 3 }, uid);
    expect(b.rounds[0].matches.map(m => m.players)).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
    expect(b.rounds[0].matches[2]).toMatchObject({ bye: true, winners: ['e'] });
    const [m1, m2] = b.rounds[0].matches;
    b = recordGame(b, m1.id, 'g1', win('a', 'b'), uid);
    expect(b.rounds[0].matches[0].winners).toBeNull();     // Best of 3: ein Sieg reicht nicht
    b = recordGame(b, m1.id, 'g2', win('a', 'b'), uid);
    b = setWinners(b, m2.id, ['d'], uid);                   // von Hand
    expect(b.rounds).toHaveLength(2);
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['a', 'd'], ['e']]);
    const semi = b.rounds[1].matches[0];
    b = recordGame(b, semi.id, 'g3', win('d', 'a'), uid); b = recordGame(b, semi.id, 'g4', win('d', 'a'), uid);
    expect(b.rounds[2].matches[0].players).toEqual(['d', 'e']);
    expect(roundName(b, 2, 5)).toBe('Finale');
    const fin = b.rounds[2].matches[0];
    b = recordGame(b, fin.id, 'g5', win('e', 'd'), uid); b = recordGame(b, fin.id, 'g6', win('e', 'd'), uid);
    expect(champion(b)).toBe('e');
  });
  it('Tische mit mehreren: die Besten kommen weiter, am Finaltisch nur einer', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 4, advance: 2, bestOf: 3 }, uid);
    expect(b.bestOf).toBe(1);
    expect(b.rounds[0].matches.map(m => m.players)).toEqual([['a', 'c', 'e', 'g'], ['b', 'd', 'f', 'h']]);
    const [t1, t2] = b.rounds[0].matches;
    b = recordGame(b, t1.id, 'g1', [{ playerId: 'e', place: 1 }, { playerId: 'a', place: 2 }, { playerId: 'c', place: 3 }, { playerId: 'g', place: 4 }], uid);
    b = recordGame(b, t2.id, 'g2', [{ playerId: 'b', place: 1 }, { playerId: 'h', place: 2 }, { playerId: 'd', place: 3 }, { playerId: 'f', place: 4 }], uid);
    expect(b.rounds[1].matches).toHaveLength(1);
    expect(b.rounds[1].matches[0].players).toEqual(['e', 'a', 'b', 'h']);
    expect(roundName(b, 1, 8)).toBe('Finaltisch');
    b = recordGame(b, b.rounds[1].matches[0].id, 'g3', [{ playerId: 'h', place: 1 }, { playerId: 'e', place: 2 }, { playerId: 'a', place: 3 }, { playerId: 'b', place: 4 }], uid);
    expect(champion(b)).toBe('h');
  });
  it('Gruppenphase: Platzsummen entscheiden, danach Duelle über Kreuz', () => {
    const uid = uidGen();
    const places = (...ids: string[]) => ids.map((playerId, i) => ({ playerId, place: i + 1 }));
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 2, advance: 2 } }, uid);
    expect(b.rounds[0].matches.map(m => m.players)).toEqual([['a', 'c', 'e', 'g'], ['b', 'd', 'f', 'h']]);
    expect(roundName(b, 0, 8)).toBe('Gruppenphase');
    expect(plannedRounds(b, 8)).toEqual([8, 4, 2]);
    expect(roundName(b, 1, 8)).toBe('Halbfinale');
    const [A, B] = b.rounds[0].matches;
    b = recordGame(b, A.id, 'g1', places('a', 'c', 'e', 'g'), uid);
    expect(b.rounds[0].matches[0].winners).toBeNull();      // erst nach zwei Partien entschieden
    b = recordGame(b, A.id, 'g2', places('e', 'c', 'a', 'g'), uid);
    // a: 1+3, c: 2+2, e: 3+1 → Gleichstand bei 4; mehr Siege zuerst (a und e je einer), dann Auslosung
    expect(b.rounds[0].matches[0].winners).toEqual(['a', 'e']);
    b = recordGame(b, B.id, 'g3', places('b', 'd', 'f', 'h'), uid);
    b = recordGame(b, B.id, 'g4', places('d', 'b', 'f', 'h'), uid);
    expect(b.rounds[0].matches[1].winners).toEqual(['b', 'd']);
    // A1 gegen B2, B1 gegen A2
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['a', 'd'], ['b', 'e']]);
    b = recordGame(b, b.rounds[1].matches[0].id, 'g5', win('d', 'a'), uid);
    b = recordGame(b, b.rounds[1].matches[1].id, 'g6', win('b', 'e'), uid);
    expect(roundName(b, 2, 8)).toBe('Finale');
    b = recordGame(b, b.rounds[2].matches[0].id, 'g7', win('b', 'd'), uid);
    expect(champion(b)).toBe('b');
  });
  it('Gruppenphase: wer fehlt, zählt als Letzter; Sieger von Hand; Tische danach', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 4, advance: 2, bestOf: 1, groups: { count: 2, games: 1, advance: 2 } }, uid);
    const [A, B] = b.rounds[0].matches;
    b = recordGame(b, A.id, 'g1', [{ playerId: 'e', place: 1 }, { playerId: 'a', place: 2 }], uid);
    expect(b.rounds[0].matches[0].pts).toEqual({ a: 2, c: 3, e: 1 });
    b = setWinners(b, B.id, ['f', 'b'], uid);
    expect(b.rounds[1].matches).toHaveLength(1);
    expect(b.rounds[1].matches[0].players).toEqual(['e', 'f', 'a', 'b']);
    expect(roundName(b, 1, 6)).toBe('Finaltisch');
  });
  it('Endstand: Sieger, Finalist, Halbfinale teilt sich Platz 3, Gruppenphase nach Gruppenplatz', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 1, advance: 2 } }, uid);
    const [A, B] = b.rounds[0].matches;
    b = recordGame(b, A.id, 'g1', ['a', 'c', 'e', 'g'].map((playerId, i) => ({ playerId, place: i + 1 })), uid);
    b = recordGame(b, B.id, 'g2', ['b', 'd', 'f', 'h'].map((playerId, i) => ({ playerId, place: i + 1 })), uid);
    b = recordGame(b, b.rounds[1].matches[0].id, 'g3', win('a', 'd'), uid);
    b = recordGame(b, b.rounds[1].matches[1].id, 'g4', win('b', 'c'), uid);
    b = recordGame(b, b.rounds[2].matches[0].id, 'g5', win('b', 'a'), uid);
    const st = standings(b);
    expect(st.slice(0, 4).map(x => [x.playerId, x.place])).toEqual([['b', 1], ['a', 2], ['c', 3], ['d', 3]]);
    expect(st.find(x => x.playerId === 'b')!.wins).toBe(3);
    expect(st.slice(4).map(x => [x.playerId, x.place])).toEqual([['e', 5], ['f', 5], ['g', 7], ['h', 7]]);
  });
});
