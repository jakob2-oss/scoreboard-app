import { useEffect, useMemo, useState } from 'react';
import { tr } from '../i18n';
import { useApp } from '../store';
import { Avatar } from '../ui/Avatar';
import { fmtPerf } from '../ui/lookup';
import { communityEnabled } from './config';
import { friendStats } from './stats';
import { isDemo, useCommunity } from './useCommunity';
import { recall, remember } from './offline';

const DEMO_PERF: Record<string, number> = { 'demo-lena': 1.35, 'demo-tom': 0.8, 'demo-mia': 1.1 };

async function loadPerf(ids: string[], key: string): Promise<Record<string, number>> {
  if (isDemo()) return Object.fromEntries(ids.filter(id => DEMO_PERF[id] !== undefined).map(id => [id, DEMO_PERF[id]]));
  const { getClient } = await import('./client');
  const { data, error } = await (await getClient()).from('profile_stats').select('user_id, game_perf').eq('period', 'all').in('user_id', ids);
  if (error) throw error;
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { user_id: string; game_perf: Record<string, number> | null }[]) {
    const v = r.game_perf?.[key];
    if (typeof v === 'number') out[r.user_id] = v;
  }
  return out;
}

/** Spielseite: Rangliste nach Leistung in diesem Spiel, ich und meine Freunde (aus allen ihren Partien) */
export function FriendRanking({ gameKey }: { gameKey: string }) {
  if (!communityEnabled() && !isDemo()) return null;
  return <Ranking gameKey={gameKey} />;
}

function Ranking({ gameKey }: { gameKey: string }) {
  const c = useCommunity();
  const { players, history } = useApp();
  const ids = c.friends.map(f => f.id).join();
  // Zuletzt geladene Werte sofort und offline
  const [perf, setPerf] = useState<Record<string, number>>(() => recall('perf:' + gameKey) ?? {});
  useEffect(() => {
    if (!ids) return;
    let live = true;
    loadPerf(ids.split(','), gameKey).then(p => { if (!isDemo()) remember('perf:' + gameKey, p); if (live) setPerf(p); }).catch(() => { /* offline: letzter Stand */ });
    return () => { live = false; };
  }, [ids, gameKey]);
  const me = players.find(p => p.self);
  const mine = useMemo(() => (me ? friendStats(history, me.id)[0].game_perf[gameKey] : undefined), [history, me?.id, gameKey]);
  const rows = [
    ...(me && mine !== undefined ? [{ id: me.id, name: me.name, p: me as { name: string; color: string; photo?: string | null }, v: mine }] : []),
    ...c.friends.filter(f => perf[f.id] !== undefined).map(f => {
      const local = players.find(p => p.linkedUserId === f.id && !p.self);
      return { id: f.id, name: f.name, p: local ?? { name: f.name, color: f.color ?? 'var(--fill-2)' }, v: perf[f.id] };
    })
  ].sort((a, b) => b.v - a.v);
  if (rows.length < 2 || !rows.some(r => r.id !== me?.id)) return null;
  return (
    <div className="group" id="friend-ranking">
      <div className="eyebrow">{tr('Unter Freunden', 'Among friends')}</div>
      <div className="podium ser-table">
        {rows.map((r, i) => (
          <div key={r.id} className={'prow' + (i === 0 ? ' win' : '') + (r.id === me?.id ? ' me' : '')}>
            <span className="place">{i + 1}</span><Avatar p={r.p} />
            <span className="nm">{r.name}</span>
            <span className="pts">{fmtPerf(r.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
