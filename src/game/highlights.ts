import { shown, tr, plural } from '../i18n';
/** Die wichtigsten Kennzahlen einer Partie für die Siegerseite. Reine Funktionen, keine Oberfläche. */
import {
  fieldOf, fieldsOf, hasPhases, isBids, isCats, isRanks, rankIn, isResultOnly, isSplit, liveRounds, noteKey, notesOf, phasesDone,
  ranking, roundFull, scoreOf, seated, upperSum, zeroWins, roundWins, isLives, isTokens, lifeState, tokenState, tableRounds, type GameState
} from './engine';

export interface Highlight {
  /** Kurzer Titel, z. B. „Beste Runde“ */
  label: string;
  /** Wert als Text, z. B. „48“ oder „8 von 10“ */
  value: string;
  /** Wer, falls es eine Person betrifft */
  who?: string;
}

const fmt = (n: number) => (n < 0 ? '−' + Math.abs(n) : String(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const names = (l: string[]) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + tr(' und ', ' and ') + l[l.length - 1]);

/** Bis zu drei Kennzahlen, passend zum Spiel */
export function highlights(s: GameState): Highlight[] {
  if (isLives(s) || isTokens(s)) return tableHighlights(s);
  const players = seated(s), rounds = liveRounds(s).filter(r => roundFull(s, r.id) || players.some(p => scoreOf(s, r.id, p.id) !== null));
  const rk = ranking(s), out: Highlight[] = [];
  if (!rk.length || !rounds.length) return out;
  const high = s.game.rules.win === 'high';
  const top = <T,>(vals: { name: string; v: T }[], better: (a: T, b: T) => boolean) => {
    const best = vals.reduce<T | undefined>((m, x) => (m === undefined || better(x.v, m) ? x.v : m), undefined);
    return { v: best as T, who: names([...new Set(vals.filter(x => x.v === best).map(x => x.name))]) };
  };

  // Arschloch: Rollen-Geschichten statt Punkte
  if (isRanks(s)) {
    const n = players.length;
    const seq = players.map(p => ({ name: p.name, r: rounds.map(r => rankIn(s, r.id, p.id)).filter((x): x is number => x !== null) }));
    const praes = top(seq.map(x => ({ name: x.name, v: x.r.filter(v => v === 1).length })), (a, c) => a > c);
    if (praes.v > 0) out.push({ label: tr('Am häufigsten Präsident', 'Most often President'), value: `${praes.v}×`, who: praes.who });
    const streak = top(seq.map(x => { let c = 0, b = 0; for (const v of x.r) { c = v === 1 ? c + 1 : 0; b = Math.max(b, c); } return { name: x.name, v: b }; }), (a, c) => a > c);
    if (streak.v >= 2) out.push({ label: tr('Längste Amtszeit', 'Longest term'), value: plural(streak.v, 'Runde', 'Runden', 'round', 'rounds'), who: streak.who });
    const turns = (from: number, to: number) => seq.map(x => ({ name: x.name, v: x.r.slice(1).filter((v, i) => x.r[i] === from && v === to).length }));
    const fall = top(turns(1, n), (a, c) => a > c), rise = top(turns(n, 1), (a, c) => a > c);
    if (fall.v > 0) out.push({ label: tr('Tiefster Fall', 'Hardest fall'), value: `${fall.v}×`, who: fall.who });
    else if (rise.v > 0) out.push({ label: tr('Vom Arschloch zum Präsidenten', 'From Scum to President'), value: `${rise.v}×`, who: rise.who });
    const arsch = top(seq.map(x => ({ name: x.name, v: x.r.filter(v => v === n).length })), (a, c) => a > c);
    if (arsch.v > 0) out.push({ label: tr('Am häufigsten Arschloch', 'Most often Scum'), value: `${arsch.v}×`, who: arsch.who });
    return out.slice(0, 3);
  }

  // Spielspezifisch
  if (isBids(s)) {
    const hits = players.map(p => {
      const done = rounds.filter(r => fieldOf(s, r.id, p.id, 'tricks') !== null);
      return { name: p.name, v: done.filter(r => fieldOf(s, r.id, p.id, 'bid') === fieldOf(s, r.id, p.id, 'tricks')).length, n: done.length };
    });
    const b = top(hits.map(h => ({ name: h.name, v: h.v })), (a, c) => a > c);
    out.push({ label: tr('Ansagen getroffen', 'Bids made'), value: tr(`${b.v} von ${hits[0].n}`, `${b.v} of ${hits[0].n}`), who: b.who });
  }
  if (isCats(s)) {
    const k = players.map(p => ({ name: p.name, v: rounds.filter(r => r.cat?.fixed === 50 && scoreOf(s, r.id, p.id) === 50).length }));
    const kn = top(k, (a, c) => a > c);
    if (kn.v > 0) out.push({ label: tr('Kniffel', 'Yahtzees'), value: `${kn.v}×`, who: kn.who });
    const bonus = players.filter(p => upperSum(s, p.id).bonus > 0).map(p => p.name);
    out.push({ label: tr('Bonus oben', 'Upper bonus'), value: bonus.length ? '+' + (s.game.rules.params?.bonus?.value ?? 35) : tr('keiner', 'nobody'), who: bonus.length ? names(bonus) : undefined });
  }
  if (hasPhases(s)) {
    const ph = top(players.map(p => ({ name: p.name, v: phasesDone(s, p.id) })), (a, c) => a > c);
    out.push({ label: tr('Phasen geschafft', 'Phases completed'), value: tr(`${ph.v} von 10`, `${ph.v} of 10`), who: ph.who });
  }
  if (isSplit(s)) {
    const f = fieldsOf(s)![0];
    const m = top(players.flatMap(p => rounds.map(r => ({ name: p.name, v: fieldOf(s, r.id, p.id, f.key) ?? 0 }))), (a, c) => a > c);
    if (m.v > 0) out.push({ label: tr(`Höchste ${f.label}`, `Highest ${shown(f.label).toLowerCase()}`), value: fmt(m.v), who: m.who });
  }

  // Allgemein für Rundenspiele
  if (!isResultOnly(s) && !isCats(s)) {
    const cells = players.flatMap(p => rounds.map(r => ({ name: p.name, v: scoreOf(s, r.id, p.id) })).filter((x): x is { name: string; v: number } => x.v !== null));
    if (cells.length && zeroWins(s)) {
      // Rommé: die dickste Packung (meiste Strafpunkte in einer Runde) und wer am häufigsten raus war
      const worst = top(cells, (a, c) => a > c);
      if (worst.v > 0) out.push({ label: tr('Dickste Packung', 'Heaviest defeat'), value: fmt(worst.v), who: worst.who });
      const wins = top(players.map(p => ({ name: p.name, v: roundWins(s, p.id) })), (a, c) => a > c);
      if (wins.v > 0) out.push({ label: tr('Meiste Siege', 'Most wins'), value: `${wins.v}×`, who: wins.who });
    } else if (cells.length && !isBids(s)) {
      const zero = !!s.game.rules.params?.zeroSum;
      const best = top(cells, high || zero ? (a, c) => a > c : (a, c) => a < c);
      out.push({ label: zero ? tr('Größter Rundengewinn', 'Biggest round win') : tr('Beste Runde', 'Best round'), value: fmt(best.v), who: best.who });
    }
  }
  if (rk.length > 1 && rk[0].place !== rk[1].place && !s.game.rules.params?.unit?.startsWith('Platz')) {
    out.push({ label: tr('Vorsprung', 'Margin'), value: fmt(Math.abs(rk[0].total - rk[1].total)), who: rk[0].player.name });
  }
  if (!isResultOnly(s) && !isCats(s)) out.push({ label: tr('Runden', 'Rounds'), value: String(rounds.length) });

  // Notizfelder: höchste Summe je Feld
  for (const n of notesOf(s)) {
    const sums = players.map(p => ({ name: p.name, v: liveRounds(s).reduce((a, r) => a + (fieldOf(s, r.id, p.id, noteKey(n)) ?? 0), 0) }));
    const b = top(sums, (a, c) => a > c);
    if (b.v > 0) out.push({ label: n, value: fmt(b.v), who: b.who });
  }
  return out.slice(0, 3);
}

/** Tisch-Modus: Geschichten vom Tisch statt Punkte */
function tableHighlights(s: GameState): Highlight[] {
  const players = seated(s), n = tableRounds(s).length, out: Highlight[] = [];
  if (!n) return out;
  const name = (id: string) => players.find(p => p.id === id)?.name ?? '';
  if (isLives(s)) {
    const ls = lifeState(s), w = ls.alive.length === 1 ? ls.alive[0] : null;
    if (w) out.push({ label: tr('Übrig mit', 'Left with'), value: ls.left[w] > 0 ? plural(ls.left[w], 'Leben', 'Leben', 'life', 'lives') : tr('Schwimmen', 'Swimming'), who: name(w) });
    const outs = players.filter(p => ls.out[p.id] !== null).sort((a, b) => ls.out[a.id]! - ls.out[b.id]!);
    if (outs.length) out.push({ label: tr('Zuerst raus', 'First out'), value: tr(`nach ${ls.out[outs[0].id]! + 1} Runden`, `after ${plural(ls.out[outs[0].id]! + 1, '', '', 'round', 'rounds').trim()}`), who: outs[0].name });
    const swum = players.filter(p => ls.left[p.id] <= 0).length;
    out.push({ label: tr('Geschwommen', 'Swam'), value: tr(`${swum} von ${players.length}`, `${swum} of ${players.length}`) });
  } else {
    const ts = tokenState(s);
    if (ts.maxTake.n > 0) out.push({ label: tr('Meiste Deckel auf einmal', 'Most lids at once'), value: String(ts.maxTake.n), who: names(ts.maxTake.who.map(name)) });
    const sch = players.filter(p => ts.schock[p.id] > 0);
    if (sch.length) out.push({ label: tr('Schock aus kassiert', 'Hit by Schock out'), value: `${sch.reduce((a, p) => a + ts.schock[p.id], 0)}×`, who: names(sch.map(p => p.name)) });
    const lost = players.filter(p => ts.halves[p.id] > 0);
    if (lost.length && ts.need > 1) out.push({ label: tr('Hälften verloren', 'Halves lost'), value: String(lost.reduce((a, p) => a + ts.halves[p.id], 0)), who: names(lost.map(p => p.name)) });
  }
  out.push({ label: tr('Runden', 'Rounds'), value: String(n) });
  return out.slice(0, 3);
}
