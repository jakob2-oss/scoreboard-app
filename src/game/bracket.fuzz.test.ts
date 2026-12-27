import { describe, expect, it } from 'vitest';
import { swapCandidates, swapPlayers, champion, createBracket, finished, pairDone, recordGame, setPairResult, standings, plannedRounds, roundName, resetMatch, canReset, type Bracket, type Match } from './bracket';

/** Zufallsdurchläufe: viele Turnierformen komplett durchspielen, es darf nichts hängen oder kaputtgehen */
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const shuffle = <T>(a: T[], r: () => number) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

const findMatchById = (b: Bracket, id: string) => b.rounds.flatMap(r => r.matches).find(m => m.id === id);
/** Offene Tische: noch ohne Sieger, kein Freilos */
const open = (b: Bracket) => b.rounds.flatMap(r => r.matches).filter(m => !m.winners && !m.bye && m.players.length > 1);

function playOne(b: Bracket, m: Match, r: () => number, uid: () => string, gid: () => string): Bracket {
  if (m.pairs) {
    const k = m.pairs.findIndex(p => !pairDone(p)), p = m.pairs[k];
    // Duell in der Gruppe: mal per Partie, mal von Hand, auch Unentschieden
    if (r() < 0.3) return setPairResult(b, m.id, k, r() < 0.2 ? null : r() < 0.5 ? p.a : p.b, uid);
    const tie = r() < 0.15, [x, y] = shuffle([p.a, p.b], r);
    return recordGame(b, m.id, gid(), [{ playerId: x, place: 1 }, { playerId: y, place: tie ? 1 : 2 }], uid);
  }
  const order = shuffle(m.players, r);
  return recordGame(b, m.id, gid(), order.map((playerId, i) => ({ playerId, place: i + 1 })), uid);
}

describe('Turniere im Zufallsdurchlauf', () => {
  it('jede Form endet mit einem Sieger und einem vollständigen Endstand', () => {
    let runs = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const r = rng(seed); let n = 0, g = 0; const uid = () => 'm' + (++n), gid = () => 'g' + (++g);
      const players = 2 + Math.floor(r() * 15), ids = Array.from({ length: players }, (_, i) => 'p' + i);
      const size = r() < 0.6 ? 2 : 3 + Math.floor(r() * 3);
      const withGroups = players >= 4 && r() < 0.4;
      const opts = {
        size, advance: 1 + Math.floor(r() * (size - 1)), bestOf: [1, 3, 5][Math.floor(r() * 3)], places: r() < 0.4,
        groups: withGroups ? { count: 1 + Math.floor(r() * 4), games: 1 + Math.floor(r() * 3), advance: 1 + Math.floor(r() * 3), duels: r() < 0.5 } : null
      };
      let b = createBracket(shuffle(ids, r), opts, uid);
      const planned = plannedRounds(b, players);
      expect(planned.length, `Plan ${seed}`).toBeGreaterThan(0);
      let steps = 0, resets = 0;
      while (open(b).length) {
        const list = open(b), m = list[Math.floor(r() * list.length)];
        // ab und zu vorher zwei Spieler offener Tische tauschen
        if (r() < 0.15) { const c = swapCandidates(b, m.id); if (c.length) { const who = m.players[Math.floor(r() * m.players.length)], other = c[Math.floor(r() * c.length)]; b = swapPlayers(b, m.id, who, other);
          for (const x of b.rounds.flatMap(q => q.matches)) { if (x.pairs) expect(x.pairs.every(p => x.players.includes(p.a) && x.players.includes(p.b)), `Seed ${seed}: Gruppenduelle passen nach Tausch nicht mehr zur Gruppe`).toBe(true); }
          const round = b.rounds.find(q => q.matches.some(x => x.id === m.id))!, inRound = round.matches.filter(x => (x.tier ?? 1) === (m.tier ?? 1)).flatMap(x => x.players);
          expect(new Set(inRound).size, `Seed ${seed}: nach Tausch jemand doppelt in der Runde`).toBe(inRound.length); } }
        const m2 = findMatchById(b, m.id); if (!m2 || m2.winners) continue;
        b = playOne(b, m2, r, uid, gid);
        // ab und zu ein Ergebnis zurücknehmen, das Turnier muss sich davon erholen
        if (resets < 2 && r() < 0.03) { const done = b.rounds.flatMap(x => x.matches).filter(x => x.winners && !x.bye && canReset(b, x.id)); if (done.length) { b = resetMatch(b, done[Math.floor(r() * done.length)].id); resets++; } }
        expect(++steps, `hängt bei Seed ${seed} ${JSON.stringify(opts)}`).toBeLessThan(2000);
      }
      const ctx = `Seed ${seed}, ${players} Spieler, ${JSON.stringify(opts)}`;
      expect(champion(b), ctx).toBeTruthy();
      expect(finished(b), ctx).toBe(true);
      const st = standings(b);
      expect(st.map(s => s.playerId).sort(), ctx).toEqual([...ids].sort());
      expect(st.filter(s => s.place === 1).map(s => s.playerId), ctx).toEqual([champion(b)]);
      expect(st.every(s => s.place >= 1 && s.place <= players), ctx).toBe(true);
      // Mit „Alle Plätze ausspielen“ bei Duellen: jeder Platz genau einmal
      if (b.places) expect(new Set(st.map(s => s.place)).size, ctx).toBe(players);
      b.rounds.forEach((_, i) => expect(roundName(b, i, players), ctx).toBeTruthy());
      runs++;
    }
    expect(runs).toBe(600);
  });
});

describe('Ligen im Zufallsdurchlauf', () => {
  it('Spielplan bleibt gültig bei Tauschen, Verlegen, Rückrunde und endet mit voller Tabelle', async () => {
    const L = await import('./league');
    for (let seed = 1; seed <= 300; seed++) {
      const r = rng(seed); let n = 0, g = 0; const uid = () => 'f' + (++n);
      const players = 2 + Math.floor(r() * 9), ids = Array.from({ length: players }, (_, i) => 'p' + i);
      let l: import('./league').League = { players: ids, schedule: L.roundRobin(ids, r() < 0.3, uid) };
      const ctx = `Seed ${seed}, ${players} Spieler`; let moved = false;
      const sh = () => l.schedule!.map(z => `${z.day}:${z.a}-${z.b}${z.result ? '*' : ''}${z.leg === 2 ? 'R' : ''}`).join(' ');
      let last = '';
      for (let steps = 0; !L.planDone(l); steps++) {
        expect(steps, ctx).toBeLessThan(500);
        expect(l.schedule!.every(z => z.a !== z.b), `${ctx} Selbst-Duell nach ${last}`).toBe(true);
        last = sh();
        const s = l.schedule!, openF = s.filter(f => !f.result), f = openF[Math.floor(r() * openF.length)], x = r();
        if (x < 0.08) { const t = L.moveTargets(l, f.id); if (t.length) { l = L.moveFixture(l, f.id, t[Math.floor(r() * t.length)]); moved = true; } continue; }
        if (x < 0.12) {
          const who = r() < 0.5 ? f.a : f.b, sw = L.swapTargets(l, f.id, who); if (!sw.length) continue;
          const key = (z: { a: string; b: string; leg?: number }) => `${z.leg ?? 1}:${[z.a, z.b].sort().join('-')}`;
          const done = new Set(l.schedule!.filter(z => z.result).map(key));
          const dups = (q: typeof l) => q.schedule!.map(key).filter((k, i, all) => all.indexOf(k) !== i).length, before = dups(l);
          const y = sw[Math.floor(r() * sw.length)];
          l = L.swapFixture(l, f.id, who, y);
          // doppelte Paarungen nur, wenn der Tausch ein schon gespieltes Duell wiederholt (dann ist es ein Rückspiel)
          const other = who === f.a ? f.b : f.a, g2 = s.find(z => z.id !== f.id && z.day === f.day && !z.result && (z.a === y || z.b === y) && z.a !== who && z.b !== who)!;
          const yOld = g2.a === y ? g2.b : g2.a, rematch = [key({ a: y, b: other, leg: f.leg }), key({ a: who, b: yOld, leg: f.leg })].some(k => done.has(k));
          // keine neuen doppelten Paarungen (frühere Rückspiele bleiben, wie sie sind)
          if (!rematch && !moved) expect(dups(l), `${ctx} Tausch ${who}<->${y}`).toBeLessThanOrEqual(before);
          if (!moved) for (const d of new Set(l.schedule!.map(z => z.day))) { const day = l.schedule!.filter(z => z.day === d).flatMap(z => [z.a, z.b]); expect(new Set(day).size, `${ctx} Tausch ${who}<->${y} Tag ${d}`).toBe(day.length); }
          continue;
        }
        if (x < 0.14) { l = L.setTwice(l, !s.some(q => q.leg === 2), uid); continue; }
        if (x < 0.4) { l = L.setFixture(l, f.id, (['a', 'b', 'draw'] as const)[Math.floor(r() * 3)]); continue; }
        const [w, v] = shuffle([f.a, f.b], r);
        l = L.recordFixture(l, f.id, 'g' + (++g), [{ playerId: w, place: 1 }, { playerId: v, place: r() < 0.1 ? 1 : 2 }]);
      }
      const s = l.schedule!;
      // niemand spielt an einem Spieltag zweimal (Verlegen darf ein Nachholspiel dazustellen), niemand gegen sich selbst
      if (!moved) for (const d of new Set(s.map(f => f.day))) { const day = s.filter(f => f.day === d).flatMap(f => [f.a, f.b]); expect(new Set(day).size, `${ctx} Tag ${d}`).toBe(day.length); }
      expect(s.every(f => f.a !== f.b), ctx).toBe(true);
      const t = L.leagueTable(l);
      expect(t.map(x => x.playerId).sort(), ctx).toEqual([...ids].sort());
      const played = t.reduce((a, x) => a + x.played, 0);
      expect(played, ctx).toBe(s.length * 2);
      expect(t.reduce((a, x) => a + x.wins, 0), ctx).toBe(t.reduce((a, x) => a + x.losses, 0));
      const pl = L.leaguePlaces(t);
      expect(pl[0], ctx).toBe(1);
      expect(pl.every((p, i) => i === 0 || p >= pl[i - 1]), ctx).toBe(true);
    }
  });
});
