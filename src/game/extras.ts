import {
  fieldOf, gebotOf, hasPhases, isBids, isCats, isExtraCat, isLives, isRanks, isResultOnly, isTable, lifeState, liveRounds, noteKey, notesOf,
  outOf, phaseIn, playedRounds, rankIn, roundEntries, roundWins, scoreOf, seated, tableRounds, tokenState, upperSum, zeroWins, type GameState
} from './engine';

export type Extra = Record<string, number | boolean>;
/** Stand der Kennzahlen: ältere Ergebnisse ohne diese Version werden beim Start nachberechnet */
export const EXTRA_VERSION = 3;

/** Rundensiege: wer in einer vollständigen Runde am besten abschneidet (bei Gleichstand alle) */
function bestRounds(f: GameState, pid: string): number {
  const high = f.game.rules.win === 'high', ps = seated(f);
  let n = 0;
  for (const r of liveRounds(f)) {
    const vals = ps.map(p => scoreOf(f, r.id, p.id));
    if (vals.some(v => v === null)) continue;
    const best = high ? Math.max(...(vals as number[])) : Math.min(...(vals as number[]));
    if (scoreOf(f, r.id, pid) === best && vals.filter(v => v === best).length < ps.length) n++;
  }
  return n;
}

/** Chic: hat sich jemand im letzten Duell (nur noch zwei im Spiel) rausgeschickt? */
function clutchOf(f: GameState): string | null {
  const gone = new Set<string>(), ps = seated(f);
  let who: string | null = null;
  for (const r of tableRounds(f)) for (const e of roundEntries(f, r.id)) {
    const v = e.values as { sentOut?: boolean };
    if (!v.sentOut) continue;
    if (ps.filter(p => !gone.has(p.id)).length === 2) who = e.playerId;
    gone.add(e.playerId);
  }
  return who && tokenState(f).loser && tokenState(f).loser !== who ? who : null;
}

/** Kennzahlen je Sitzplatz zum Speichern im Ergebnis: daraus entstehen Rekorde, Titel und Auszeichnungen */
export function resultExtras(f: GameState): Record<string, Extra> {
  const out: Record<string, Extra> = {};
  const rn = playedRounds(f), target = f.game.rules.end.type === 'target' ? f.game.rules.end.value : 0;
  const ts = isTable(f) && !isLives(f) ? tokenState(f) : null, clutch = ts && f.game.rules.params?.chic ? clutchOf(f) : null;
  for (const p of seated(f)) {
    const x: Extra = { v: EXTRA_VERSION };
    if (isCats(f)) {
      const k = liveRounds(f).filter(r => r.cat?.fixed === 50 && scoreOf(f, r.id, p.id) === 50).length;
      Object.assign(x, { kniffel: k, bonus: upperSum(f, p.id).bonus > 0 ? 1 : 0 });
      // Extra-Kniffel zählen nur, wenn jemand sie wirklich eingetragen hat (die Vorlage allein ändert nichts)
      if (liveRounds(f).some(r => isExtraCat(r) && seated(f).some(o => (scoreOf(f, r.id, o.id) ?? 0) > 0))) x.xk = 1;
    }
    for (const n of notesOf(f)) x[noteKey(n)] = liveRounds(f).reduce((a, r) => a + (fieldOf(f, r.id, p.id, noteKey(n)) ?? 0), 0);
    if (isRanks(f)) {
      // Rollen-Statistik: wie oft Präsident und Arschloch, längste Präsidenten-Serie
      const n = seated(f).length, ranks = liveRounds(f).map(r => rankIn(f, r.id, p.id));
      let streak = 0, best = 0;
      for (const v of ranks) { streak = v === 1 ? streak + 1 : 0; best = Math.max(best, streak); }
      Object.assign(x, { praes: ranks.filter(v => v === 1).length, arsch: ranks.filter(v => v === n).length, praesStreak: best });
    }
    if (isTable(f)) {
      // Schwimmen: geschwommen und Leben übrig; Schocken und Chic: Hälften, Schock aus, kassierte Deckel
      if (isLives(f)) { const ls = lifeState(f); Object.assign(x, { left: Math.max(0, ls.left[p.id]), swum: ls.left[p.id] <= 0 ? 1 : 0 }); }
      else if (ts) {
        Object.assign(x, { halves: ts.halves[p.id], schock: ts.schock[p.id], taken: ts.taken[p.id], tot: ts.total });
        if (clutch === p.id) x.clutch = 1;
      }
    }
    if (isBids(f)) {
      const rounds = liveRounds(f).filter(r => fieldOf(f, r.id, p.id, 'tricks') !== null);
      Object.assign(x, { rounds: rounds.length, hits: rounds.filter(r => fieldOf(f, r.id, p.id, 'bid') === fieldOf(f, r.id, p.id, 'tricks')).length });
    }
    // Rommé: gewonnene Runden (0 geschrieben) für die Siegquote
    if (zeroWins(f)) x.wins = roundWins(f, p.id);
    // Rundensiege allgemein (Skyjo, Uno …), nicht bei Kategorien, Ansagen, Rängen, Tisch und Phasen
    if (!isCats(f) && !isBids(f) && !isRanks(f) && !isTable(f) && !isResultOnly(f) && !hasPhases(f)) x.rw = zeroWins(f) ? roundWins(f, p.id) : bestRounds(f, p.id);
    if (hasPhases(f)) {
      const rs = liveRounds(f).filter(r => scoreOf(f, r.id, p.id) !== null);
      const ph = rs.filter(r => phaseIn(f, r.id, p.id)).length;
      Object.assign(x, { ph, fail: rs.length - ph });
    }
    // Binokel: Spiel gemacht und erfüllt, abgegangen, verfehlt (nur mit erfassten Rollen)
    if (liveRounds(f).some(r => gebotOf(f, r.id))) {
      let sp = 0, ab = 0, vf = 0, roles = 0;
      for (const r of liveRounds(f)) {
        const g = gebotOf(f, r.id); if (!g) continue;
        roles++;
        if (g.playerId !== p.id) continue;
        const o = outOf(f, r.id, p.id);
        if (o === 1) ab++; else if (o === 2) vf++; else sp++;
      }
      Object.assign(x, { sp, ab, vf, roles });
    }
    if (target) x.tgt = target;
    if (rn) x.rn = rn;
    out[p.id] = x;
  }
  return out;
}
