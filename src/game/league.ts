/**
 * Liga: eine Saison mit festen Teilnehmern. Zwei Formen:
 * - Freie Spieltage: an jedem Spieltag ergibt sich eine Rangliste (Platzpunkte der Partien, dann Siege);
 *   der Erste bekommt so viele Ligapunkte, wie die Liga Teilnehmer hat, jeder Platz einen weniger. Wer fehlt, bekommt 0.
 *   Optional fallen die schlechtesten Spieltage jedes Spielers weg (Streichergebnisse).
 * - Jeder gegen jeden: fester Spielplan aus Duellen (Hinrunde, optional Rückrunde). Sieg 3 Punkte, Unentschieden 1.
 * Reine Funktionen, keine Oberfläche.
 */
import { matchdays, seriesTable, type HistGame } from './stats';

/** Duell im Spielplan: a gegen b an Spieltag day; result fehlt, solange es nicht gespielt ist */
export interface Fixture { id: string; a: string; b: string; day: number; games?: string[]; result?: 'a' | 'b' | 'draw' | null; /** 2: Rückrunde */ leg?: 1 | 2 }
export interface League {
  players: string[];
  /** Saisonlänge in Spieltagen (freie Spieltage); 0 oder fehlt: offen */
  days?: number | null;
  /** So viele schlechteste Spieltage zählen nicht (freie Spieltage) */
  drop?: number | null;
  /** Spielplan jeder gegen jeden; fehlt: freie Spieltage */
  schedule?: Fixture[] | null;
  /** Spielplan mit Rückrunde */
  twice?: boolean;
  /** Saison (ab 1) */
  season?: number;
  /** Meister der Vorsaison */
  holder?: string | null;
}

export interface LeagueRow {
  playerId: string; points: number;
  /** Freie Spieltage: an wie vielen dabei, wie oft Tagessieger, gestrichene Punkte */
  present: number; dayWins: number; dropped: number;
  /** Jeder gegen jeden: Spiele, Siege, Unentschieden, Niederlagen */
  played: number; wins: number; draws: number; losses: number;
}

/** Spielplan jeder gegen jeden (Kreisverfahren): jeder spielt je Spieltag höchstens einmal; bei ungerader Zahl hat einer frei */
export function roundRobin(ids: string[], twice: boolean, uid: () => string): Fixture[] {
  const list: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = list.length, out: Fixture[] = [];
  let ring = list.slice(1);
  for (let d = 0; d < n - 1; d++) {
    const row = [list[0], ...ring];
    for (let i = 0; i < n / 2; i++) {
      const x = row[i], y = row[n - 1 - i];
      if (x && y) out.push(d % 2 && i === 0 ? { id: uid(), a: y, b: x, day: d + 1 } : { id: uid(), a: x, b: y, day: d + 1 });
    }
    ring = [ring[ring.length - 1], ...ring.slice(0, -1)];
  }
  // Rückrunde: dieselben Paarungen mit getauschtem Heimrecht
  return twice ? [...out, ...out.map(f => ({ id: uid(), a: f.b, b: f.a, day: f.day + n - 1, leg: 2 as const }))] : out;
}
/** Spieltage im Spielplan */
export const scheduleDays = (s: Fixture[]) => Math.max(0, ...s.map(f => f.day));
/** Erster Spieltag mit offenem Duell (alle gespielt: der letzte) */
export const currentDay = (s: Fixture[]) => s.filter(f => !f.result).reduce((m, f) => Math.min(m, f.day), Infinity) === Infinity ? scheduleDays(s) : Math.min(...s.filter(f => !f.result).map(f => f.day));
/** Wer an einem Spieltag spielfrei hat */
export const restDay = (l: League, day: number) => l.players.filter(id => !(l.schedule ?? []).some(f => f.day === day && (f.a === id || f.b === id)));

/** Rangliste eines Spieltags unter den Teilnehmern: Platzpunkte, dann Siege; Gleichstand teilt den Platz */
export function dayRanks(games: HistGame[], players: string[], pts: number[]): Record<string, number> {
  const inLeague = games.map(g => ({ ...g, results: g.results.filter(r => players.includes(r.playerId)) })).filter(g => g.results.length);
  const rows = seriesTable(inLeague, pts, 'points').sort((x, y) => y.points - x.points || y.wins - x.wins);
  const out: Record<string, number> = {};
  rows.forEach(r => { out[r.playerId] = 1 + rows.filter(o => o.points > r.points || (o.points === r.points && o.wins > r.wins)).length; });
  return out;
}

const empty = (playerId: string): LeagueRow => ({ playerId, points: 0, present: 0, dayWins: 0, dropped: 0, played: 0, wins: 0, draws: 0, losses: 0 });

/** Tabelle der Liga: alle Teilnehmer, auch ohne Partie. Punkte zuerst, dann Tagessiege bzw. Siege, dann Reihenfolge der Anmeldung */
export function leagueTable(l: League, games: HistGame[], pts: number[], cuts?: string[]): LeagueRow[] {
  const rows = new Map(l.players.map(id => [id, empty(id)]));
  if (l.schedule) {
    for (const f of l.schedule) {
      if (!f.result) continue;
      const a = rows.get(f.a), b = rows.get(f.b); if (!a || !b) continue;
      a.played++; b.played++;
      if (f.result === 'draw') { a.draws++; b.draws++; a.points++; b.points++; }
      else { const [w, v] = f.result === 'a' ? [a, b] : [b, a]; w.wins++; w.points += 3; v.losses++; }
    }
  } else {
    const days = matchdays(games, cuts), per = new Map<string, number[]>(l.players.map(id => [id, []]));
    for (const d of days) {
      const ranks = dayRanks(d.games, l.players, pts);
      for (const id of l.players) {
        const rk = ranks[id], r = rows.get(id)!;
        per.get(id)!.push(rk ? l.players.length - rk + 1 : 0);
        if (rk) { r.present++; if (rk === 1) r.dayWins++; }
      }
    }
    const drop = l.drop ?? 0;
    for (const [id, list] of per) {
      const r = rows.get(id)!, sorted = [...list].sort((x, y) => x - y), cut = list.length > drop ? drop : 0;
      r.dropped = sorted.slice(0, cut).reduce((s, v) => s + v, 0);
      r.points = sorted.slice(cut).reduce((s, v) => s + v, 0);
    }
  }
  const order = (r: LeagueRow) => l.players.indexOf(r.playerId);
  return [...rows.values()].sort((x, y) => y.points - x.points || (y.dayWins + y.wins) - (x.dayWins + x.wins) || order(x) - order(y));
}
/** Plätze in der Ligatabelle: gleiche Punkte und gleich viele (Tages-)Siege teilen den Platz */
export const leaguePlaces = (rows: LeagueRow[]) => rows.map(r => 1 + rows.filter(o => o.points > r.points || (o.points === r.points && o.dayWins + o.wins > r.dayWins + r.wins)).length);

/** Bewegung seit dem letzten Spieltag: positiv = aufgestiegen */
export function leagueMoves(l: League, games: HistGame[], pts: number[], cuts?: string[]): Record<string, number> {
  let before: LeagueRow[];
  if (l.schedule) {
    const last = Math.max(0, ...l.schedule.filter(f => f.result).map(f => f.day)); if (last < 2) return {};
    before = leagueTable({ ...l, schedule: l.schedule.map(f => (f.day >= last ? { ...f, result: null } : f)) }, games, pts, cuts);
  } else {
    const days = matchdays(games, cuts); if (days.length < 2) return {};
    const skip = new Set(days[days.length - 1].games.map(g => g.id));
    before = leagueTable(l, games.filter(g => !skip.has(g.id)), pts, cuts);
  }
  const now = leagueTable(l, games, pts, cuts), pb = leaguePlaces(before), pn = leaguePlaces(now), out: Record<string, number> = {};
  now.forEach((r, i) => { out[r.playerId] = pb[before.findIndex(x => x.playerId === r.playerId)] - pn[i]; });
  return out;
}

/** Ergebnis eines Duells aus einer gespielten Partie: Platz 1 gewinnt, beide Platz 1 ist unentschieden */
export function recordFixture(l: League, fixtureId: string, gameId: string, places: { playerId: string; place: number }[]): League {
  if (!l.schedule) return l;
  return { ...l, schedule: l.schedule.map(f => {
    if (f.id !== fixtureId || f.result) return f;
    const pa = places.find(p => p.playerId === f.a)?.place, pb = places.find(p => p.playerId === f.b)?.place;
    if (pa === undefined || pb === undefined) return f;
    return { ...f, games: [...(f.games ?? []), gameId], result: pa === pb ? 'draw' : pa < pb ? 'a' : 'b' };
  }) };
}
/** Ergebnis von Hand eintragen oder (null) zurücknehmen */
export function setFixture(l: League, fixtureId: string, result: Fixture['result']): League {
  if (!l.schedule) return l;
  return { ...l, schedule: l.schedule.map(f => (f.id === fixtureId ? { ...f, result: result ?? null, ...(result ? {} : { games: [] }) } : f)) };
}
/** Rückrunde an- oder abschalten; abschalten nur, solange in der Rückrunde nichts gespielt ist */
export function setTwice(l: League, twice: boolean, uid: () => string): League {
  if (!l.schedule || !!l.twice === twice) return l;
  const last = scheduleDays(l.schedule);
  if (twice) return { ...l, twice, schedule: [...l.schedule, ...l.schedule.map(f => ({ id: uid(), a: f.b, b: f.a, day: f.day + last, leg: 2 as const }))] };
  const s = legs(l);
  if (s.some(f => f.leg === 2 && f.result)) return l;
  return { ...l, twice, schedule: compact(s.filter(f => f.leg !== 2)) };
}

/** Rückrunde markiert; ältere Spielpläne ohne Markierung: die zweite Hälfte der Spieltage */
function legs(l: League): Fixture[] {
  const s = l.schedule ?? [];
  if (!l.twice || s.some(f => f.leg)) return s;
  const half = scheduleDays(s) / 2;
  return s.map(f => (f.day > half ? { ...f, leg: 2 as const } : f));
}
/** Spieltage ohne Lücken durchnummerieren */
function compact(s: Fixture[]): Fixture[] {
  const days = [...new Set(s.map(f => f.day))].sort((x, y) => x - y);
  return s.map(f => ({ ...f, day: days.indexOf(f.day) + 1 }));
}
/** Wohin sich ein offenes Duell verlegen lässt: jeder Spieltag, der noch nicht fertig gespielt ist, oder ein neuer am Ende */
export function moveTargets(l: League, fixtureId: string): number[] {
  const s = l.schedule ?? [], f = s.find(x => x.id === fixtureId); if (!f || f.result) return [];
  const last = scheduleDays(s), alone = !s.some(x => x.id !== f.id && x.day === f.day);
  const open = [...new Set(s.filter(x => !x.result && x.day !== f.day).map(x => x.day))].sort((x, y) => x - y);
  return alone && f.day === last ? open : [...open, last + 1];
}
/** Offenes Duell auf einen anderen Spieltag verlegen; leere Spieltage fallen weg */
export function moveFixture(l: League, fixtureId: string, day: number): League {
  if (!l.schedule || !moveTargets(l, fixtureId).includes(day)) return l;
  return { ...l, schedule: compact(legs(l).map(f => (f.id === fixtureId ? { ...f, day } : f))) };
}
/** Saison vorbei: alle Duelle gespielt, oder die eingestellte Zahl Spieltage abgeschlossen */
export function seasonDone(l: League, closedDays: number): boolean {
  if (l.schedule) return l.schedule.length > 0 && l.schedule.every(f => f.result);
  return !!l.days && closedDays >= l.days;
}
/** Nächste Saison: gleiche Teilnehmer und Regeln, neuer Spielplan, der Meister verteidigt den Titel */
export function nextSeason(l: League, champion: string | null, uid: () => string): League {
  return { ...l, season: (l.season ?? 1) + 1, holder: champion, ...(l.schedule ? { schedule: roundRobin(l.players, !!l.twice, uid) } : {}) };
}
