import { describe, expect, it } from 'vitest';
import { bracketAwards, canCorrect, pairsOf, plannedPlaceRanges, groupTable, correctWinners, findMatch, playedInApp, champion, createBracket, finished, placeTreeName, placeTrees, swapCandidates, swapPlayers, plannedRounds, canReset, matchOfGame, matchTitle, removeGame, resetImpact, reconfigure, resetLoses, resetMatch, setPairResult, groupPlayed, standings, tierName, recordGame, roundName, setWinners } from './bracket';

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
    // e hatte schon ein Freilos, jetzt bekommt d eins
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['a', 'e'], ['d']]);
    const semi = b.rounds[1].matches[0];
    b = recordGame(b, semi.id, 'g3', win('e', 'a'), uid); b = recordGame(b, semi.id, 'g4', win('e', 'a'), uid);
    expect(b.rounds[2].matches[0].players).toEqual(['e', 'd']);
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
  it('Alle Plätze ausspielen: Verlierer spielen um Platz 3, 5 und 7', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, places: true }, uid);
    const play = (ri: number) => { for (const m of b.rounds[ri].matches) b = recordGame(b, m.id, 'g' + m.id, win(m.players[0], m.players[1]), uid); };
    play(0);
    expect(b.rounds[1].matches.map(m => [m.tier, m.players])).toEqual([[1, ['a', 'c']], [1, ['e', 'g']], [5, ['b', 'd']], [5, ['f', 'h']]]);
    expect(tierName(b.rounds[1], b.rounds[1].matches[2])).toBe('Platz 5 bis 8');
    play(1);
    expect(b.rounds[2].matches.map(m => [m.tier, m.players])).toEqual([[1, ['a', 'e']], [3, ['c', 'g']], [5, ['b', 'f']], [7, ['d', 'h']]]);
    expect(tierName(b.rounds[2], b.rounds[2].matches[1])).toBe('Spiel um Platz 3');
    expect(champion(b)).toBeNull();
    play(2);
    expect(b.rounds).toHaveLength(3);
    expect(champion(b)).toBe('a');
    expect(standings(b).map(x => `${x.place} ${x.playerId}`)).toEqual(['1 a', '2 e', '3 c', '4 g', '5 b', '6 f', '7 d', '8 h']);
    expect(roundName(b, 1, 8)).toBe('Halbfinale');
  });
  it('Alle Plätze ausspielen bei ungerader Zahl: Freilos auch im Verliererbaum', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 2, advance: 1, bestOf: 1, places: true }, uid);
    for (let k = 0; k < 6 && b.rounds[b.rounds.length - 1].matches.some(m => !m.winners); k++)
      for (const m of b.rounds[b.rounds.length - 1].matches) if (!m.winners) b = recordGame(b, m.id, 'g' + m.id, win(m.players[0], m.players[1]), uid);
    expect(standings(b).map(x => x.place).sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('Format während des Turniers ändern: Tischgröße ab der nächsten Runde, Best of sofort', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], { size: 3, advance: 2, bestOf: 1 }, uid);
    expect(b.rounds[0].matches).toHaveLength(3);
    b = reconfigure(b, { size: 2 }, uid);
    expect(b.rounds[0].matches[0].players).toHaveLength(3);          // laufende Runde bleibt
    for (const m of b.rounds[0].matches) b = recordGame(b, m.id, 'g' + m.id, m.players.map((playerId, i) => ({ playerId, place: i + 1 })), uid);
    // Tische mit drei: einer kommt weiter (Duell-Einstellung), also drei Spieler, danach Duelle
    expect(b.rounds[1].matches.map(m => m.players.length)).toEqual([2, 1]);
    b = reconfigure(b, { bestOf: 3 }, uid);
    const m = b.rounds[1].matches[0];
    b = recordGame(b, m.id, 'x1', win(m.players[0], m.players[1]), uid);
    expect(b.rounds[1].matches[0].winners).toBeNull();
    b = reconfigure(b, { bestOf: 1 }, uid);                         // ein Sieg reicht jetzt
    expect(b.rounds[1].matches[0].winners).toEqual([m.players[0]]);
  });
  it('Gruppenphase verkürzen entscheidet Gruppen mit genug Partien', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 3, advance: 1 } }, uid);
    for (const m of b.rounds[0].matches) b = recordGame(b, m.id, 'g' + m.id, m.players.map((playerId, i) => ({ playerId, place: i + 1 })), uid);
    expect(b.rounds).toHaveLength(1);
    b = reconfigure(b, { groupGames: 1, groupAdvance: 2 }, uid);
    expect(b.rounds).toHaveLength(2);
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['a', 'd'], ['b', 'c']]);
  });
  it('Ergebnis zurücknehmen nimmt spätere Tische mit, auch entschiedene', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 1, places: true }, uid);
    const [s1, s2] = b.rounds[0].matches;
    b = setWinners(b, s1.id, ['a'], uid);
    expect(canReset(b, s1.id)).toBe(true);
    b = setWinners(b, s2.id, ['d'], uid);
    expect(b.rounds).toHaveLength(2);
    expect(canReset(b, s1.id)).toBe(true);          // Finale noch leer
    const fin = b.rounds[1].matches[0];
    b = setWinners(b, fin.id, ['d'], uid);
    expect(canReset(b, s1.id)).toBe(true);          // Finale entschieden, fällt mit weg
    expect(resetLoses(b, s1.id).map(m => m.id)).toEqual([fin.id]);
    expect(canReset(b, fin.id)).toBe(true);
    expect(resetLoses(b, fin.id)).toEqual([]);
    b = resetMatch(b, s1.id);
    expect(b.rounds).toHaveLength(1);
    expect(b.rounds[0].matches[0].winners).toBeNull();
    expect(b.placed).toEqual({});
    b = setWinners(b, s1.id, ['b'], uid);
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['b', 'd'], ['a', 'c']]);
  });
  it('Zurücknehmen in der Gruppenphase leert Platzsummen', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 1, groups: { count: 1, games: 2, advance: 1 } }, uid);
    const g = b.rounds[0].matches[0];
    b = recordGame(b, g.id, 'x', ['a', 'b', 'c', 'd'].map((playerId, i) => ({ playerId, place: i + 1 })), uid);
    expect(canReset(b, g.id)).toBe(true);
    b = resetMatch(b, g.id);
    expect(b.rounds[0].matches[0]).toMatchObject({ games: [], pts: {}, winners: null });
  });
  it('Bäume laufen unabhängig: Halbfinale wartet nicht auf die Platzspiele und umgekehrt', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, places: true }, uid);
    const [q1, q2, q3, q4] = b.rounds[0].matches;
    b = setWinners(b, q1.id, ['a'], uid); b = setWinners(b, q2.id, ['c'], uid);
    b = setWinners(b, q3.id, ['e'], uid); b = setWinners(b, q4.id, ['g'], uid);
    // Halbfinale und Platz 5 bis 8 stehen beide
    expect(b.rounds[1].matches.map(m => [m.tier, ...m.players])).toEqual([[1, 'a', 'c'], [1, 'e', 'g'], [5, 'b', 'd'], [5, 'f', 'h']]);
    const [s1, s2, p1, p2] = b.rounds[1].matches;
    b = setWinners(b, p1.id, ['b'], uid); b = setWinners(b, p2.id, ['f'], uid);
    // Platzspiele gehen weiter, obwohl das Halbfinale noch offen ist
    expect(b.rounds[2].matches.map(m => [m.tier, ...m.players])).toEqual([[5, 'b', 'f'], [7, 'd', 'h']]);
    b = setWinners(b, s1.id, ['a'], uid);
    expect(b.rounds[2].matches).toHaveLength(2);
    b = setWinners(b, s2.id, ['e'], uid);
    expect(b.rounds[2].matches.map(m => [m.tier, ...m.players])).toEqual([[1, 'a', 'e'], [3, 'c', 'g'], [5, 'b', 'f'], [7, 'd', 'h']]);
    // Halbfinale zurücknehmen lässt die Platzspiele stehen
    expect(canReset(b, s1.id)).toBe(true);
    b = resetMatch(b, s1.id);
    expect(b.rounds[2].matches.map(m => m.tier)).toEqual([5, 7]);
    b = setWinners(b, s1.id, ['c'], uid);
    expect(b.rounds[2].matches.map(m => [m.tier, ...m.players])).toEqual([[1, 'c', 'e'], [3, 'a', 'g'], [5, 'b', 'f'], [7, 'd', 'h']]);
    b = setWinners(b, b.rounds[2].matches[0].id, ['e'], uid);
    expect(champion(b)).toBe('e');
    expect(finished(b)).toBe(false);
    for (const m of b.rounds[2].matches.slice(1)) b = setWinners(b, m.id, [m.players[0]], uid);
    expect(finished(b)).toBe(true);
    expect(b.placed).toEqual({ e: 1, c: 2, a: 3, g: 4, b: 5, f: 6, d: 7, h: 8 });
    // Platzierungsbäume getrennt: um Platz 3, um 5 bis 8 (mit den Spielen um 5 und um 7)
    const trees = placeTrees(b);
    expect(trees.map(placeTreeName)).toEqual(['Spiel um Platz 3', 'Platz 5 bis 8']);
    expect(trees[1].cols.map(c => [c.ri, c.matches.length])).toEqual([[1, 2], [2, 2]]);
  });
  it('Freilose gehen reihum, Paarungen lassen sich tauschen, solange die Tische offen sind', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], { size: 2, advance: 1, bestOf: 1 }, uid);
    expect(b.rounds[0].matches[4]).toMatchObject({ players: ['i'], bye: true });
    // i bekommt im Tausch mit a ein Spiel, a das Freilos
    const m1 = b.rounds[0].matches[0];
    expect(swapCandidates(b, m1.id)).toEqual(['c', 'd', 'e', 'f', 'g', 'h', 'i']);
    b = swapPlayers(b, m1.id, 'a', 'i');
    expect(b.rounds[0].matches.map(m => m.players)).toEqual([['i', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['a']]);
    expect(b.rounds[0].matches[4].winners).toEqual(['a']);
    b = setWinners(b, m1.id, ['i'], uid);
    expect(swapCandidates(b, m1.id)).toEqual([]);          // entschieden: kein Tausch mehr
    expect(swapCandidates(b, b.rounds[0].matches[1].id)).not.toContain('i');
    for (const m of b.rounds[0].matches.slice(1, 4)) b = setWinners(b, m.id, [m.players[0]], uid);
    // a hatte das Freilos; jetzt geht es an den Letzten ohne Freilos
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['i', 'c'], ['e', 'a'], ['g']]);
    // Tausch in Runde 2 lässt Runde 1 unberührt: jede Runde qualifiziert nur für die nächste
    const r1 = JSON.stringify(b.rounds[0]);
    b = swapPlayers(b, b.rounds[1].matches[0].id, 'i', 'g');
    expect(b.rounds[1].matches.map(m => m.players)).toEqual([['g', 'c'], ['e', 'a'], ['i']]);
    expect(JSON.stringify(b.rounds[0])).toBe(r1);
  });
  it('Auszeichnungen aus dem Baum, wenn nur Sieger eingetragen sind', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e'], { size: 2, advance: 1, bestOf: 1 }, uid);
    const [m1, m2] = b.rounds[0].matches;
    b = setWinners(b, m1.id, ['b'], uid); b = setWinners(b, m2.id, ['c'], uid);
    expect(playedInApp(b)).toBe(false);   // nur von Hand eingetragen
    for (const m of b.rounds[1].matches.filter(x => !x.bye)) b = setWinners(b, m.id, [m.players[m.players.length - 1]], uid);
    const aw = bracketAwards(b);
    expect(aw.map(x => x.key)).toContain('aussen');
    expect(aw.find(x => x.key === 'aussen')!.who).toContain('b');
    expect(aw.find(x => x.key === 'glueck')!.who).toContain('e');
  });
});

describe('Ergebnis ändern', () => {
  it('geht trotz Freilos und unabhängiger Partie, der neue Sieger rückt nach', () => {
    const u = (() => { let n = 0; return () => 'c' + (++n); })();
    let b = createBracket(['p0', 'p1', 'p2', 'p3', 'p4'], { size: 2, advance: 1, bestOf: 1 }, u);
    const [m1, m2] = b.rounds[0].matches;
    b = setWinners(b, m1.id, ['p0'], u); b = setWinners(b, m2.id, ['p2'], u);
    const duel = b.rounds[1].matches.find(m => !m.bye)!;
    b = setWinners(b, duel.id, [duel.players[0]], u);
    expect(resetLoses(b, m2.id)).toHaveLength(1);   // Zurücknehmen nähme das Duell mit, Ändern nicht
    expect(canCorrect(b, m2.id)).toBe(true);
    const c = correctWinners(b, m2.id, ['p3']);
    expect(findMatch(c, m2.id)!.winners).toEqual(['p3']);
    const later = c.rounds.slice(1).flatMap(r => r.matches).flatMap(m => m.players);
    expect(later).toContain('p3'); expect(later).not.toContain('p2');
    expect(findMatch(c, duel.id)!.winners).toEqual(findMatch(b, duel.id)!.winners);
  });
  it('geht nicht mehr, wenn der Sieger schon weitergespielt hat', () => {
    const u = (() => { let n = 0; return () => 'd' + (++n); })();
    let b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 1 }, u);
    const [m1, m2] = b.rounds[0].matches;
    b = setWinners(b, m1.id, [m1.players[0]], u); b = setWinners(b, m2.id, [m2.players[0]], u);
    b = setWinners(b, b.rounds[1].matches[0].id, [m1.players[0]], u);
    expect(canCorrect(b, m1.id)).toBe(false);
  });
});

describe('Rundenplan', () => {
  it('Tische zu dritt mit zwei Weiterkommenden enden bei vier Spielern nach zwei Runden', () => {
    const b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 3, advance: 2, bestOf: 1, groups: { count: 2, games: 2, advance: 2 } }, uidGen());
    expect(plannedRounds(b, 6)).toEqual([6, 4, 2]);
    expect(roundName(b, 3, 6)).not.toBe('Finaltisch');
  });
});

describe('Gruppen: jeder gegen jeden, Plätze, feste Einteilung', () => {
  it('Paarungen reihum, niemand zweimal hintereinander, wo es geht', () => {
    expect(pairsOf(['a', 'b', 'c', 'd'])).toHaveLength(6);   // bei 4 geht es nicht ohne Doppel
    const p = pairsOf(['a', 'b', 'c', 'd', 'e']);
    expect(p).toHaveLength(10);
    for (let i = 1; i < p.length; i++) {
      const prev = [p[i - 1].a, p[i - 1].b];
      expect(prev.includes(p[i].a) || prev.includes(p[i].b)).toBe(false);
    }
  });
  it('Gruppe mit Duellen: jede Paarung einmal, Tabelle nach Siegen, danach K.-o.', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 1, advance: 2, duels: true } }, uid);
    const [g1, g2] = b.rounds[0].matches;
    expect(g1.players).toEqual(['a', 'c', 'e']);
    expect(g1.pairs).toHaveLength(3);
    // dieselbe Paarung zählt nur einmal, fremde Spieler gar nicht
    b = recordGame(b, g1.id, 'x1', win('e', 'a'), uid);
    b = recordGame(b, g1.id, 'x2', win('a', 'e'), uid);
    expect(findMatch(b, g1.id)!.games).toEqual(['x1']);
    b = recordGame(b, g1.id, 'x3', win('e', 'c'), uid);
    expect(findMatch(b, g1.id)!.winners).toBeNull();
    b = recordGame(b, g1.id, 'x4', win('c', 'a'), uid);
    const done = findMatch(b, g1.id)!;
    expect(groupTable(done)).toEqual(['e', 'c', 'a']);
    expect(done.winners).toEqual(['e', 'c']);
    for (const [i, [x, y]] of [['b', 'd'], ['b', 'f'], ['d', 'f']].entries()) b = recordGame(b, g2.id, 'y' + i, win(x, y), uid);
    expect(findMatch(b, g2.id)!.winners).toEqual(['b', 'd']);
    expect(b.rounds).toHaveLength(2);
    expect(b.rounds[1].matches.flatMap(m => m.players).sort()).toEqual(['b', 'c', 'd', 'e']);
  });
  it('Mit Plätzen spielen die Ausgeschiedenen weiter', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, places: true, groups: { count: 2, games: 1, advance: 2 } }, uid);
    const [g1, g2] = b.rounds[0].matches;
    b = setWinners(b, g1.id, ['a', 'c'], uid);
    b = setWinners(b, g2.id, ['b', 'd'], uid);
    const r = b.rounds[1].matches;
    expect(r.filter(m => (m.tier ?? 1) === 1)).toHaveLength(2);
    const lo = r.filter(m => m.tier === 5);
    expect(lo.flatMap(m => m.players).sort()).toEqual(['e', 'f', 'g', 'h']);
  });
  it('Feste Einteilung von Hand', () => {
    const uid = uidGen();
    const b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 1, advance: 1 }, fixed: [['a', 'd'], ['b', 'c']] }, uid);
    expect(b.rounds[0].matches.map(m => m.players)).toEqual([['a', 'd'], ['b', 'c']]);
    const k = createBracket(['a', 'b', 'c'], { size: 2, advance: 1, bestOf: 1, fixed: [['c', 'a'], ['b']] }, uid);
    expect(k.rounds[0].matches.map(m => m.players)).toEqual([['c', 'a'], ['b']]);
    expect(k.rounds[0].matches[1].winners).toEqual(['b']);
  });
});

describe('Vorgezeichnete Platzbereiche', () => {
  it('Duelle mit 8 und Gruppen mit 8', () => {
    const uid = uidGen();
    const ko = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, places: true }, uid);
    expect(plannedPlaceRanges(ko, 8)).toEqual([{ lo: 5, hi: 8 }, { lo: 3, hi: 4 }]);
    const gr = createBracket(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { size: 2, advance: 1, bestOf: 1, places: true, groups: { count: 2, games: 1, advance: 2 } }, uid);
    expect(plannedPlaceRanges(gr, 8)).toEqual([{ lo: 5, hi: 8 }, { lo: 3, hi: 4 }]);
    expect(plannedPlaceRanges(createBracket(['a', 'b', 'c'], { size: 2, advance: 1, bestOf: 1 }, uid), 3)).toEqual([]);
  });
  it('Duelle einer Gruppe von Hand eintragen, auch Unentschieden', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 1, groups: { count: 1, games: 1, advance: 2, duels: true } }, uid);
    const g = b.rounds[0].matches[0];
    b = setPairResult(b, g.id, 0, g.pairs![0].a, uid);
    expect(groupPlayed(findMatch(b, g.id)!)).toBe(1);
    expect(setPairResult(b, g.id, 0, null, uid)).toBe(b);          // schon entschieden
    expect(setPairResult(b, g.id, 1, 'x', uid)).toBe(b);           // nicht in der Paarung
    expect(swapCandidates(b, g.id)).toEqual([]);                   // Einteilung steht
    b = setPairResult(b, g.id, 1, null, uid);
    for (const k of [2, 3, 4]) b = setPairResult(b, g.id, k, g.pairs![k].b, uid);
    expect(findMatch(b, g.id)!.winners).toBeNull();
    // Die letzte Paarung kommt als gespielte Partie dazu
    const last = findMatch(b, g.id)!.pairs![5];
    b = recordGame(b, g.id, 'p3', [{ playerId: last.a, place: 1 }, { playerId: last.b, place: 2 }], uid);
    const m = findMatch(b, g.id)!;
    expect(m.winners).toHaveLength(1);              // einzige Gruppe: ihr Bester gewinnt
    expect(canReset(b, g.id)).toBe(true);
    b = resetMatch(b, g.id);
    expect(findMatch(b, g.id)!.winners).toBeNull();
    expect(groupPlayed(findMatch(b, g.id)!)).toBe(0);
  });
  it('Partie verlässt das Turnier: Tisch neu gerechnet, spätere fallen weg', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd'], { size: 2, advance: 1, bestOf: 3 }, uid);
    const [s1, s2] = b.rounds[0].matches;
    const win = (w: string, l: string) => [{ playerId: w, place: 1 }, { playerId: l, place: 2 }];
    const pl: Record<string, { playerId: string; place: number }[]> = { g1: win('a', 'b'), g2: win('a', 'b'), g3: win('c', 'd'), g4: win('c', 'd'), f1: win('a', 'c') };
    for (const [id, m] of [['g1', s1], ['g2', s1], ['g3', s2], ['g4', s2]] as const) b = recordGame(b, m.id, id, pl[id], uid);
    const fin = b.rounds[1].matches[0];
    b = recordGame(b, fin.id, 'f1', pl.f1, uid);
    expect(matchOfGame(b, 'g2')!.id).toBe(s1.id);
    expect(matchTitle(b, s1.id)).toBe('Halbfinale');
    expect(resetImpact(b, s1.id)).toMatchObject({ games: ['g1', 'g2', 'f1'] });
    const r = removeGame(b, 'g2', id => pl[id], uid);
    expect(r.lost.map(m => m.id)).toEqual([fin.id]);
    expect(r.games).toEqual(['f1']);
    const m = findMatch(r.bracket, s1.id)!;
    expect(m.games).toEqual(['g1']);
    expect(m.wins).toEqual({ a: 1 });
    expect(m.winners).toBeNull();
    expect(r.bracket.rounds).toHaveLength(1);
    expect(removeGame(b, 'xx', id => pl[id], uid).bracket).toBe(b);
  });
  it('Tausch zwischen Gruppen mit Duellen: die Paarungen wandern mit', () => {
    const uid = uidGen();
    let b = createBracket(['a', 'b', 'c', 'd', 'e', 'f'], { size: 2, advance: 1, bestOf: 1, groups: { count: 2, games: 1, advance: 1, duels: true } }, uid);
    const [g1, g2] = b.rounds[0].matches;
    const x = g1.players[0], y = g2.players[0];
    b = swapPlayers(b, g1.id, x, y);
    const [h1, h2] = b.rounds[0].matches;
    expect(h1.pairs!.every(p => h1.players.includes(p.a) && h1.players.includes(p.b))).toBe(true);
    expect(h2.pairs!.every(p => h2.players.includes(p.a) && h2.players.includes(p.b))).toBe(true);
    // die Gruppe lässt sich mit den neuen Spielern zu Ende spielen
    for (const p of h1.pairs!) b = recordGame(b, h1.id, 'g' + p.a + p.b, win(p.a, p.b), uid);
    expect(findMatch(b, h1.id)!.winners).toHaveLength(1);
  });
});

describe('Teams', () => {
  it('makeTeams verteilt reihum und benennt nach den Mitgliedern', async () => {
    const { makeTeams, entrantOf, membersOfEntrant } = await import('./bracket');
    const t = makeTeams(['a', 'b', 'c', 'd', 'e'], 2, id => id.toUpperCase(), () => '#fff', i => 't' + i);
    expect(t.map(x => x.members)).toEqual([['a', 'd'], ['b', 'e'], ['c']]);
    expect(t[0].name).toBe('A & D');
    const b = createBracket(t.map(x => x.id), { size: 2, advance: 1, bestOf: 1, teams: t }, (() => { let n = 0; return () => 'm' + ++n; })());
    expect(b.teams).toHaveLength(3);
    expect(entrantOf(b, 'e')).toBe('t1');
    expect(entrantOf(b, 'x')).toBe('x');
    expect(membersOfEntrant(b, 't0')).toEqual(['a', 'd']);
  });
});
