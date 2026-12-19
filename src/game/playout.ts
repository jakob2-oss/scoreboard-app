/** Partie mit zufälligen, aber gültigen Eingaben durchspielen: für die Testspiele und die Beispiel-Welt.
 *  Nutzt nur die Aktionen des Stores, wie die App. */
import type { createStore } from '../store';
import {
  catChoices, endState, fieldOf, fieldsOf, hasPhases, inputOrder, isBids, isCats, isResultOnly, isSplit, liveRounds,
  rankIn, roundFull, roundNumber, scoreOf, seated, type GameState, isTable, isLives, lifeState, tokenState, sheetOf
} from './engine';

type Store = ReturnType<typeof createStore>;

export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Eine Partie mit zufälligen, spielgerechten Eingaben durchspielen; liefert den Stand kurz vor dem Beenden */
export function playOut(st: Store, r: () => number, maxRounds: number): GameState {
  const a = st.actions, pickOf = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  for (let step = 0; step < 2000; step++) {
    const s = st.get(), g = s.game!;
    if (s.sheet === 'result') break;
    // Tisch-Modus: bis zum Spielende, wie am Tisch per Antippen
    if (isTable(g)) {
      if (endState(g)?.done) break;
      const players = seated(g);
      if (isLives(g)) {
        const alive = players.filter(p => lifeState(g).out[p.id] === null);
        if (r() < .06) { a.setFireMode(true); a.tableTap(pickOf(alive).id); } else a.tableTap(pickOf(alive).id);
        if (r() < .05) { a.moveSeat(0, players.length - 1); }
        if (r() < .04 && s.undo.length) a.undo();
        continue;
      }
      const ts = tokenState(g), to = pickOf(players);
      a.tableTap(to.id);
      const givers = players.filter(p => p.id !== to.id && ts.hold[p.id] > 0);
      if (r() < .04) a.tableGive('schock');
      else if (ts.middle > 0) a.tableGive(1 + Math.floor(r() * 4));
      else if (givers.length) a.tableGive(1 + Math.floor(r() * 4), pickOf(givers).id);
      else a.closeSheet();
      continue;
    }
    // Wizard im Block: Ansagen in der Leiste, Stiche auf einem Blatt
    if (s.bidBar) { const cards = liveRounds(g).findIndex(r => r.id === s.bidBar) + 1; a.bidPick(Math.floor(r() * (cards + 1))); continue; }
    if (s.sheet === 'tricks' && s.rankRef && s.rankRef !== 'new') {
      const ref = s.rankRef, cards = liveRounds(g).findIndex(x => x.id === ref) + 1, ps = seated(g), t: Record<string, number> = {};
      let left = cards; ps.forEach((p, i) => { const v = i === ps.length - 1 ? left : Math.floor(r() * (left + 1)); t[p.id] = v; left -= v; });
      a.tricksCommit(ref, t); continue;
    }
    if (s.sheet === 'winner') { a.pickWinner(pickOf(seated(g)).id); continue; }
    if (s.sheet === 'skat') {
      if (r() < .1) { a.passRoundRef(s.rankRef!); continue; }
      a.setSkat({ player: pickOf(seated(g)).id, game: Math.floor(r() * 9), value: 18 + Math.floor(r() * 100), won: r() < .6 }); continue;
    }
    if (s.sheet === 'deal') {
      const ps = seated(g), d1 = pickOf(ps), d2 = r() < .7 ? pickOf(ps.filter(p => p.id !== d1.id)) : null;
      a.setDeal({ declarers: d2 ? [d1.id, d2.id] : [d1.id], kind: d2 ? 0 : 1, value: 1 + Math.floor(r() * 4), won: r() < .5, bockAdd: r() < .1 }); continue;
    }
    if (s.sheet === 'ender') { a.setEnder(r() < .2 ? null : pickOf(seated(g)).id); continue; }
    if (s.sheet === 'bidder') { a.setBidder(r() < .2 ? null : pickOf(seated(g)).id, 150 + 10 * Math.floor(r() * 10)); continue; }
    if (s.sheet === 'ranks') {
      const ref = s.rankRef!, open = seated(g).filter(p => ref === 'new' || rankIn(g, ref, p.id) === null);
      a.rankTap(pickOf(open).id); continue;
    }
    if (!s.edit) {
      const rounds = liveRounds(g), last = rounds[rounds.length - 1];
      if (!isCats(g) && rounds.length >= maxRounds && last && roundFull(g, last.id)) break;
      a.roundGo(); continue;
    }
    const e = s.edit, players = seated(g), n = players.length;
    if (isBids(g)) {
      const ref = e.ref as string, cards = roundNumber(g, ref);
      if (e.field === 'bid') { a.pick(Math.floor(r() * (cards + 1))); continue; }
      const order = inputOrder(g, ref), done = order.filter(k => fieldOf(g, ref, players[k].id, 'tricks') !== null);
      const left = cards - done.reduce((x, k) => x + (fieldOf(g, ref, players[k].id, 'tricks') ?? 0), 0);
      a.pick(done.length === n - 1 ? left : Math.floor(r() * (left + 1))); continue;
    }
    if (isCats(g)) {
      const open = liveRounds(g).filter(x => scoreOf(g, x.id, e.playerId) === null);
      const cat = pickOf(open); a.selectRef(cat.id);
      const ch = catChoices(cat.cat);
      if (ch) a.pick(r() < .15 ? 0 : pickOf(ch)); else { a.setValue(5 + Math.floor(r() * 26)); a.next(); }
      continue;
    }
    if (isSplit(g)) {
      const f = fieldsOf(g)!;
      if (e.field === f[0].key) a.setValue(pickOf([0, 20, 40, 60, 100, 150]));
      else { a.setValue(10 * Math.floor(r() * 16)); if (r() < .1) a.mul(-2); }
      a.next(); continue;
    }
    if (hasPhases(g)) { if (r() < .45) a.togglePhase(); a.setValue(r() < .3 ? 0 : 5 * Math.floor(r() * 20)); a.next(); continue; }
    if (g.game.rules.params?.zeroSum) {
      const i = players.findIndex(p => p.id === e.playerId);
      if (i === n - 1) a.rest(); else a.setValue(pickOf([-30, -20, -10, 10, 20, 30]));
      a.next(); continue;
    }
    // Qwixx: Kreuze je Reihe und Fehlwürfe, dann der Nächste
    if (sheetOf(g)) { for (const row of sheetOf(g)!) a.setSheet(row.key, Math.floor(r() * (row.max + 1))); a.sheetNext(); continue; }
    if (isResultOnly(g)) { a.setValue(g.game.rules.params?.unit === 'Platz' ? 1 + Math.floor(r() * n) : Math.floor(r() * 12)); a.next(); continue; }
    if (g.game.rules.params?.winnerOnly) { a.setValue(5 + Math.floor(r() * 150)); a.next(); continue; }
    a.setValue(g.game.rules.win === 'low' ? Math.floor(r() * 60) : Math.floor(r() * 80)); a.next();
  }
  return st.get().game!;
}

