import { filterGames, performance, playerTitles, resultOf, type HistGame } from '../game/stats';
import { earnedAwards, playerClass, type EarnedAward, type PlayerClass } from '../game/awards';

/** Kennzahlen fürs Freundesprofil (Tabelle profile_stats). Nur Werte, die ohne Anzahl auskommen:
 *  Leistung, Ø Platz, Anteile der Spiele, Form. Keine einzelnen Partien, keine Mitspieler. */
export interface FriendStatsRow {
  period: 'all' | '30d' | 'year';
  performance: number | null;
  avg_place: number | null;
  game_shares: { game: string; name: string; share: number }[];
  form: number[];
  /** Leistung je Spiel (Schlüssel der Vorlage), für die Rangliste unter Freunden auf der Spielseite */
  game_perf: Record<string, number>;
  /** Nur bei „all“ gefüllt: erreichte Auszeichnungen und Klasse, wie oben im eigenen Profil.
   *  Alle Zeilen tragen beide Felder: beim Hochladen mehrerer Zeilen setzt der Server fehlende Felder auf leer,
   *  und `awards` darf nicht leer sein (sonst lehnt er alle Zeilen ab). */
  awards?: EarnedAward[];
  klass?: PlayerClass | null;
  /** Siege und Partien im Zeitraum (auf dem Server in der Spalte klass, die es schon gibt) */
  wins?: number;
  played?: number;
}

type Counts = { wins?: number; played?: number };
/** Für den Server: Siege und Partien stecken in klass, damit keine neue Spalte nötig ist */
export const toServerRow = ({ wins, played, klass, ...r }: FriendStatsRow) =>
  ({ ...r, klass: wins === undefined && !klass ? klass ?? null : { ...(klass ?? {}), wins, played } });
/** Vom Server: klass wieder trennen. Ohne Stufe (level) ist es keine Klasse, nur die Zahlen */
export function fromServerRow(r: FriendStatsRow): FriendStatsRow {
  const k = (r.klass ?? null) as (PlayerClass & Counts) | (Counts & { level?: undefined }) | null;
  if (!k) return r;
  const { wins, played, ...rest } = k;
  return { ...r, wins, played, klass: rest.level !== undefined ? rest as PlayerClass : null };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export function friendStats(list: HistGame[], pid: string, now = Date.now()): FriendStatsRow[] {
  const rows = periodStats(list, pid, now);
  const mine = filterGames(list, pid, 'all', null);
  rows[0] = { ...rows[0], awards: earnedAwards(mine, pid, playerTitles(list, pid)).slice(0, 60), klass: mine.length ? playerClass(mine, pid) : null };
  return rows;
}

function periodStats(list: HistGame[], pid: string, now: number): FriendStatsRow[] {
  const periods: [FriendStatsRow['period'], 'all' | '30' | 'year'][] = [['all', 'all'], ['30d', '30'], ['year', 'year']];
  return periods.map(([period, f]) => {
    const games = filterGames(list, pid, f, null, now).filter(g => g.results.length >= 2 && resultOf(g, pid));
    if (!games.length) return { period, performance: null, avg_place: null, game_shares: [], form: [], game_perf: {}, awards: [], klass: null, wins: 0, played: 0 };
    const places = games.map(g => resultOf(g, pid)!.place);
    // Anteile: die drei häufigsten Spiele, der Rest als „Andere“
    const count = new Map<string, { name: string; n: number }>();
    for (const g of games) { const c = count.get(g.key) ?? { name: g.name, n: 0 }; c.n++; count.set(g.key, c); }
    const sorted = [...count.entries()].sort((a, b) => b[1].n - a[1].n);
    const shares = sorted.slice(0, 3).map(([game, c]) => ({ game, name: c.name, share: round2(c.n / games.length) }));
    const rest = sorted.slice(3).reduce((s, [, c]) => s + c.n, 0);
    if (rest) shares.push({ game: 'andere', name: '', share: round2(rest / games.length) });
    const byTime = [...games].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
    return {
      period,
      performance: performance(games, pid).score,
      wins: places.filter(p => p === 1).length, played: games.length,
      avg_place: round2(places.reduce((s, p) => s + p, 0) / places.length),
      game_shares: shares,
      form: byTime.slice(-5).map(g => performance([g], pid).score),
      game_perf: Object.fromEntries([...count.keys()].map(k => [k, performance(games.filter(g => g.key === k), pid).score])),
      awards: [], klass: null
    };
  });
}
