import { isEn, tr } from '../i18n';
const fmtN = (n: number) => n.toLocaleString(isEn ? 'en-US' : 'de-DE');
/** Statistik über abgeschlossene Partien. Reine Funktionen, keine Oberfläche. */

export interface HistResult { playerId: string; total: number; place: number; extra?: Record<string, number | boolean> }
/** occasion: Name der Serie (zur Anzeige), eventId: Verweis auf die Serie, alsoIn: weitere Serien */
export interface HistGame { id: string; key: string; name: string; finishedAt: string; occasion?: string | null; eventId?: string | null; alsoIn?: string[];
  /** Tisch im Turnier oder Begegnung in der Liga, zu der die Partie gehört */
  matchId?: string | null; results: HistResult[];
  /** Nur im Papierkorb: wann gelöscht */
  deletedAt?: string | null;
  /** Empfangene Partie: Konto, das eingetragen hat (fehlt: auf diesem Gerät eingetragen) */
  scorer?: string | null;
  /** Lokal gelöscht, zählt aber weiter in ihrer Serie */
  kept?: boolean }

/** Gehört die Partie zu dieser Serie (als erste oder weitere)? */
export const inEvent = (g: { eventId?: string | null; alsoIn?: string[] | null }, id: string) => g.eventId === id || !!g.alsoIn?.includes(id);
/** Alle Serien einer Partie, die erste zuerst */
export const eventsOf = (g: { eventId?: string | null; alsoIn?: string[] | null }) => [...(g.eventId ? [g.eventId] : []), ...(g.alsoIn ?? []).filter(x => x !== g.eventId)];

/** Zeitraum: alles, 30 Tage, laufendes Jahr oder eine Serie */
export type TimeFilter = 'all' | '30' | 'year' | { event: string };

export const resultOf = (g: HistGame, pid: string) => g.results.find(r => r.playerId === pid);
export const isWin = (g: HistGame, pid: string) => resultOf(g, pid)?.place === 1;

export function filterGames(list: HistGame[], pid: string, time: TimeFilter, key: string | null, now = Date.now()): HistGame[] {
  const year = new Date(now).getFullYear();
  return list.filter(g => !!resultOf(g, pid))
    .filter(g => time === 'all'
      || (time === '30' ? now - Date.parse(g.finishedAt) <= 30 * 864e5
        : time === 'year' ? new Date(g.finishedAt).getFullYear() === year
          : inEvent(g, time.event)))
    .filter(g => !key || g.key === key);
}

/**
 * Leistung: Platzierung im Verhältnis zum Durchschnitt.
 * Je Partie zählen die geschlagenen Gegner (Gleichstand halb), erwartet ist die Hälfte der Gegner: (Spieler − 1) ÷ 2.
 * Größere Runden wiegen mehr. 1 = Durchschnitt, 2 = immer gewonnen, 0 = immer Letzter.
 */
export function performance(list: HistGame[], pid: string) {
  let beaten = 0, expected = 0, played = 0;
  for (const g of list) {
    const r = resultOf(g, pid); if (!r || g.results.length < 2) continue;
    played++;
    expected += (g.results.length - 1) / 2;
    beaten += g.results.filter(o => o.place > r.place).length + g.results.filter(o => o !== r && o.place === r.place).length / 2;
  }
  return { played, beaten, expected, score: expected ? Math.round(beaten / expected * 100) / 100 : 0 };
}

export function summary(list: HistGame[], pid: string) {
  const played = list.length, wins = list.filter(g => isWin(g, pid)).length;
  return { played, wins, losses: played - wins, rate: played ? Math.round(wins / played * 100) : 0 };
}

/** Siegquote je Spiel, beste zuerst */
export function byGame(list: HistGame[], pid: string) {
  const map = new Map<string, { key: string; name: string; played: number; wins: number }>();
  for (const g of list) {
    const x = map.get(g.key) ?? { key: g.key, name: g.name, played: 0, wins: 0 };
    x.played++; if (isWin(g, pid)) x.wins++;
    map.set(g.key, x);
  }
  return [...map.values()].sort((a, b) => b.wins / b.played - a.wins / a.played || b.played - a.played);
}

/** Direktvergleich: gemeinsame Partien und wie oft jeder unter den Gewählten vorn lag (Gleichstand zählt für alle) */
export function headToHead(list: HistGame[], ids: string[]) {
  const shared = list.filter(g => ids.every(id => resultOf(g, id)));
  const ahead: Record<string, number> = Object.fromEntries(ids.map(id => [id, 0]));
  for (const g of shared) {
    const best = Math.min(...ids.map(id => resultOf(g, id)!.place));
    ids.forEach(id => { if (resultOf(g, id)!.place === best) ahead[id]++; });
  }
  return { shared: shared.length, ahead };
}

/** Wizard: Anteil richtig angesagter Runden */
export function bidHits(list: HistGame[], pid: string) {
  let hits = 0, rounds = 0;
  for (const g of list) { const e = resultOf(g, pid)?.extra; if (e) { hits += Number(e.hits || 0); rounds += Number(e.rounds || 0); } }
  return { hits, rounds, rate: rounds ? Math.round(hits / rounds * 100) : 0 };
}

/** Serien, in denen die Partien liegen (ohne Doppelte, Reihenfolge wie die Liste) */
export function eventIds(list: HistGame[]): string[] {
  return [...new Set(list.flatMap(g => eventsOf(g)))];
}

// ---------------------------------------------------------------- Serien

/** Vorschlag für Platzpunkte: 3 für den ersten, 2 für den zweiten, 1 für den dritten Platz */
export const DEFAULT_POINTS = [3, 2, 1];
export const placePoints = (place: number, pts: number[]) => pts[place - 1] ?? 0;

export interface SeriesRow {
  playerId: string; played: number; wins: number; points: number;
  /** Platzpunkte pro Partie */
  avg: number;
  /** Anteil der geschlagenen Gegner in Prozent; gleicht unterschiedlich große Runden aus */
  rate: number;
  /** Leistung: Siege im Verhältnis zur Erwartung */
  perf: number;
  /** Weniger Partien als das Minimum der Serie: steht ohne Platz am Ende */
  short?: boolean;
}
/** Wertungsregeln einer Serie: Mindestzahl Partien für die Tabelle, nur die besten X Partien zählen (0 = alle) */
export interface SeriesOpts { minGames?: number; bestOf?: number }
export const seriesOpts = (e: { minGames?: number | null; bestOf?: number | null }): SeriesOpts => ({ minGames: e.minGames ?? 0, bestOf: e.bestOf ?? 0 });
export type SeriesSort = 'perf' | 'points' | 'avg' | 'rate';

/** Tabelle einer Serie. Wer nicht dabei war, bekommt für die Partie nichts; Schnitt und Quote gleichen das aus. */
export function seriesTable(list: HistGame[], pts: number[], sort: SeriesSort = 'perf', o: SeriesOpts = {}): SeriesRow[] {
  const map = new Map<string, SeriesRow & { beaten: number; faced: number; got: number[] }>();
  for (const g of list) for (const r of g.results) {
    const x = map.get(r.playerId) ?? { playerId: r.playerId, played: 0, wins: 0, points: 0, avg: 0, rate: 0, perf: 0, beaten: 0, faced: 0, got: [] };
    x.played++; if (r.place === 1) x.wins++;
    x.got.push(placePoints(r.place, pts));
    x.beaten += g.results.filter(o => o.place > r.place).length;
    x.faced += g.results.length - 1;
    map.set(r.playerId, x);
  }
  const best = o.bestOf ?? 0, min = o.minGames ?? 0;
  const rows: SeriesRow[] = [...map.values()].map(({ beaten, faced, got, ...x }) => {
    // Nur die besten X Partien: Platzpunkte und Schnitt aus diesen
    const counted = best > 0 ? [...got].sort((a, b) => b - a).slice(0, best) : got;
    const points = counted.reduce((s, v) => s + v, 0);
    return {
      ...x, points, avg: Math.round(points / counted.length * 10) / 10, rate: faced ? Math.round(beaten / faced * 100) : 0,
      perf: performance(list, x.playerId).score, ...(min > 0 && x.played < min ? { short: true } : {})
    };
  });
  const val = (r: SeriesRow) => r[sort];
  return rows.sort((a, b) => Number(!!a.short) - Number(!!b.short) || val(b) - val(a) || b.points - a.points || b.played - a.played);
}

/**
 * Verlauf einer Serie nach dem Wert der Tabelle: nach jeder Partie (zeitlich) der Stand aller Teilnehmer.
 * Platzpunkte beginnen bei 0 (Start), wer fehlt, bleibt stehen. Leistung, Schnitt und Quote erst ab der ersten eigenen Partie (davor NaN).
 */
export function seriesRace(list: HistGame[], pts: number[], sort: SeriesSort = 'points', o: SeriesOpts = {}): Record<string, number[]> | null {
  const sorted = [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  if (sorted.length < 2) return null;
  const ids = [...new Set(sorted.flatMap(g => g.results.map(r => r.playerId)))];
  const start = sort === 'points';
  const lines: Record<string, number[]> = Object.fromEntries(ids.map(id => [id, start ? [0] : []]));
  const total = new Map(ids.map(id => [id, sorted.filter(g => resultOf(g, id)).length]));
  for (let k = 1; k <= sorted.length; k++) {
    const rows = new Map(seriesTable(sorted.slice(0, k), pts, sort, o).map(r => [r.playerId, r]));
    // Schnitt und Leistung erst ab der zweiten Partie (wer nur eine hat: ab dieser): eine einzelne Partie ergibt nur Ausschläge
    for (const id of ids) { const r = rows.get(id); lines[id].push(r && (start || r.played >= Math.min(2, total.get(id)!)) ? r[sort] : start ? 0 : NaN); }
  }
  return lines;
}

// ---------------------------------------------------------------- Liga: Spieltage, Bewegung, Spieler des Spieltags

/** Kalendertag (Ortszeit) einer Partie, z. B. „2026-11-14“ */
const dayOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Spieltage einer Serie: jeder Kalendertag mit Partien, in zeitlicher Reihenfolge */
/**
 * Spieltage einer Liga. Mit cuts: abgeschlossen zu diesen Zeitpunkten (eine Partie gehört zum ersten Schnitt, der nicht vor ihr liegt),
 * Partien nach dem letzten Schnitt bilden den offenen Spieltag. Ohne cuts: je Kalendertag, alle abgeschlossen.
 */
export function matchdays(list: HistGame[], cuts?: string[]): { day: string; games: HistGame[]; open?: boolean }[] {
  const sorted = [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  if (cuts) {
    const cs = [...cuts].sort(), slot = (g: HistGame) => { const i = cs.findIndex(c => g.finishedAt <= c); return i < 0 ? cs.length : i; };
    const by = new Map<number, HistGame[]>();
    for (const g of sorted) by.set(slot(g), [...(by.get(slot(g)) ?? []), g]);
    return [...by.entries()].map(([k, games]) => ({ day: dayOf(games[0].finishedAt), games, ...(k === cs.length ? { open: true } : {}) }));
  }
  const map = new Map<string, HistGame[]>();
  for (const g of sorted) { const d = dayOf(g.finishedAt); map.set(d, [...(map.get(d) ?? []), g]); }
  return [...map.entries()].map(([day, games]) => ({ day, games }));
}
/** Bewegung in der Tabelle seit dem letzten Spieltag: positiv = aufgestiegen; neu = erst am letzten Spieltag dabei */
export function tableMoves(list: HistGame[], pts: number[], sort: SeriesSort, cuts?: string[], o: SeriesOpts = {}): Record<string, number | 'neu'> {
  const days = matchdays(list, cuts); if (days.length < 2) return {};
  const before = new Set(days[days.length - 1].games.map(g => g.id));
  const prevRows = seriesTable(list.filter(g => !before.has(g.id)), pts, sort, o), prevPl = seriesPlaces(prevRows, sort);
  const rows = seriesTable(list, pts, sort, o), pl = seriesPlaces(rows, sort);
  const out: Record<string, number | 'neu'> = {};
  rows.forEach((r, i) => { if (r.short) return; const k = prevRows.findIndex(x => x.playerId === r.playerId); out[r.playerId] = k < 0 || !prevPl[k] ? 'neu' : prevPl[k] - pl[i]; });
  return out;
}
/** Spieler des (letzten) Spieltags: meiste Platzpunkte an diesem Tag, bei Gleichstand mehr Siege */
export function dayStar(list: HistGame[], pts: number[], cuts?: string[]): { playerId: string; points: number; wins: number; day: string; index: number } | null {
  // Spieler des Spieltags: vom letzten abgeschlossenen Spieltag
  const days = matchdays(list, cuts).filter(d => !d.open); const last = days[days.length - 1]; if (!last) return null;
  const rows = seriesTable(last.games, pts, 'points');
  const top = rows.sort((a, b) => b.points - a.points || b.wins - a.wins)[0];
  return top && top.points > 0 ? { playerId: top.playerId, points: top.points, wins: top.wins, day: last.day, index: days.length } : null;
}

/** Plätze in der Serientabelle (Gleichstand teilt den Platz) */
export function seriesPlaces(rows: SeriesRow[], sort: SeriesSort): number[] {
  // Unter dem Minimum: kein Platz (0)
  return rows.map((r, i) => r.short ? 0 : rows.findIndex(o => !o.short && o[sort] === r[sort]) + 1 || i + 1);
}

/** Spiele einer Serie: Anzahl Partien und wer am häufigsten gewonnen hat */
export function seriesGames(list: HistGame[]) {
  const map = new Map<string, { key: string; name: string; played: number; wins: Record<string, number> }>();
  for (const g of list) {
    const x = map.get(g.key) ?? { key: g.key, name: g.name, played: 0, wins: {} };
    x.played++;
    g.results.filter(r => r.place === 1).forEach(r => { x.wins[r.playerId] = (x.wins[r.playerId] ?? 0) + 1; });
    map.set(g.key, x);
  }
  return [...map.values()].map(x => {
    const top = Math.max(0, ...Object.values(x.wins));
    return { key: x.key, name: x.name, played: x.played, top, leaders: Object.keys(x.wins).filter(id => x.wins[id] === top) };
  }).sort((a, b) => b.played - a.played);
}

// ---------------------------------------------------------------- Direktvergleich zweier Spieler

export interface DuelSide { perf: number; wins: number; ahead: number; avgPlace: number; avgPts: number | null; best: number | null }
export interface Duel {
  shared: number;
  a: DuelSide; b: DuelSide;
  /** Je Spiel: Siege (Platz 1) jedes Spielers */
  perGame: { key: string; name: string; n: number; a: number; b: number }[];
  /** Spielspezifisch, z. B. Kniffel gewürfelt, Wizard-Ansagen getroffen */
  extras: { label: string; a: number; b: number; unit?: string; lowBetter?: boolean }[];
  /** Gemeinsame Partien, neueste zuerst */
  games: HistGame[];
}

/** Vergleich zweier Spieler über ihre gemeinsamen Partien. Punkte nur, wenn alles dasselbe Spiel ist. */
export function duel(list: HistGame[], a: string, b: string, low = false): Duel {
  const games = list.filter(g => resultOf(g, a) && resultOf(g, b));
  const side = (id: string, other: string): DuelSide => {
    const rs = games.map(g => resultOf(g, id)!);
    const sameGame = new Set(games.map(g => g.key)).size === 1;
    return {
      perf: performance(games, id).score,
      wins: rs.filter(r => r.place === 1).length,
      ahead: games.filter(g => resultOf(g, id)!.place < resultOf(g, other)!.place).length,
      avgPlace: rs.length ? Math.round(rs.reduce((x, r) => x + r.place, 0) / rs.length * 10) / 10 : 0,
      avgPts: sameGame && rs.length ? Math.round(rs.reduce((x, r) => x + r.total, 0) / rs.length) : null,
      best: sameGame && rs.length ? (low ? Math.min : Math.max)(...rs.map(r => r.total)) : null
    };
  };
  const map = new Map<string, { key: string; name: string; n: number; a: number; b: number }>();
  for (const g of games) {
    const x = map.get(g.key) ?? { key: g.key, name: g.name, n: 0, a: 0, b: 0 };
    x.n++;
    const pa = resultOf(g, a)!.place, pb = resultOf(g, b)!.place;
    if (pa === 1) x.a++;
    if (pb === 1) x.b++;
    map.set(g.key, x);
  }
  const sumExtra = (id: string, k: string) => games.reduce((x, g) => x + Number(resultOf(g, id)!.extra?.[k] || 0), 0);
  const has = (k: string) => games.some(g => g.results.some(r => r.extra && k in r.extra));
  const extras: Duel['extras'] = [];
  if (has('kniffel')) extras.push({ label: tr('Kniffel gewürfelt', 'Yahtzees rolled'), a: sumExtra(a, 'kniffel'), b: sumExtra(b, 'kniffel') });
  if (has('bonus')) extras.push({ label: tr('Bonus oben', 'Upper bonus'), a: sumExtra(a, 'bonus'), b: sumExtra(b, 'bonus') });
  if (has('praes')) {
    extras.push({ label: tr('Präsident', 'President'), a: sumExtra(a, 'praes'), b: sumExtra(b, 'praes') });
    extras.push({ label: tr('Arschloch', 'Scum'), a: sumExtra(a, 'arsch'), b: sumExtra(b, 'arsch'), lowBetter: true });
  }
  if (has('hits')) {
    const rate = (id: string) => { const h = bidHits(games, id); return h.rate; };
    extras.push({ label: tr('Ansagen getroffen', 'Bids made'), a: rate(a), b: rate(b), unit: '%' });
  }
  return { shared: games.length, a: side(a, b), b: side(b, a), perGame: [...map.values()].sort((x, y) => y.n - x.n), extras, games };
}

/** Auszeichnung einer Serie (Abend, Urlaub …): Titel, Wert und wer */
export interface Award {
  /** Art, bestimmt die kleine Abbildung */
  key: 'siege' | 'serie' | 'allround' | 'pech' | 'aussen' | 'glueck' | 'laterne';
  label: string; n: number;
  /** Einheit hinter der Zahl, z. B. „Siege“ */
  unit: string; who: string[];
}

/** Auszeichnungen einer Serie: meiste Siege, längste Siegesserie, Allrounder, Pechvogel (wenigste Siege, dann meiste Partien). Partien in beliebiger Reihenfolge. */
export function seriesAwards(list: HistGame[], minGames = 0): Award[] {
  const games = [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)).filter(g => g.results.length > 1);
  const ids = [...new Set(games.flatMap(g => g.results.map(r => r.playerId)))];
  const best = (score: (id: string) => number, min: number) => {
    const v = Math.max(0, ...ids.map(score));
    return v >= min ? { v, who: ids.filter(id => score(id) === v) } : null;
  };
  const out: Award[] = [];
  const wins = best(id => games.filter(g => isWin(g, id)).length, 1);
  if (wins) out.push({ key: 'siege', label: tr('Meiste Siege', 'Most wins'), n: wins.v, unit: '', who: wins.who });
  // Siege in Folge: eine Partie ohne die Person unterbricht die Reihe
  const streak = best(id => { let c = 0, m = 0; for (const g of games) { const r = resultOf(g, id); c = r?.place === 1 ? c + 1 : 0; m = Math.max(m, c); } return m; }, 2);
  if (streak) out.push({ key: 'serie', label: tr('Siege in Folge', 'Wins in a row'), n: streak.v, unit: '', who: streak.who });
  const kinds = best(id => new Set(games.filter(g => isWin(g, id)).map(g => g.key)).size, 2);
  // Allrounder: Siege in den meisten verschiedenen Spielen, gezählt gegen alle gespielten Spiele der Serie
  const total = new Set(games.map(g => g.key)).size;
  if (kinds) out.push({ key: 'allround', label: tr('Allrounder', 'All-rounder'), n: kinds.v, unit: tr(`von ${total} Spielen`, `of ${total} games`), who: kinds.who });
  // Pechvogel: die wenigsten Siege, bei Gleichstand die meisten Partien; zählt nur, wer die Mindestzahl an Partien hat (sonst zwei)
  const played = (id: string) => games.filter(g => !!resultOf(g, id)).length;
  const won = (id: string) => games.filter(g => isWin(g, id)).length;
  const pool = ids.filter(id => played(id) >= Math.max(2, minGames));
  if (pool.length > 1) {
    const w = Math.min(...pool.map(won)), low = pool.filter(id => won(id) === w);
    const most = Math.max(...low.map(played)), who = low.filter(id => played(id) === most);
    out.push({ key: 'pech', label: tr('Pechvogel', 'Unlucky'), n: w, unit: tr(`Siege in ${most} Partien`, `wins in ${most} games`), who });
  }
  return out;
}

/** Rangliste zu einer Auszeichnung: die ersten fünf mit ihrem Wert (Pechvogel: die wenigsten Siege zuerst) */
export interface AwardRank { who: string; n: number; played?: number }
export function seriesAwardTop(list: HistGame[], minGames = 0, size = 5): Partial<Record<Award['key'], AwardRank[]>> {
  const games = [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)).filter(g => g.results.length > 1);
  const ids = [...new Set(games.flatMap(g => g.results.map(r => r.playerId)))];
  const played = (id: string) => games.filter(g => !!resultOf(g, id)).length;
  const won = (id: string) => games.filter(g => isWin(g, id)).length;
  const streak = (id: string) => { let c = 0, m = 0; for (const g of games) { const r = resultOf(g, id); c = r?.place === 1 ? c + 1 : 0; m = Math.max(m, c); } return m; };
  const kinds = (id: string) => new Set(games.filter(g => isWin(g, id)).map(g => g.key)).size;
  const top = (score: (id: string) => number, pool = ids, low = false) => pool.map(who => ({ who, n: score(who), played: played(who) }))
    .filter(r => low || r.n > 0)
    .sort((a, b) => (low ? a.n - b.n || b.played - a.played : b.n - a.n || a.played - b.played))
    .slice(0, size);
  const out: Partial<Record<Award['key'], AwardRank[]>> = { siege: top(won), serie: top(streak), allround: top(kinds) };
  const pool = ids.filter(id => played(id) >= Math.max(2, minGames));
  if (pool.length > 1) out.pech = top(won, pool, true);
  return out;
}

// ---------------------------------------------------------------- Rekorde je Spiel

export interface GameRecord {
  key: 'best' | 'margin' | 'long' | 'short' | 'avg' | 'rate' | 'target' | 'bidRate';
  label: string; n: number; unit: string;
  who: string[];
  /** Partie, in der der Rekord fiel */
  gameId: string;
}

/**
 * Rekorde eines Spiels aus dem Verlauf: beste Siegpunktzahl (höchste oder niedrigste, je nach Gewinnregel),
 * größter Vorsprung, längste Partie. Ohne Punkte (Tisch-Spiele) längste und kürzeste Partie.
 * Bei Gleichstand gilt der ältere Rekord.
 */
/** fixedRounds: Rundenzahl steht vorher fest (Wizard), die längste Partie sagt dann nichts */
export interface RecordOpts { win: 'high' | 'low'; points: boolean; zeroWins?: boolean; fixedRounds?: boolean }
/** Schnitt und Siegquote zählen erst ab so vielen Runden in einer Partie */
export const RATE_MIN_ROUNDS = 7;

/** Ein Platz in der Rangliste eines Rekords */
export interface RecordEntry { n: number; who: string[]; gameId: string; at: string }
const TOP = 5;

export function gameRecords(list: HistGame[], opts: RecordOpts, tops?: Partial<Record<GameRecord['key'], RecordEntry[]>>): GameRecord[] {
  const games = [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)).filter(g => g.results.length > 0);
  const out: GameRecord[] = [];
  // Rangliste: bessere Werte zuerst, bei Gleichstand die ältere Partie (stabil sortiert)
  const rank = <T extends { n: number }>(xs: T[], better: (a: number, b: number) => boolean) =>
    xs.sort((a, b) => (better(a.n, b.n) ? -1 : better(b.n, a.n) ? 1 : 0));
  const pick = (score: (g: HistGame) => number | null, better: (a: number, b: number) => boolean, from = games) => {
    const xs: { n: number; g: HistGame }[] = [];
    for (const g of from) { const v = score(g); if (v !== null) xs.push({ n: v, g }); }
    return rank(xs, better);
  };
  const winners = (g: HistGame) => g.results.filter(r => r.place === 1).map(r => r.playerId);
  // Je Spieler einer Partie (Rommé): jedes Ergebnis zählt, gleichauf in derselben Partie zählen alle mit diesem Wert
  const pickResult = (score: (r: HistResult, rn: number) => number | null, better: (a: number, b: number) => boolean) => {
    const xs: { n: number; g: HistGame; who: string[] }[] = [];
    for (const g of games) {
      const rn = Number(g.results[0]?.extra?.rn || 0); if (rn < RATE_MIN_ROUNDS) continue;
      for (const r of g.results) {
        const v = score(r, rn); if (v === null) continue;
        const same = xs.find(x => x.g === g && x.n === v);
        if (same) { if (!same.who.includes(r.playerId)) same.who.push(r.playerId); } else xs.push({ n: v, g, who: [r.playerId] });
      }
    }
    return rank(xs, better);
  };
  const keep = <T extends { n: number; g: HistGame; who?: string[] }>(key: GameRecord['key'], xs: T[], ok: (n: number) => boolean = () => true): T | null => {
    if (tops) tops[key] = xs.filter(x => ok(x.n)).slice(0, TOP).map(x => ({ n: x.n, who: x.who ?? winners(x.g), gameId: x.g.id, at: x.g.finishedAt }));
    return xs[0] ?? null;
  };
  if (opts.points && opts.zeroWins) {
    const avg = keep('avg', pickResult((r, rn) => Math.round((r.total / rn) * 10) / 10, (a, b) => a < b));
    if (avg) out.push({ key: 'avg', label: tr('Niedrigster Schnitt', 'Lowest average'), n: avg.n, unit: tr('je Runde', 'per round'), who: avg.who, gameId: avg.g.id });
  }
  if (opts.points && !opts.zeroWins) {
    const ok = (n: number) => opts.win === 'low' || n > 0;
    const top = keep('best', pick(g => { const w = g.results.find(r => r.place === 1); return w ? w.total : null; }, opts.win === 'high' ? (a, b) => a > b : (a, b) => a < b), ok);
    if (top && ok(top.n)) out.push({ key: 'best', label: opts.win === 'high' ? tr('Höchste Punktzahl', 'Highest score') : tr('Niedrigste Punktzahl', 'Lowest score'), n: top.n, unit: '', who: winners(top.g), gameId: top.g.id });
  }
  if (opts.points) {
    const gap = keep('margin', pick(g => { const s = [...g.results].sort((a, b) => a.place - b.place); const w = s[0], r2 = s.find(r => r.place > w.place); return r2 ? Math.abs(w.total - r2.total) : null; }, (a, b) => a > b), n => n > 0);
    if (gap && gap.n > 0) out.push({ key: 'margin', label: tr('Größter Vorsprung', 'Biggest margin'), n: gap.n, unit: tr('Punkte', 'points'), who: winners(gap.g), gameId: gap.g.id });
  }
  const rn = (g: HistGame) => { const v = Number(g.results[0]?.extra?.rn || 0); return v > 0 ? v : null; };
  const long = opts.fixedRounds ? null : keep('long', pick(rn, (a, b) => a > b));
  if (long) out.push({ key: 'long', label: tr('Längste Partie', 'Longest game'), n: long.n, unit: long.n === 1 ? tr('Runde', 'round') : tr('Runden', 'rounds'), who: winners(long.g), gameId: long.g.id });
  if (opts.zeroWins) {
    const rate = keep('rate', pickResult((r, rn) => (r.extra?.wins === undefined ? null : Math.round((Number(r.extra.wins) / rn) * 100)), (a, b) => a > b), n => n > 0);
    if (rate && rate.n > 0) out.push({ key: 'rate', label: tr('Höchste Siegquote', 'Best win rate'), n: rate.n, unit: '%', who: rate.who, gameId: rate.g.id });
  }
  // Ansagen-Spiele (Wizard): beste Trefferquote einer Partie
  const bids = keep('bidRate', pickResult((r, rn) => (r.extra?.hits === undefined ? null : Math.round((Number(r.extra.hits) / (Number(r.extra.rounds) || rn)) * 100)), (a, b) => a > b), n => n > 0);
  if (bids && bids.n > 0) out.push({ key: 'bidRate', label: tr('Beste Ansagen', 'Best bidding'), n: bids.n, unit: '%', who: bids.who, gameId: bids.g.id });
  // Spiele mit Ziel (Uno 500, Binokel 1000 …): wer es in den wenigsten Runden schafft, je Zielwert der letzten Partie
  const tgt = (g: HistGame) => Number(g.results[0]?.extra?.tgt || 0);
  const lastTgt = [...games].reverse().map(tgt).find(v => v > 0);
  if (opts.win === 'high' && lastTgt) {
    const games0 = games.filter(g => tgt(g) === lastTgt && g.results.some(r => r.place === 1 && r.total >= lastTgt));
    const fast = keep('target', pick(rn, (a, b) => a < b, games0));
    if (fast) out.push({ key: 'target', label: tr(`Am schnellsten auf ${fmtN(lastTgt)}`, `Fastest to ${fmtN(lastTgt)}`), n: fast.n, unit: fast.n === 1 ? tr('Runde', 'round') : tr('Runden', 'rounds'), who: winners(fast.g), gameId: fast.g.id });
  }
  if (!opts.points) {
    const short = keep('short', pick(rn, (a, b) => a < b));
    if (short && short.g !== long?.g) out.push({ key: 'short', label: tr('Schnellster Sieg', 'Fastest win'), n: short.n, unit: short.n === 1 ? tr('Runde', 'round') : tr('Runden', 'rounds'), who: winners(short.g), gameId: short.g.id });
  }
  return out;
}

/** Die ersten fünf je Rekord eines Spiels */
export function gameRecordTop(list: HistGame[], opts: RecordOpts): Partial<Record<GameRecord['key'], RecordEntry[]>> {
  const tops: Partial<Record<GameRecord['key'], RecordEntry[]>> = {};
  gameRecords(list, opts, tops);
  return tops;
}

/** Rekorde, die eine neue Partie aufstellt (nur wenn es vorher schon Partien dieses Spiels gab) */
export function newRecords(before: HistGame[], cur: HistGame, opts: RecordOpts): GameRecord[] {
  if (!before.length) return [];
  return gameRecords([...before, cur], opts).filter(r => r.gameId === cur.id);
}

// ---------------------------------------------------------------- Titel im Profil

export interface PlayerTitle { title: string; reason: string; weight: number }


/**
 * Titel aus der Statistik, dezent und abwechslungsreich: je Spiel, in dem jemand die meisten Siege hat
 * (mindestens zwei, bei mindestens drei Partien), ein Titel aus einer kleinen Auswahl; dazu Pechvogel-Titel
 * und besondere Titel aus Spielwerten (Kniffel, Präsident, Ansagen, Schwimmen). Sortiert nach Gewicht.
 */
export function playerTitles(list: HistGame[], pid: string, _names?: Record<string, string>): PlayerTitle[] {
  const out: PlayerTitle[] = [];
  const keys = [...new Set(list.map(g => g.key))];
  for (const key of keys) {
    const games = list.filter(g => g.key === key && g.results.length > 1);
    if (games.length < 3 || !games.some(g => resultOf(g, pid))) continue;
    const ids = [...new Set(games.flatMap(g => g.results.map(r => r.playerId)))];
    const top = (f: (id: string) => number, min: number) => { const v = f(pid); return v >= min && ids.every(o => o === pid || f(o) < v) ? v : 0; };
    // Besondere Titel aus Spielwerten
    const sum = (id: string, k: string) => games.reduce((a, g) => a + Number(resultOf(g, id)?.extra?.[k] || 0), 0);
    const special: [string, string, (n: number) => string, number][] = [
      ['kniffel', tr('Kniffel-Jäger', 'Yahtzee Hunter'), n => tr(`${n} Kniffel gewürfelt`, `${n} Yahtzees rolled`), 2], ['praes', tr('Dauerpräsident', 'President for Life'), n => tr(`${n}× Präsident`, `${n}× President`), 4],
      ['swum', tr('Dauerschwimmer', 'Lifelong Swimmer'), n => tr(`${n}× geschwommen`, `${n}× swimming`), 3], ['schock', tr('Schock-Magnet', 'Schock Magnet'), n => tr(`${n}× Schock aus kassiert`, `${n}× hit by Schock out`), 2]
    ];
    for (const [k, t, r, min] of special) { const v = top(id => sum(id, k), min); if (v) out.push({ title: t, reason: r(v), weight: 5 + v }); }
  }
  return out.sort((a, b) => b.weight - a.weight);
}

/**
 * Passende laufende Serie für eine neue Partie: die, in der die meisten dieser Spieler schon gespielt haben;
 * bei Gleichstand die zuletzt genutzte (oder zuletzt angelegte). Ohne laufende Serie: keine.
 */
export function suggestEvent(active: { id: string; createdAt: string }[], list: HistGame[], playerIds: string[]): string | null {
  if (!active.length) return null;
  const score = (id: string) => {
    const games = list.filter(g => inEvent(g, id));
    const known = new Set(games.flatMap(g => g.results.map(r => r.playerId)));
    const last = games.reduce((m, g) => (g.finishedAt > m ? g.finishedAt : m), '');
    return { hit: playerIds.filter(p => known.has(p)).length, last };
  };
  return [...active].map(e => ({ e, ...score(e.id) }))
    .sort((a, b) => b.hit - a.hit || (b.last || b.e.createdAt).localeCompare(a.last || a.e.createdAt))[0].e.id;
}
