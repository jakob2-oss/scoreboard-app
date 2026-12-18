import { useEffect, useState } from 'react';
import { LOCALE, tr } from '../i18n';
import { useApp } from '../store';
import { resultOf, type HistGame } from '../game/stats';
import { fmtPerf } from '../ui/lookup';
import { IconBack } from '../ui/icons';
import type { Friend } from './useCommunity';
import { friendFace, isDemo } from './useCommunity';
import { Avatar } from '../ui/Avatar';
import type { FriendStatsRow } from './stats';
import { recall, remember } from './offline';

type Period = FriendStatsRow['period'];
const PIE = ['var(--pie-1)', 'var(--pie-2)', 'var(--pie-3)', 'var(--pie-rest)'];

const DEMO: FriendStatsRow[] = (['all', '30d', 'year'] as Period[]).map((period, i) => ({
  period, performance: [1.3, 1.6, 1.2][i], avg_place: [1.9, 1.6, 2.0][i],
  game_shares: [{ game: 'kniffel', name: 'Kniffel', share: 0.38 }, { game: 'wizard', name: 'Wizard', share: 0.27 },
    { game: 'romme', name: 'Rommé', share: 0.2 }, { game: 'andere', name: '', share: 0.15 }],
  form: [1.0, 1.4, 1.2, 0.8, 1.5], game_perf: {}
}));

async function loadStats(id: string): Promise<FriendStatsRow[]> {
  if (isDemo()) return DEMO;
  const { getClient } = await import('./client');
  const { data, error } = await (await getClient()).from('profile_stats').select('period, performance, avg_place, game_shares, form').eq('user_id', id);
  if (error) throw error;
  remember('stats:' + id, data);
  return (data ?? []) as FriendStatsRow[];
}

/** Freundesprofil: Kennzahlen aus allen Partien des Freundes (ohne Anzahl), darunter nur gemeinsame Partien */
export function FriendProfile({ f, close }: { f: Friend; close: () => void }) {
  const { players, history } = useApp();
  // Zuletzt geladene Statistik sofort, auch offline; ohne sie und ohne Netz kein falsches „Keine Statistik“
  const [rows, setRows] = useState<FriendStatsRow[] | null>(() => recall<FriendStatsRow[]>('stats:' + f.id) ?? null);
  const [offline, setOffline] = useState(false);
  const [period, setPeriod] = useState<Period>('all');
  useEffect(() => { loadStats(f.id).then(setRows).catch(() => setOffline(true)); }, [f.id]);
  const st = rows?.find(r => r.period === period);
  const me = players.find(p => p.self);
  const local = players.find(p => p.linkedUserId === f.id && !p.self);
  const shared: HistGame[] = me && local ? history.filter(g => resultOf(g, me.id) && resultOf(g, local.id)) : [];
  const mine = shared.filter(g => resultOf(g, me!.id)!.place < resultOf(g, local!.id)!.place).length;
  const theirs = shared.filter(g => resultOf(g, local!.id)!.place < resultOf(g, me!.id)!.place).length;
  const face = friendFace(f), color = face.color;
  const chip = (p: Period, label: string) => <button className="fchip" aria-pressed={period === p} onClick={() => setPeriod(p)}>{label}</button>;
  return (
    <section className="screen friend-profile" id="s-friend" role="dialog" aria-label={f.name}>
      <div className="top gutter">
        <button className="icon-btn" onClick={close} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{tr('Profil', 'Profile')}</h2></div>
      </div>
      <div className="scroll">
        <div className="gutter pf-body">
          <div className="pf-hero">
            <Avatar p={face} big />
            <div className="pf-id"><h1>{f.name}</h1></div>
          </div>
          {st && st.performance !== null ? <>
            <div className="fchips">{chip('all', tr('Immer', 'All time'))}{chip('30d', tr('30 Tage', '30 days'))}{chip('year', tr('Dieses Jahr', 'This year'))}</div>
            <div className="tiles two">
              <div className="tile accent" style={{ ['--c' as string]: color }}><small>{tr('Leistung', 'Performance')}</small><b>{fmtPerf(st.performance)}</b><span>{tr('vom Schnitt', 'of average')}</span></div>
              <div className="tile"><small>{tr('Ø Platz', 'Avg. place')}</small><b>{st.avg_place?.toLocaleString(LOCALE, { maximumFractionDigits: 1 }) ?? '–'}</b><span>&nbsp;</span></div>
            </div>
            <div className="pf-charts">
              <SharePie shares={st.game_shares} />
              <FormOnly vals={st.form} color={color} />
            </div>
          </> : rows ? <div className="card empty"><p>{tr('Keine Statistik', 'No stats')}</p></div>
              : offline && <div className="card empty"><p>{tr('Gerade keine Verbindung', 'No connection right now')}</p></div>}
          <div className="group">
            <div className="eyebrow">{tr('Gemeinsam', 'Together')}</div>
            {shared.length ? <>
              <div className="card friend-duel" aria-label={tr(`Du ${mine}, ${f.name} ${theirs}`, `You ${mine}, ${f.name} ${theirs}`)}>
                <Avatar p={me!} big /><b className="score">{mine} {tr('zu', 'to')} {theirs}</b><Avatar p={face} big /></div>
              <div className="list">{shared.slice(0, 5).map(g => (
                <div key={g.id} className="row"><span className="t"><b>{g.name}</b><small>{new Date(g.finishedAt).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}</small></span>
                  {(() => { const a = resultOf(g, me!.id)!.place, b = resultOf(g, local!.id)!.place;
                    return a === b ? null : <Avatar p={a < b ? me! : face} />; })()}</div>
              ))}</div>
            </> : <div className="card empty"><p>{tr('Noch keine gemeinsame Partie', 'No games together yet')}</p></div>}
          </div>
        </div>
      </div>
    </section>
  );
}

function SharePie({ shares }: { shares: FriendStatsRow['game_shares'] }) {
  const R = 42, C = 2 * Math.PI * R; let at = 0;
  return (
    <div className="pf-chart fp-pie">
      <div className="eyebrow">{tr('Gespielt', 'Played')}</div>
      <svg viewBox="0 0 100 100" role="img" aria-label={shares.map(s => s.name || tr('Andere', 'Other')).join(', ')}>
        {shares.map((s, i) => { const len = s.share * C; const el = <circle key={s.game} cx="50" cy="50" r={R} className="slice"
          style={{ stroke: s.game === 'andere' ? 'var(--pie-rest)' : PIE[i] }} strokeDasharray={`${Math.max(0.1, len - 1.5)} ${C}`}
          strokeDashoffset={-at} transform="rotate(-90 50 50)" />; at += len; return el; })}
      </svg>
      <div className="pie-legend">{shares.map((s, i) => <span key={s.game}><i style={{ background: s.game === 'andere' ? 'var(--pie-rest)' : PIE[i] }} /><em>{s.name || tr('Andere', 'Other')}</em></span>)}</div>
    </div>
  );
}

function FormOnly({ vals, color }: { vals: number[]; color: string }) {
  if (vals.length < 2) return null;
  const W = 160, H = 170, padX = 8, padL = 22, padT = 10, padB = 10, hi = Math.max(2, ...vals);
  const x = (k: number) => padL + (k / (vals.length - 1)) * (W - padL - padX);
  const y = (v: number) => padT + (1 - v / hi) * (H - padT - padB);
  return (
    <div className="pf-chart fp-form">
      <div className="eyebrow">{tr('Form', 'Form')}</div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={vals.map(fmtPerf).join(', ')}>
        {[0, 1, 2].map(v => <g key={v}><line className={v === 1 ? 'avg' : 'guide'} x1={padL} x2={W - padX} y1={y(v)} y2={y(v)} /><text className="avg-t" x={0} y={y(v) + 3}>{v}×</text></g>)}
        <path className="ln" d={vals.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('')} style={{ stroke: color }} />
        {vals.map((v, k) => <circle key={k} cx={x(k)} cy={y(v)} r="3.5" className="pt" style={{ fill: color }} />)}
      </svg>
    </div>
  );
}
