import { describe, expect, it } from 'vitest';
import type { Player, Template } from '../model/types';
import type { Clock } from '../lib/id';
import { TPL } from '../test/fixtures';
import { PLAYER_COLORS } from '../lib/color';
import {
  isExtraCat, emptyExtras,
  anyScore, canAddRound, createGame, setEnd, currentRoundIndex, defaultRef, endState, finish, liveRounds, nextStep,
  ranking, restore, roundFull, scoreOf, seated, setScore, setWin, totals, type GameState,
  addCategory, removeCategory, setPhase, phasesDone, upperSum, catTurn,
  loseLife, fire, lifeState, giveTokens, schockOut, tokenState, returnTokens, dealerOf, sendOut, chicLoss, setField, isDoubled, roundLow, dealScores, schafkopfValue, skatValue, skatScores, restScores, forbiddenBid, isOutKey, someoneOut
} from './engine';
import { gameDef } from './games';

// Deterministische Uhr und IDs für die Tests
function testClock(): Clock {
  let n = 0; let t = Date.UTC(2026, 0, 1);
  return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() };
}
const tpl = (key: string): Template => TPL[key];
function players(...names: string[]): Player[] {
  return names.map((name, i) => ({ id: 'p' + i, name, color: '#000', createdAt: '', updatedAt: '' }));
}
/** Hilfsfunktion: Werte einer Runde eintragen */
function play(s: GameState, ref: string, values: number[], c: Clock): { s: GameState; id: string } {
  let id = ref;
  seated(s).forEach((p, i) => { const r = setScore(s, id, p.id, values[i], c); s = r.state; id = r.roundId!; });
  return { s, id };
}

describe('Partie anlegen', () => {
  it('legt bei offenem Ende eine Runde und Sitzplätze in Reihenfolge an', () => {
    const c = testClock();
    const s = createGame(tpl('free'), players('Anna', 'Ben', 'Clara'), c);
    expect(liveRounds(s)).toHaveLength(1);
    expect(seated(s).map(p => p.name)).toEqual(['Anna', 'Ben', 'Clara']);
    expect(s.game.status).toBe('running');
  });
  it('legt bei fester Rundenzahl alle Runden an', () => {
    const s = createGame(tpl('r10'), players('A', 'B'), testClock());
    expect(liveRounds(s)).toHaveLength(10);
  });
  it('friert die Regeln ein (Kopie statt Verweis)', () => {
    const t = tpl('free');
    const s = createGame(t, players('A'), testClock());
    expect(s.game.rules).toEqual(t);
    expect(s.game.rules).not.toBe(t);
  });
});

describe('Punkte eintragen', () => {
  it('summiert Runden und erkennt volle Runden', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('Anna', 'Ben'), c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'p0', 12, c).state;
    expect(roundFull(s, r0)).toBe(false);
    s = setScore(s, r0, 'p1', -3, c).state;
    expect(roundFull(s, r0)).toBe(true);
    expect(totals(s)).toEqual({ p0: 12, p1: -3 });
  });
  it('legt eine neue Runde erst mit dem ersten Wert an', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A', 'B'), c);
    s = play(s, liveRounds(s)[0].id, [1, 2], c).s;
    expect(setScore(s, 'new', 'p0', null, c).state).toBe(s);
    const r = setScore(s, 'new', 'p0', 5, c);
    expect(liveRounds(r.state)).toHaveLength(2);
    expect(scoreOf(r.state, r.roundId!, 'p0')).toBe(5);
  });
  it('überschreibt einen Wert und markiert gelöschte Werte statt sie zu entfernen', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A'), c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'p0', 7, c).state;
    s = setScore(s, r0, 'p0', 9, c).state;
    expect(s.entries).toHaveLength(1);
    expect(scoreOf(s, r0, 'p0')).toBe(9);
    s = setScore(s, r0, 'p0', null, c).state;
    expect(scoreOf(s, r0, 'p0')).toBeNull();
    expect(s.entries).toHaveLength(1);
    expect(s.entries[0].deletedAt).toBeTruthy();
  });
  it('setzt Zeitstempel bei jeder Änderung neu', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A'), c);
    const before = s.game.updatedAt;
    s = setScore(s, liveRounds(s)[0].id, 'p0', 1, c).state;
    expect(s.game.updatedAt > before).toBe(true);
  });
});

describe('Rangliste', () => {
  it('teilt Plätze bei Gleichstand', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A', 'B', 'C'), c);
    s = play(s, liveRounds(s)[0].id, [10, 10, 4], c).s;
    expect(ranking(s).map(r => [r.player.name, r.place])).toEqual([['A', 1], ['B', 1], ['C', 3]]);
  });
  it('dreht sich bei „Wenig gewinnt“ um und reagiert auf Umschalten', () => {
    const c = testClock();
    let s = createGame(tpl('low9'), players('A', 'B'), c);
    s = play(s, liveRounds(s)[0].id, [3, 8], c).s;
    expect(ranking(s)[0].player.name).toBe('A');
    s = setWin(s, 'high', c);
    expect(ranking(s)[0].player.name).toBe('B');
  });
});

describe('Spielende und nächster Schritt', () => {
  it('endet bei Zielpunkten erst, wenn die Runde fertig ist', () => {
    const c = testClock();
    let s = createGame(tpl('t500'), players('A', 'B'), c);
    let r = setScore(s, liveRounds(s)[0].id, 'p0', 510, c); s = r.state;
    expect(endState(s)).toMatchObject({ done: false });
    expect(nextStep(s)).toMatchObject({ kind: 'round', playerIndex: 1, roundNo: 1 });
    r = setScore(s, r.roundId!, 'p1', 20, c); s = r.state;
    expect(endState(s)).toMatchObject({ done: true });
    expect(nextStep(s)).toEqual({ kind: 'result' });
    expect(canAddRound(s)).toBe(false);
  });
  it('spielt nach Erreichen des Ziels noch eine Runde, wenn so eingestellt', () => {
    const c = testClock();
    let s = createGame(tpl('t500'), players('A', 'B'), c);
    s = setEnd(s, { type: 'target', value: 500, extra: true }, c);
    s = play(s, liveRounds(s)[0].id, [510, 20], c).s;
    expect(endState(s)).toMatchObject({ done: false, text: 'A bei 500. Noch eine Runde' });
    expect(canAddRound(s)).toBe(true);
    s = play(s, 'new', [0, 600], c).s;
    expect(endState(s)).toMatchObject({ done: true, text: 'A bei 500' });
    expect(ranking(s)[0].player.name).toBe('B');
    expect(canAddRound(s)).toBe(false);
  });
  it('Limit während der Partie ändern', () => {
    const c = testClock();
    let s = createGame(tpl('t500'), players('A', 'B'), c);
    s = play(s, liveRounds(s)[0].id, [510, 20], c).s;
    expect(endState(s)?.done).toBe(true);
    s = setEnd(s, { type: 'target', value: 1000 }, c);
    expect(endState(s)).toBeNull();
  });
  it('endet nach fester Rundenzahl', () => {
    const c = testClock();
    let s = createGame(tpl('r10'), players('A'), c);
    liveRounds(s).forEach(r => { s = setScore(s, r.id, 'p0', 1, c).state; });
    expect(endState(s)).toMatchObject({ done: true, text: '10 Runden gespielt' });
    expect(totals(s).p0).toBe(10);
  });
  it('schlägt nach voller Runde eine neue vor', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A', 'B'), c);
    expect(nextStep(s)).toMatchObject({ kind: 'round', roundNo: 1, playerIndex: 0 });
    s = play(s, liveRounds(s)[0].id, [1, 2], c).s;
    expect(nextStep(s)).toEqual({ kind: 'round', ref: 'new', roundNo: 2, playerIndex: 0 });
    expect(currentRoundIndex(s)).toBe(0);
  });
  it('wählt als Ziel einer Spielerseite die erste offene Runde', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A', 'B'), c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'p0', 4, c).state;
    expect(defaultRef(s, 'p1')).toBe(r0);
    expect(defaultRef(s, 'p0')).toBe('new');
  });
});

describe('Rückgängig', () => {
  it('stellt den früheren Stand her und markiert neu Entstandenes als gelöscht', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A', 'B'), c);
    s = play(s, liveRounds(s)[0].id, [1, 2], c).s;
    const snapshot = s;
    const r = setScore(s, 'new', 'p0', 9, c);
    const restored = restore(r.state, snapshot, c);
    expect(liveRounds(restored)).toHaveLength(1);
    expect(anyScore(restored)).toBe(true);
    expect(totals(restored)).toEqual({ p0: 1, p1: 2 });
    // Die neue Runde und ihr Eintrag existieren noch, aber als gelöscht (für späteren Sync)
    expect(restored.rounds.find(x => x.id === r.roundId)?.deletedAt).toBeTruthy();
    expect(restored.entries.filter(e => e.deletedAt)).toHaveLength(1);
  });
  it('gibt zurückgesetzten Einträgen einen neuen Zeitstempel', () => {
    const c = testClock();
    let s = createGame(tpl('free'), players('A'), c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'p0', 1, c).state;
    const snapshot = s;
    s = setScore(s, r0, 'p0', 5, c).state;
    const restored = restore(s, snapshot, c);
    expect(scoreOf(restored, r0, 'p0')).toBe(1);
    expect(restored.entries[0].updatedAt > s.entries[0].updatedAt).toBe(true);
  });
});

describe('Beenden', () => {
  it('setzt Status und Zeitpunkt', () => {
    const c = testClock();
    const s = finish(createGame(tpl('free'), players('A'), c), c);
    expect(s.game.status).toBe('finished');
    expect(s.game.finishedAt).toBeTruthy();
  });
});

describe('Kniffel, Phase 10 und Nullsumme', () => {
  const kn = () => gameDef('kniffel')!.template;
  it('legt je Kategorie eine Zeile an, zählt den Bonus und endet, wenn alles gefüllt ist', () => {
    const c = testClock();
    let s = createGame(kn(), players('Ann', 'Ben'), c);
    expect(liveRounds(s)).toHaveLength(13);
    const up = liveRounds(s).filter(r => r.cat?.section === 'up');
    [3, 6, 9, 12, 15, 18].forEach((v, i) => { s = setScore(s, up[i].id, 'p0', v, c).state; });
    expect(upperSum(s, 'p0')).toEqual({ sum: 63, bonus: 35 });
    expect(totals(s).p0).toBe(98);
    expect(catTurn(s)).toBe(1);
    expect(canAddRound(s)).toBe(false);
    liveRounds(s).forEach(r => { for (const pid of ['p0', 'p1']) if (scoreOf(s, r.id, pid) === null) s = setScore(s, r.id, pid, 0, c).state; });
    expect(endState(s)).not.toBeNull();
  });

  it('Yahtzee Bonus ist eine Zusatzzeile: kein eigener Zug, fürs Ende nicht nötig', () => {
    const c = testClock();
    const t = { ...kn(), params: { ...kn().params, categories: [...kn().params!.categories!, { label: 'Yahtzee Bonus', section: 'low' as const, quick: [100], extra: true }] } };
    let s = createGame(t, players('Ann', 'Ben'), c);
    const extra = liveRounds(s).find(r => r.cat?.extra)!;
    s = setScore(s, extra.id, 'p0', 100, c).state;
    expect(catTurn(s)).toBe(0);
    liveRounds(s).filter(r => !r.cat?.extra).forEach(r => { for (const pid of ['p0', 'p1']) s = setScore(s, r.id, pid, 0, c).state; });
    expect(endState(s)?.done).toBe(true);
    expect(totals(s).p0).toBe(100);
  });
  it('Extra-Kniffel nur auf Wunsch: ohne Schalter keine Zeile, mit Schalter am Ende; leere Zeile wird erkannt', () => {
    const c = testClock();
    expect(liveRounds(createGame(kn(), players('Ann'), c)).some(isExtraCat)).toBe(false);
    let s = createGame({ ...kn(), params: { ...kn().params, xk: true } }, players('Ann', 'Ben'), c);
    expect(liveRounds(s)).toHaveLength(14);
    const extra = liveRounds(s).slice(-1)[0];
    expect(extra.cat).toMatchObject({ label: 'Extra-Kniffel', extra: true });
    expect(emptyExtras(s)).toEqual([extra.id]);
    s = setScore(s, extra.id, 'p1', 0, c).state;
    expect(emptyExtras(s)).toEqual([extra.id]);
    s = setScore(s, extra.id, 'p0', 100, c).state;
    expect(emptyExtras(s)).toEqual([]);
  });
  it('fügt Kategorien hinzu und entfernt sie samt Werten', () => {
    const c = testClock();
    let s = createGame(kn(), players('Ann'), c);
    s = addCategory(s, { label: 'Doppel-Kniffel', section: 'low', fixed: 100 }, c);
    expect(liveRounds(s).slice(-1)[0].cat!.label).toBe('Doppel-Kniffel');
    const id = liveRounds(s).slice(-1)[0].id;
    s = setScore(s, id, 'p0', 100, c).state;
    expect(totals(s).p0).toBe(100);
    s = removeCategory(s, id, c);
    expect(liveRounds(s)).toHaveLength(13);
    expect(totals(s).p0).toBe(0);
  });
  it('Phase 10: Haken zählt vor Punkten und behält den Wert', () => {
    const c = testClock();
    let s = createGame(gameDef('phase10')!.template, players('Ann', 'Ben'), c);
    let r = setScore(s, 'new', 'p0', 50, c); s = r.state;
    s = setScore(s, r.roundId!, 'p1', 5, c).state;
    s = setPhase(s, r.roundId!, 'p0', true, c).state;
    expect(scoreOf(s, r.roundId!, 'p0')).toBe(50);
    expect(phasesDone(s, 'p0')).toBe(1);
    expect(ranking(s)[0].player.name).toBe('Ann');
    s = setPhase(s, r.roundId!, 'p0', false, c).state;
    expect(phasesDone(s, 'p0')).toBe(0);
    expect(scoreOf(s, r.roundId!, 'p0')).toBe(50);
  });
  it('alle neuen Spiele sind definiert', () => {
    for (const k of ['kniffel', 'phase10', 'schafkopf', 'doppelkopf', 'binokel']) expect(gameDef(k)?.points?.length).toBeGreaterThan(0);
    expect(gameDef('schafkopf')!.template.params?.zeroSum).toBe(true);
    expect(gameDef('binokel')!.template.end).toEqual({ type: 'none' });
  });
});

describe('Doppelkopf und Schafkopf', () => {
  it('verteilt den Rundenwert als Nullsumme: 2 gegen 2 je Kopf, allein dreifach, Aussetzer 0', () => {
    expect(dealScores(['a', 'b', 'c', 'd'], ['a', 'c'], 3, true)).toEqual({ a: 3, c: 3, b: -3, d: -3 });
    expect(dealScores(['a', 'b', 'c', 'd'], ['b'], 2, false)).toEqual({ b: -6, a: 2, c: 2, d: 2 });
    expect(schafkopfValue(10, 10, {})).toBe(10);
    expect(schafkopfValue(50, 10, { schneider: true, laufende: 3 })).toBe(90);
    expect(schafkopfValue(10, 10, { schwarz: true })).toBe(30);
  });
});

describe('Skat', () => {
  it('Spielwert: Grundwert mal (Spitzen + Spiel + Stufen), Null fest, Kontra und Re; Wertung mit Seeger-Fabian', () => {
    expect(skatValue(3, { spitzen: 2 })).toBe(36);                                    // Kreuz mit 2, Spiel 3
    expect(skatValue(4, { spitzen: 1, hand: true, schneider: true })).toBe(96);       // Grand mit 1, Spiel 2, Hand 3, Schneider 4
    expect(skatValue(0, { spitzen: 1, schwarz: true })).toBe(36);                     // Karo mit 1, Spiel 2, Schneider 3, Schwarz 4
    expect(skatValue(7, { spitzen: 5, hand: true })).toBe(46);                        // Null ouvert: fest
    expect(skatValue(4, { spitzen: 2, kontra: 1 })).toBe(144);
    expect(skatScores(['a', 'b', 'c'], 'a', 36, false)).toEqual({ a: -72, b: 0, c: 0 });
    expect(skatScores(['a', 'b', 'c'], 'a', 36, true, true)).toEqual({ a: 86, b: 0, c: 0 });
    expect(skatScores(['a', 'b', 'c', 'd'], 'b', 24, false, true)).toEqual({ a: 30, b: -98, c: 30, d: 30 });
  });
});

describe('Scrabble und Wizard-Hausregel', () => {
  it('Reststeine: abgezogen, wer zuerst fertig war, bekommt die Summe', () => {
    expect(restScores({ a: 0, b: 7, c: 4 }, 'a')).toEqual({ a: 11, b: -7, c: -4 });
    expect(restScores({ a: 3, b: 7 }, null)).toEqual({ a: -3, b: -7 });
  });
  it('Ansagen dürfen nicht aufgehen: der Letzte darf die Kartenzahl nicht treffen', () => {
    const c = testClock(), t = gameDef('wizard')!.template;
    let s = createGame({ ...t, params: { ...t.params, noEvenBids: true } }, players('A', 'B', 'C'), c);
    const r = liveRounds(s)[2].id;   // Runde 3: drei Karten
    s = setField(s, r, 'p0', 'bid', 1, c); s = setField(s, r, 'p1', 'bid', 1, c);
    const last = ['p0', 'p1', 'p2'].find(id => !['p0', 'p1'].includes(id))!;
    expect(forbiddenBid(s, r, last)).toBe(1);
    expect(forbiddenBid(s, r, 'p0')).toBeNull();
    s = setField(s, r, 'p0', 'bid', 3, c);
    expect(forbiddenBid(s, r, last)).toBeNull();   // Summe schon über der Kartenzahl
  });
});

describe('Skyjo', () => {
  it('wer beendet und nicht allein am wenigsten hat, zählt doppelt (nur positiv); Krone für die niedrigste Runde', () => {
    const c = testClock();
    let s = createGame(gameDef('skyjo')!.template, players('A', 'B', 'C'), c);
    const r = liveRounds(s)[0].id;
    s = setField(s, r, 'p1', 'ender', 1, c);
    for (const [pid, v] of [['p0', 5], ['p1', 10], ['p2', 1]] as const) s = setScore(s, r, pid, v, c).state;
    expect(scoreOf(s, r, 'p1')).toBe(20);
    expect(isDoubled(s, r, 'p1')).toBe(true);
    expect(roundLow(s, r, 'p2')).toBe(true);
    s = setScore(s, r, 'p1', 0, c).state;
    expect(scoreOf(s, r, 'p1')).toBe(0);
    s = setScore(s, r, 'p1', -3, c).state;
    expect(scoreOf(s, r, 'p1')).toBe(-3);   // allein am wenigsten: keine Verdopplung
    s = setScore(s, r, 'p1', 1, c).state;
    expect(scoreOf(s, r, 'p1')).toBe(2);    // Gleichstand mit C reicht nicht
  });
});

describe('Tisch-Modus', () => {
  it('Schwimmen: nur der Erste darf schwimmen, wer danach sein letztes Leben verliert, ist sofort raus', () => {
    const c = testClock();
    const t = gameDef('schwimmen')!.template;
    let s = createGame({ ...t, params: { ...t.params, swimFirst: true } }, players('A', 'B', 'C'), c);
    for (let k = 0; k < 3; k++) s = loseLife(s, 'p0', c);
    expect(lifeState(s).swimming.p0).toBe(true);
    for (let k = 0; k < 3; k++) s = loseLife(s, 'p1', c);
    expect(lifeState(s).swimming.p1).toBe(false);
    expect(lifeState(s).out.p1).toBe(5);
    expect(lifeState(s).alive).toEqual(['p0', 'p2']);
    s = loseLife(s, 'p0', c);
    expect(endState(s)?.text).toBe('C bleibt übrig');
  });
  it('Chic: rausschicken (Deckel zurück, kann nicht mehr verlieren) und Chic aus dem Rohr (verliert sofort, Spiel läuft weiter)', () => {
    const c = testClock();
    let s = createGame(gameDef('chic')!.template, players('A', 'B', 'C'), c);
    s = giveTokens(s, 'p0', 5, null, c); s = giveTokens(s, 'p1', 3, null, c);
    s = sendOut(s, 'p0', c);
    let ts = tokenState(s);
    expect(ts.gone.p0).toBe(true); expect(ts.hold.p0).toBe(0); expect(ts.middle).toBe(10); expect(ts.out.p0).toBe(true);
    expect(giveTokens(s, 'p0', 2, null, c)).toBe(s);   // Rausgeschickte bekommen keine Deckel mehr
    s = chicLoss(s, 'p1', c);
    ts = tokenState(s);
    expect(ts.chic.p1).toBe(1); expect(ts.loser).toBeNull();
    // B steht wie ein Verlierer hinten, A (rausgeschickt) nicht
    expect(totals(s)).toEqual({ p0: 0, p1: 1, p2: 0 });
    s = sendOut(s, 'p2', c);
    expect(tokenState(s).loser).toBe('p1');
    expect(endState(s)?.done).toBe(true);
  });
  it('Schwimmen: drei Leben, dann schwimmen, dann raus; der Letzte gewinnt', () => {
    const c = testClock();
    let s = createGame(gameDef('schwimmen')!.template, players('A', 'B', 'C'), c);
    expect(liveRounds(s)).toHaveLength(0);
    expect(anyScore(s)).toBe(false);
    for (let k = 0; k < 3; k++) s = loseLife(s, 'p0', c);
    expect(lifeState(s).swimming.p0).toBe(true);
    expect(lifeState(s).left.p0).toBe(0);
    s = loseLife(s, 'p0', c);
    expect(lifeState(s).out.p0).toBe(3);
    // Wer raus ist, verliert nichts mehr
    expect(loseLife(s, 'p0', c)).toBe(s);
    s = fire(s, 'p2', c);
    expect(lifeState(s).left).toEqual({ p0: -1, p1: 2, p2: 3 });
    for (let k = 0; k < 3; k++) s = loseLife(s, 'p1', c);
    expect(endState(s)).toEqual({ done: true, text: 'C bleibt übrig' });
    expect(loseLife(s, 'p2', c)).toBe(s);
    const rk = ranking(s);
    expect(rk.map(x => [x.player.name, x.place])).toEqual([['C', 1], ['B', 2], ['A', 3]]);
    expect(totals(s)).toEqual({ p0: 0, p1: 0, p2: 3 });
  });

  it('Schocken: aus der Mitte, dann vom Sieger, Hälften und Finale', () => {
    const c = testClock();
    let s = createGame(gameDef('schocken')!.template, players('A', 'B', 'C'), c);
    s = giveTokens(s, 'p0', 4, null, c);
    s = giveTokens(s, 'p1', 9, null, c);
    let t = tokenState(s);
    expect(t.middle).toBe(0);
    expect(t.hold).toEqual({ p0: 4, p1: 9, p2: 0 });
    // Mitte leer: ohne Geber passiert nichts, der Sieger gibt ab (höchstens, was er hat)
    expect(giveTokens(s, 'p0', 2, null, c)).toBe(s);
    s = giveTokens(s, 'p0', 20, 'p1', c);
    t = tokenState(s);
    expect(t.hold).toEqual({ p0: 0, p1: 0, p2: 0 });
    expect(t.half).toBe(2);
    expect(t.halves.p0).toBe(1);
    // Neue Hälfte: alles wieder in der Mitte
    s = giveTokens(s, 'p2', 3, null, c);
    expect(tokenState(s).middle).toBe(10);
    s = schockOut(s, 'p1', c);
    t = tokenState(s);
    expect(t.halves).toEqual({ p0: 1, p1: 1, p2: 0 });
    expect(t.half).toBe(3);
    expect(t.schock.p1).toBe(1);
    expect(endState(s)).toBeNull();
    // Finale
    s = schockOut(s, 'p0', c);
    expect(tokenState(s).loser).toBe('p0');
    expect(endState(s)).toEqual({ done: true, text: 'A verliert die Partie' });
    expect(ranking(s)[2].player.name).toBe('A');
    expect(tokenState(s).maxTake).toEqual({ n: 13, who: ['p1', 'p0'] });
  });

  it('Schocken: Gleichstand bei den Hälften entscheidet die Zahl der Deckel', () => {
    const c = testClock();
    let s = createGame(gameDef('schocken')!.template, players('A', 'B', 'C'), c);
    s = giveTokens(s, 'p0', 2, null, c);
    s = giveTokens(s, 'p1', 5, null, c);
    expect(ranking(s).map(x => x.player.name)).toEqual(['C', 'A', 'B']);
  });

  it('Phasen: ohne Schwimmen raus mit dem letzten Leben, Schocken nach einer Hälfte vorbei', () => {
    const c = testClock();
    const base = gameDef('schwimmen')!.template;
    let s = createGame({ ...base, params: { lives: 2, swim: false } }, players('A', 'B'), c);
    s = loseLife(s, 'p0', c); s = loseLife(s, 'p0', c);
    expect(lifeState(s).out.p0).toBe(1);
    expect(lifeState(s).swimming.p0).toBe(false);
    expect(endState(s)?.done).toBe(true);
    let t = createGame({ ...gameDef('schocken')!.template, params: { tokens: 5, halves: 1 } }, players('A', 'B'), c);
    t = giveTokens(t, 'p1', 5, null, c);
    expect(tokenState(t).loser).toBe('p1');
  });

  it('Chic: erst aus der Mitte, dann ist raus, wer keine Deckel hat, danach zurück in die Mitte', () => {
    const c = testClock();
    let s = createGame({ ...gameDef('schocken')!.template, params: { tokens: 9, halves: 1, phase2: 'return' } }, players('A', 'B', 'C', 'D'), c);
    s = giveTokens(s, 'p0', 4, null, c);
    s = giveTokens(s, 'p1', 3, null, c);
    expect(tokenState(s).phase).toBe(1);
    s = schockOut(s, 'p2', c);
    let t = tokenState(s);
    expect([t.phase, t.middle, t.hold.p2]).toEqual([2, 0, 2]);
    expect(t.out).toEqual({ p0: false, p1: false, p2: false, p3: true });
    // In Phase 2 gibt es nichts mehr aus der Mitte
    expect(giveTokens(s, 'p3', 1, null, c)).toBe(s);
    expect(returnTokens(s, 'p3', 1, c)).toBe(s);
    s = returnTokens(s, 'p2', 5, c);
    t = tokenState(s);
    expect([t.out.p2, t.middle, t.hold.p2]).toEqual([true, 2, 0]);
    s = returnTokens(s, 'p0', 4, c);
    t = tokenState(s);
    expect(t.loser).toBe('p1');
    expect(endState(s)?.done).toBe(true);
    expect(ranking(s)[3].player.name).toBe('B');
  });
  it('Geber rotiert reihum, Wizard immer, Rommé mit params.dealer', () => {
    const c = testClock();
    let s = createGame(gameDef('romme')!.template, players('A', 'B', 'C'), c);
    expect(dealerOf(s)?.name).toBe('A');
    s = play(s, liveRounds(s)[0]?.id ?? 'new', [5, 0, 10], c).s;
    expect(dealerOf(s)?.name).toBe('B');
    expect(dealerOf(createGame(gameDef('uno')!.template, players('A', 'B'), c))?.name).toBe('A');
    expect(dealerOf(createGame(gameDef('skyjo')!.template, players('A', 'B'), c))).toBeNull();
    expect(dealerOf(createGame(gameDef('wizard')!.template, players('A', 'B', 'C'), c))?.name).toBe('A');
  });
});

describe('Qwixx', () => {
  const start = () => { const c = testClock(); return { c, s: createGame(gameDef('qwixx')!.template, players('Laura', 'Max'), c) }; };
  it('Beispiel aus der Anleitung: 4, 3, 7 und 8 Kreuze, zwei Fehlwürfe ergeben 70', () => {
    let { s, c } = start(); const r = liveRounds(s)[0].id;
    for (const [k, v] of [['rot', 4], ['gelb', 3], ['gruen', 7], ['blau', 8], ['fehl', 2]] as const) s = setField(s, r, 'p0', k, v, c);
    expect(scoreOf(s, r, 'p0')).toBe(70);
    expect(scoreOf(s, r, 'p1')).toBeNull();
    expect(roundFull(s, r)).toBe(false);
  });
  it('gestaffelte Punkte bis 78, Fehlwürfe ziehen ab, ohne Kreuze zählt 0', () => {
    let { s, c } = start(); const r = liveRounds(s)[0].id;
    s = setField(s, r, 'p0', 'rot', 12, c); s = setField(s, r, 'p1', 'fehl', 4, c);
    expect(scoreOf(s, r, 'p0')).toBe(78);
    expect(scoreOf(s, r, 'p1')).toBe(-20);
    expect(roundFull(s, r)).toBe(true);
    expect(ranking(s)[0].player.name).toBe('Laura');
  });
});

describe('Jedes Spiel lässt sich starten', () => {
  it('mit der kleinsten und der größten erlaubten Spielerzahl', async () => {
    const { GAMES } = await import('./games');
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
    for (const d of GAMES) {
      const { min, max } = d.template.players;
      for (const n of [min, Math.min(max, names.length)]) {
        const s = createGame(d.template, players(...names.slice(0, n)), testClock());
        expect(s.game.seats, d.template.key + ' mit ' + n).toHaveLength(n);
      }
    }
  });
  it('Wizard zu zweit: 30 Runden', async () => {
    const { GAMES } = await import('./games');
    const w = GAMES.find(d => d.template.key === 'wizard')!;
    const s = createGame(w.template, players('A', 'B'), testClock());
    expect(s.game.rules.end).toEqual({ type: 'rounds', value: 30 });
  });
});

describe('Farben am Tisch', () => {
  it('gleiche Farbe: der Spätere bekommt für die Partie eine freie Farbe', () => {
    const clock = { now: () => '2026-12-14T20:00:00.000Z', uid: (() => { let n = 0; return () => 'x' + (++n); })() };
    const pl = [{ id: 'a', name: 'A', color: PLAYER_COLORS[0] }, { id: 'b', name: 'B', color: PLAYER_COLORS[0] }, { id: 'c', name: 'C', color: PLAYER_COLORS[1] }];
    const g = createGame(TPL.free, pl as never, clock);
    const cs = g.players.map(p => p.color);
    expect(cs[0]).toBe(PLAYER_COLORS[0]);
    expect(cs[2]).toBe(PLAYER_COLORS[1]);
    expect(new Set(cs).size).toBe(3);
    expect(cs[1]).toBe(PLAYER_COLORS[2]);
    expect(pl[1].color).toBe(PLAYER_COLORS[0]);   // Spieler selbst bleibt unverändert
  });
});

describe('Raus-Taste', () => {
  it('erkennt Raus, aber keine Zahl- oder Platztasten', () => {
    expect(isOutKey({ label: 'Raus', op: 'set', v: 0 })).toBe(true);
    expect(isOutKey({ label: '1.', op: 'set', v: 1 })).toBe(false);
    expect(isOutKey({ label: '0', op: 'set', v: 0 })).toBe(false);
    expect(isOutKey({ label: '+5', op: 'add', v: 5 })).toBe(false);
  });
  it('ist nach dem Ersten, der raus ist, für die anderen weg', () => {
    const c = testClock();
    let s = createGame(gameDef('romme')!.template, players('Ann', 'Ben', 'Cleo'), c);
    const r = setScore(s, 'new', 'p0', 0, c); s = r.state;
    expect(someoneOut(s, r.roundId!, 'p1')).toBe(true);
    expect(someoneOut(s, r.roundId!, 'p0')).toBe(false);
    expect(someoneOut(s, 'new', 'p1')).toBe(false);
  });
});
