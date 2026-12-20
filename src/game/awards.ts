import { tr } from '../i18n';
import { resultOf, type HistGame, type HistResult } from './stats';

// ---------------------------------------------------------------- Klassen

/** Zehn Klassen: je Partie 1 Punkt, dazu 1 Punkt je Mitspieler, vor dem man landet */
export const CLASSES: { at: number; name: string }[] = [
  { at: 0, name: tr('Rookie', 'Rookie') }, { at: 10, name: tr('Spieler', 'Player') }, { at: 30, name: tr('Spielfreund', 'Regular') },
  { at: 60, name: tr('Kenner', 'Connoisseur') }, { at: 100, name: tr('Fuchs', 'Fox') }, { at: 175, name: tr('Stratege', 'Strategist') },
  { at: 300, name: tr('Meister', 'Master') }, { at: 500, name: tr('Großmeister', 'Grandmaster') }, { at: 800, name: tr('Legende', 'Legend') },
  { at: 1200, name: tr('Spielkönig', 'Game King') }
];

export const classPoints = (list: HistGame[], pid: string) => list.reduce((sum, g) => {
  const r = resultOf(g, pid); if (!r) return sum;
  return sum + 1 + g.results.filter(o => o.playerId !== pid && o.place > r.place).length;
}, 0);

export interface PlayerClass { level: number; name: string; points: number; from: number; next: number | null }
export function playerClass(list: HistGame[], pid: string): PlayerClass {
  const points = classPoints(list, pid);
  let i = 0; while (i + 1 < CLASSES.length && points >= CLASSES[i + 1].at) i++;
  return { level: i + 1, name: CLASSES[i].name, points, from: CLASSES[i].at, next: CLASSES[i + 1]?.at ?? null };
}

// ---------------------------------------------------------------- Spiel-Auszeichnungen
// Einheitlich: jede Stufe verlangt einen Sieg (Schocken und Chic: nicht verloren), Runden zählen erst ab 8 Runden
// (Wizard ab 10). Bronze ist eine starke Partie, Silber eine Ausnahmepartie, Gold eine Partie fürs Leben.

/** Eine erreichte Stufe: die erste Partie, die sie gebracht hat */
export interface Hit { gameId: string; at: string; value: string }
export interface Step { name: string; rule: string; hit: Hit | null }
/** Auszeichnungen eines Spiels: drei Stufen (Bronze, Silber, Gold), zwei Pech-Stufen und Besonderes */
export interface GameMedals { key: string; name: string; steps: Step[]; bad: Step[]; special: Step[] }

const num = (r: HistResult, k: string) => Number(r.extra?.[k] ?? 0);
const has = (r: HistResult, k: string) => r.extra?.[k] !== undefined;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const isLast = (g: HistGame, r: HistResult) => g.results.length > 1 && r.place > 1 && r.place === Math.max(...g.results.map(x => x.place));

/** Stufe einer einzelnen Partie: 0 bis 3 und der Wert dazu */
type Rate = (g: HistGame, r: HistResult) => { tier: number; value: string } | null;
interface Ladder { names: string[]; rules: string[]; rate: Rate }

/** Schwellen nach Zahl der Leute: [ab so vielen Leuten, Schwellen] absteigend sortiert nach Leuten */
const byCount = (n: number, list: [number, number[]][]) => (list.find(([k]) => n >= k) ?? list[list.length - 1])[1];
const ZU = ['', '', 'zu zweit', 'zu dritt', 'zu viert'], AB = ['', '', 'ab zwei', 'ab drei', 'ab vier', 'ab fünf'];
const WITH = ['', '', 'two', 'three', 'four', 'five'];
/** „70 % zu zweit, 55 % zu dritt, 40 % ab vier“: die erste Zeile der Liste gilt für alle ab dieser Zahl */
const peopleText = (list: [number, number[]][], i: number, unit: string, unitEn: string) => {
  const rev = [...list].reverse(), last = rev.length - 1;
  return tr(rev.map(([k, th], j) => `${th[i]}${unit} ${j === last ? AB[k] : ZU[k]}`).join(', '),
    rev.map(([k, th], j) => `${th[i]}${unitEn} with ${WITH[k]}${j === last ? ' or more' : ''}`).join(', '));
};

const tierOf = (v: number, th: number[], low = false) => th.reduce((t, x, i) => ((low ? v <= x : v >= x) ? i + 1 : t), 0);

/** Schwellen nach docs/STUFEN.md: Bronze etwa jede 10., Silber jede 40., Gold jede 150. Partie eines durchschnittlichen Spielers */
const ROUND_SHARE: [number, number[]][] = [[5, [40, 50, 60]], [4, [45, 55, 65]], [3, [55, 65, 75]], [2, [70, 80, 90]]];
const BINOKEL: [number, number[]][] = [[4, [30, 40, 55]], [3, [35, 50, 60]]];
const LIDS: [number, number[]][] = [[5, [3, 1, 0]], [4, [4, 1, 0]], [3, [6, 2, 0]]];
const QWIXX = [110, 135, 160];

function ladder(key: string, sample: HistResult[]): Ladder | null {
  switch (key) {
    case 'wizard':
      return {
        names: [tr('Wahrsager', 'Fortune Teller'), tr('Hellseher', 'Mind Reader'), tr('Orakel', 'Oracle')],
        rules: ['80', '90', '95'].map(v => tr(`Sieg mit ${v} % getroffenen Ansagen, ab 10 Runden`, `Win with ${v}% of bids made, 10 rounds or more`)),
        rate: (_, r) => { const n = num(r, 'rounds'); if (r.place !== 1 || n < 10) return null; const p = pct(num(r, 'hits'), n); return { tier: tierOf(p, [80, 90, 95]), value: `${p} %` }; }
      };
    case 'kniffel': {
      // Mit Extra-Kniffeln (je 100 Punkte) gelten höhere Schwellen, je Partie entschieden
      const XK = [280, 360, 440], PLAIN = [270, 300, 340];
      const xk = sample.some(r => num(r, 'xk') > 0);
      return {
        names: [tr('Glückswürfel', 'Lucky Dice'), tr('Würfelkönig', 'Dice King'), tr('Kniffel-Gott', 'Yahtzee God')],
        rules: PLAIN.map((v, i) => xk ? tr(`Sieg mit ${v} Punkten, mit Extra-Kniffeln ${XK[i]}`, `Win with ${v} points, ${XK[i]} with Yahtzee bonuses`) : tr(`Sieg mit ${v} Punkten`, `Win with ${v} points`)),
        rate: (g, r) => r.place !== 1 ? null : ({ tier: tierOf(r.total, g.results.some(x => num(x, 'xk') > 0) ? XK : PLAIN), value: tr(`${r.total} Punkte`, `${r.total} points`) })
      };
    }
    case 'romme': case 'skyjo': case 'uno':
      return {
        names: [tr('Abräumer', 'Sweeper'), tr('Kartenhai', 'Card Shark'), tr('Unantastbar', 'Untouchable')],
        rules: [0, 1, 2].map(i => tr(`Sieg mit gewonnenen Runden: ${peopleText(ROUND_SHARE, i, ' %', '')}; ab 8 Runden`, `Win with rounds won: ${peopleText(ROUND_SHARE, i, '', '%')}; 8 rounds or more`)),
        rate: (g, r) => {
          const n = num(r, 'rn'), w = has(r, 'rw') ? num(r, 'rw') : num(r, 'wins');
          if (r.place !== 1 || n < 8 || !(has(r, 'rw') || has(r, 'wins'))) return null;
          const p = pct(w, n); return { tier: tierOf(p, byCount(g.results.length, ROUND_SHARE)), value: tr(`${w} von ${n} Runden`, `${w} of ${n} rounds`) };
        }
      };
    case 'phase10':
      return {
        names: [tr('Phasenläufer', 'Phase Runner'), tr('Phasenjäger', 'Phase Hunter'), tr('Durchmarsch', 'Clean Sweep')],
        rules: [tr('Sieg mit höchstens drei Fehlversuchen', 'Win with three misses at most'), tr('Sieg mit höchstens einem Fehlversuch', 'Win with one miss at most'), tr('Sieg mit allen zehn Phasen auf Anhieb', 'Win with all ten phases at the first attempt')],
        rate: (_, r) => {
          if (r.place !== 1 || !has(r, 'ph') || num(r, 'ph') < 10) return null;
          const f = num(r, 'fail'); return { tier: tierOf(f, [3, 1, 0], true), value: f ? tr(`${f} ${f === 1 ? 'Fehlversuch' : 'Fehlversuche'}`, `${f} ${f === 1 ? 'miss' : 'misses'}`) : tr('ohne Fehlversuch', 'no misses') };
        }
      };
    case 'binokel':
      return {
        names: [tr('Standhaft', 'Steadfast'), tr('Reizkönig', 'Bidding King'), tr('Binokel-Baron', 'Binokel Baron')],
        rules: [0, 1, 2].map(i => tr(`Sieg, nie abgegangen, als Spielmacher gewonnen: ${peopleText(BINOKEL, i, ' %', '')}; ab 8 Runden`, `Win, never conceded, won as declarer: ${peopleText(BINOKEL, i, '', '%')}; 8 rounds or more`)),
        rate: (g, r) => {
          const n = num(r, 'roles'); if (r.place !== 1 || n < 8 || num(r, 'ab') > 0) return null;
          const p = pct(num(r, 'sp'), n); return { tier: tierOf(p, byCount(g.results.length, BINOKEL)), value: tr(`${num(r, 'sp')} von ${n} Runden`, `${num(r, 'sp')} of ${n} rounds`) };
        }
      };
    case 'arschloch':
      return {
        names: [tr('Hofstaat', 'Courtier'), tr('Staatschef', 'Head of State'), tr('Alleinherrscher', 'Sole Ruler')],
        rules: [tr('Sieg, nie Arschloch, ab 8 Runden', 'Win, never the scum, 8 rounds or more'), tr('Dazu 60 % der Runden Präsident', 'Plus president in 60% of rounds'), tr('Dazu 80 % der Runden Präsident', 'Plus president in 80% of rounds')],
        rate: (_, r) => {
          const n = num(r, 'rn'); if (r.place !== 1 || n < 8 || num(r, 'arsch') > 0 || !has(r, 'praes')) return null;
          const p = pct(num(r, 'praes'), n); return { tier: 1 + tierOf(p, [60, 80]), value: tr(`${num(r, 'praes')} von ${n} Runden Präsident`, `president in ${num(r, 'praes')} of ${n} rounds`) };
        }
      };
    case 'qwixx':
      return {
        names: [tr('Kreuzritter', 'Cross Knight'), tr('Reihenschließer', 'Row Closer'), tr('Kreuzkönig', 'Cross King')],
        rules: QWIXX.map(v => tr(`Sieg mit ${v} Punkten`, `Win with ${v} points`)),
        rate: (_, r) => r.place !== 1 ? null : ({ tier: tierOf(r.total, QWIXX), value: tr(`${r.total} Punkte`, `${r.total} points`) })
      };
    case 'schocken': case 'chic':
      return {
        names: [tr('Sauber', 'Clean'), tr('Fast blank', 'Nearly Spotless'), tr('Weiße Weste', 'Spotless')],
        rules: [0, 1].map(i => tr(`Nicht verloren, höchstens so viele Deckel kassiert: ${peopleText(LIDS, i, '', '')}`, `Not lost, lids taken at most: ${peopleText(LIDS, i, '', '')}`))
          .concat(tr('Nicht verloren, keinen einzigen Deckel kassiert', 'Not lost, not a single lid taken')).map(x => x + tr('; ab 6 Deckeln', '; 6 lids or more')),
        rate: (g, r) => {
          if (!has(r, 'taken') || num(r, 'tot') < 6 || g.results.length < 3 || isLast(g, r)) return null;
          const t = num(r, 'taken'); return { tier: tierOf(t, byCount(g.results.length, LIDS), true), value: t ? tr(`${t} Deckel`, `${t} ${t === 1 ? 'lid' : 'lids'}`) : tr('kein Deckel', 'no lids') };
        }
      };
    default: return null;
  }
}

/** Längste Folge in den Partien eines Spiels (zeitlich), die eine Bedingung erfüllen; Stufen bei den Schwellen */
function streakSteps(games: HistGame[], pid: string, ok: (g: HistGame, r: HistResult) => boolean, th: number[], names: string[], rule: (n: number) => string): Step[] {
  const hits: (Hit | null)[] = th.map(() => null);
  let c = 0;
  for (const g of games) {
    const r = resultOf(g, pid)!; c = ok(g, r) ? c + 1 : 0;
    th.forEach((t, i) => { if (c >= t && !hits[i]) hits[i] = { gameId: g.id, at: g.finishedAt, value: tr(`${c} in Folge`, `${c} in a row`) }; });
  }
  return th.map((t, i) => ({ name: names[i], rule: rule(t), hit: hits[i] }));
}

/** Siege in Folge, gewichtet nach Zahl der Leute: ein Sieg zu zweit zählt 1, zu dritt 1,58, zu viert 2 (log2 der Leute).
 *  So ist jede Stufe gleich unwahrscheinlich, egal wie viele mitspielen: zu zweit 4, 6, 8 Siege, zu dritt 3, 4, 6, ab vier 2, 3, 4. */
const RUN = [4, 6, 8], RUN_RULE: [number, number[]][] = [[4, [2, 3, 4]], [3, [3, 4, 6]], [2, [4, 6, 8]]];
function winRun(games: HistGame[], pid: string, names: string[]): Step[] {
  const hits: (Hit | null)[] = [null, null, null];
  let w = 0, c = 0;
  for (const g of games) {
    const r = resultOf(g, pid)!;
    if (r.place === 1) { w += Math.log2(g.results.length); c++; } else { w = 0; c = 0; }
    RUN.forEach((t, i) => { if (w >= t - 1e-9 && !hits[i]) hits[i] = { gameId: g.id, at: g.finishedAt, value: tr(`${c} in Folge`, `${c} in a row`) }; });
  }
  return names.map((name, i) => ({ name, rule: tr(`Siege in Folge: ${peopleText(RUN_RULE, i, '', '')}`, `Wins in a row: ${peopleText(RUN_RULE, i, '', '')}`), hit: hits[i] }));
}

const POSTPONED = new Set(['schafkopf', 'doppelkopf']);

/** Eigene Namen je Spiel, wo sich Spiele eine Regel teilen (Bronze, Silber, Gold) */
const OWN: Record<string, [string, string][]> = {
  romme: [['Ausleger', 'Melder'], ['Kartenhai', 'Card Shark'], ['Kartenkönig', 'Card King']],
  skyjo: [['Tiefstapler', 'Lowballer'], ['Tiefflieger', 'Low Flyer'], ['Absoluter Nullpunkt', 'Absolute Zero']],
  uno: [['Schnellableger', 'Quick Dropper'], ['Farbwechsler', 'Color Changer'], ['Kartenkaiser', 'Card Emperor']],
  schocken: [['Glücksbecher', 'Lucky Cup'], ['Deckelscheu', 'Lid Shy'], ['Weiße Weste', 'Spotless']],
  chic: [['Stilsicher', 'Stylish'], ['Feiner Pinkel', 'Dandy'], ['Ganz schön chic', 'Very Chic']],
  scrabble: [['Wortfinder', 'Word Finder'], ['Wortakrobat', 'Word Acrobat'], ['Wandelndes Lexikon', 'Walking Dictionary']],
  siedler: [['Landnehmer', 'Settler'], ['Baumeister', 'Master Builder'], ['Inselherrscher', 'Island Ruler']],
  monopoly: [['Hausbesitzer', 'Homeowner'], ['Hotelier', 'Hotelier'], ['Monopolist', 'Monopolist']],
  skat: [['Stichsicher', 'Trick Taker'], ['Skatbruder', 'Skat Buddy'], ['Grand Hand', 'Grand Hand']],
  schwimmen: [['Wasserratte', 'Water Rat'], ['Rettungsschwimmer', 'Lifeguard'], ['Unsinkbar', 'Unsinkable']]
};
const ownNames = (key: string) => OWN[key]?.map(([de, en]) => tr(de, en));

/** Alle Spiel-Auszeichnungen eines Spielers, je gespieltem Spiel; Spiele mit Mitspielern */
export function gameMedals(list: HistGame[], pid: string): GameMedals[] {
  const mine = [...list].filter(g => resultOf(g, pid) && g.results.length > 1).sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const keys = [...new Set(mine.map(g => g.key))];
  const out: GameMedals[] = [];
  for (const key of keys) {
    if (POSTPONED.has(key)) continue;
    const games = mine.filter(g => g.key === key), name = games[games.length - 1].name;
    const lad = ladder(key, games.map(g => resultOf(g, pid)!));
    let steps: Step[];
    if (lad) {
      const hits: (Hit | null)[] = [null, null, null];
      for (const g of games) {
        const v = lad.rate(g, resultOf(g, pid)!); if (!v) continue;
        for (let t = 0; t < v.tier; t++) if (!hits[t]) hits[t] = { gameId: g.id, at: g.finishedAt, value: v.value };
      }
      const names = ownNames(key) ?? lad.names;
      steps = names.map((n, i) => ({ name: n, rule: lad.rules[i], hit: hits[i] }));
    } else {
      // Spiele ohne eigene Kennzahl: Siege in Folge
      steps = winRun(games, pid, ownNames(key) ?? [tr('Hattrick', 'Hat Trick'), tr('Siegeszug', 'Winning Run'), tr('Unbesiegbar', 'Unbeatable')]);
    }
    const bad = streakSteps(games, pid, isLast, [3, 5], [tr('Pechsträhne', 'Bad Run'), tr('Unglücksrabe', 'Jinxed')], n => tr(`${n}-mal in Folge Letzter`, `Last ${n} times in a row`));
    const special: Step[] = [];
    if (key === 'chic') {
      const g = games.find(x => num(resultOf(x, pid)!, 'clutch') > 0);
      special.push({ name: tr('Eiskalt', 'Ice Cold'), rule: tr('Im letzten Duell rausgeschickt', 'Sent yourself out in the final duel'), hit: g ? { gameId: g.id, at: g.finishedAt, value: tr('letztes Duell', 'final duel') } : null });
    }
    out.push({ key, name, steps, bad, special });
  }
  return out;
}

/** Zahl erreichter Stufen (ohne Pech) für eine kurze Übersicht */
export const medalCount = (m: GameMedals[]) => m.reduce((n, x) => n + [...x.steps, ...x.special].filter(s => s.hit).length, 0);

/** Erreichte Auszeichnungen als einfache Liste (für Freunde auf dem Server): Stufe, Name, Regel, wann und womit */
export interface EarnedAward { name: string; cls: string; game?: string; gname?: string; rank: number; rule: string; at?: string; value?: string }
const TIER_CLS = ['bronze', 'silber', 'gold'];
export function earnedAwards(list: HistGame[], pid: string, titles: { title: string; reason: string }[]): EarnedAward[] {
  const got: EarnedAward[] = [];
  for (const m of gameMedals(list, pid)) {
    const i = m.steps.reduce((x, s, j) => (s.hit ? j : x), -1);
    if (i >= 0) { const s = m.steps[i]; got.push({ name: s.name, cls: TIER_CLS[i], game: m.key, gname: m.name, rank: i === 2 ? 4 : i + 1, rule: s.rule, at: s.hit!.at, value: s.hit!.value }); }
    m.special.filter(s => s.hit).forEach(s => got.push({ name: s.name, cls: 'special', game: m.key, gname: m.name, rank: 3, rule: s.rule, at: s.hit!.at, value: s.hit!.value }));
    m.bad.forEach((s, j) => { if (s.hit) got.push({ name: s.name, cls: 'pech' + (j ? ' two' : ''), game: m.key, gname: m.name, rank: 0.5 + j * 0.1, rule: s.rule, at: s.hit.at, value: s.hit.value }); });
  }
  titles.forEach(t => got.push({ name: t.title, cls: 'special', rank: 3, rule: t.reason }));
  return got.sort((a, b) => b.rank - a.rank);
}
