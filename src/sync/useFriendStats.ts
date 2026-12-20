import { useEffect, useState } from 'react';
import { fromServerRow, type FriendStatsRow } from './stats';
import { recall, remember } from './offline';
import { communityEnabled } from './config';
import { isDemo } from './useCommunity';

const DEMO: FriendStatsRow[] = (['all', '30d', 'year'] as FriendStatsRow['period'][]).map((period, i) => ({
  period, performance: [1.3, 1.6, 1.2][i], avg_place: [1.9, 1.6, 2.0][i],
  game_shares: [{ game: 'kniffel', name: 'Kniffel', share: 0.38 }, { game: 'wizard', name: 'Wizard', share: 0.27 },
    { game: 'romme', name: 'Rommé', share: 0.2 }, { game: 'andere', name: '', share: 0.15 }],
  form: [1.0, 1.4, 1.2, 0.8, 1.5], game_perf: { kniffel: 1.4, wizard: 1.1, romme: 0.8 },
  wins: [14, 3, 9][i], played: [52, 8, 30][i],
  ...(i === 0 ? { awards: [{ name: 'Kniffel-Profi', cls: 'gold', game: 'kniffel', gname: 'Kniffel', rank: 4, rule: '250 Punkte in einer Partie', at: '2026-12-10T20:00:00Z', value: '262' },
    { name: 'Hellseher', cls: 'silber', game: 'wizard', gname: 'Wizard', rank: 2, rule: 'Alle Ansagen einer Partie getroffen', at: '2026-12-12T20:00:00Z', value: '10 von 10' }],
    klass: { level: 4, name: 'Kenner', points: 74, from: 60, next: 100 } } : {})
}));

/** Kennzahlen eines Freundes vom Server, zuletzt geladener Stand sofort (auch offline).
 *  rows: null = noch nichts bekannt; offline: Laden gescheitert. */
export function useFriendStats(userId: string | null) {
  const [rows, setRows] = useState<FriendStatsRow[] | null>(() => (userId ? recall<FriendStatsRow[]>('stats:' + userId) ?? null : null));
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!userId) { setRows(null); return; }
    if (isDemo()) { setRows(DEMO); return; }
    if (!communityEnabled()) return;
    setRows(recall<FriendStatsRow[]>('stats:' + userId) ?? null); setOffline(false);
    let alive = true;
    (async () => {
      const { getClient } = await import('./client');
      const { data, error } = await (await getClient()).from('profile_stats')
        .select('period, performance, avg_place, game_shares, form, game_perf, awards, klass').eq('user_id', userId);
      if (error) throw error;
      const rows = ((data ?? []) as FriendStatsRow[]).map(fromServerRow);
      remember('stats:' + userId, rows);
      if (alive) setRows(rows);
    })().catch(() => { if (alive) setOffline(true); });
    return () => { alive = false; };
  }, [userId]);
  return { rows, offline };
}
