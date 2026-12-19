import { LOCALE, plural, tr } from '../i18n';
import { act, isFriendP, useApp } from '../store';
import { useState } from 'react';
import { TallyBalance } from './Tally';
import { tournamentLines } from '../game/bracket';
import { mainRival, rivalry } from '../game/rivals';
import { bidHits, byGame, duel, performance, filterGames, headToHead, eventIds, playerTitles, resultOf, summary, type HistGame, type TimeFilter } from '../game/stats';
import { gameDef } from '../game/games';
import type { Player } from '../model/types';
import { fmt, onColor } from '../lib/color';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown, IconBack } from './icons';
import { dateShort, fmtPerf, iconFor, playerOf } from './lookup';
import { GameDetail } from './History';
import { Fold, GamesByMonth } from './GameList';
import { Awards, ClassBadge, RemoteAwards } from './Medals';
import { useFriendStats } from '../sync/useFriendStats';
import type { FriendStatsRow } from '../sync/stats';

const css = (v: Record<string, string>) => v as React.CSSProperties;
const same = (a: TimeFilter, b: TimeFilter) => JSON.stringify(a) === JSON.stringify(b);

/** Spielerprofil: Kopf mit Titeln, Filter, Kennzahlen, Spiele und Form, beste Spiele, Rivale, letzte Partien */
export function Profile() {
  const { profile, players, history, events, templates } = useApp();
  const [allTop, setAllTop] = useState(false);
  const [pick, setPick] = useState(false);
  const [cmp, setCmp] = useState(false);
  // Geöffnete Partie, gemerkt mit dem Spieler: Wechsel zu einem anderen Profil schließt sie
  const [shown, setShown] = useState<{ pid: string; id: string } | null>(null);
  // Freund mit Konto: Kennzahlen aus allen seinen Partien vom Server, hier nur die gemeinsamen
  const pl = profile ? players.find(p => p.id === profile.id) : undefined;
  const friendId = pl && !pl.self ? pl.linkedUserId ?? null : null;
  const remote = useFriendStats(friendId);
  if (!profile) return null;
  const me = playerOf(players, profile.id), a = act();
  const mine = filterGames(history, profile.id, 'all', null);
  const list = filterGames(history, profile.id, profile.time, profile.key);
  const s = summary(list, profile.id);
  const keys = [...new Map(mine.map(g => [g.key, g.name])).entries()];
  const others = players.filter(p => p.id !== profile.id && mine.some(g => resultOf(g, p.id)));
  const chip = (label: string, pressed: boolean, on: () => void, icon?: string) => (
    <button className="fchip" aria-pressed={pressed} onClick={on}>{icon && <span className="gi xs" style={css({ '--tc': iconFor(icon, label).tint })} dangerouslySetInnerHTML={{ __html: iconFor(icon, label).icon }} />}{label}</button>
  );
  // Rivale: viele gemeinsame Partien, möglichst ausgeglichen; lässt sich durch einen anderen ersetzen
  const rival = mainRival(list, profile.id);
  const vsIds = profile.vs.length ? profile.vs : rival ? [rival.b] : [];
  const oneId = vsIds.length === 1 ? vsIds[0] : null, one = oneId ? playerOf(players, oneId) : null;
  const oneDuel = oneId ? rivalry(list, profile.id, oneId) : null;
  const vs = vsIds.length > 1 ? headToHead(list, [profile.id, ...vsIds]) : null;
  const maxAhead = vs ? Math.max(1, ...Object.values(vs.ahead)) : 1;
  const hits = profile.key === 'wizard' ? bidHits(list, profile.id) : null;
  const best = list.length ? list.map(g => resultOf(g, profile.id)!.total) : [];
  const titles = playerTitles(history, profile.id, Object.fromEntries(history.map(h => [h.key, h.name])));
  const top = profile.key === null ? byGame(list, profile.id).map(x => ({ ...x, pf: performance(list.filter(g => g.key === x.key), profile.id).score })).sort((x, y) => y.pf - x.pf) : [];
  const self = players.find(p => p.self) ?? null;
  const together = friendId && self ? mine.filter(g => resultOf(g, self.id)) : [];
  const rAll = remote.rows?.find(r => r.period === 'all');
  const fromServer = !!friendId && !!rAll && rAll.performance !== null;
  const choose = (id: string) => {
    const next = vsIds.includes(id) ? vsIds.filter(x => x !== id) : profile.vs.length ? [...profile.vs, id] : [id];
    a.setProfile({ vs: next }); setCmp(true);
  };
  return (
    <section className="screen" id="s-profile">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => a.goBack(() => a.openTab('people'))} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{me.self ? tr('Dein Profil', 'Your profile') : tr('Profil', 'Profile')}</h2></div>
        {players.some(p => p.id === profile.id && !isFriendP(p)) && <button className="text-btn" id="pf-edit" onClick={() => a.openPlayerEdit(profile.id)}>{tr('Bearbeiten', 'Edit')}</button>}
      </div>
      <div className="scroll">
        <div className="gutter pf-body">
          <div className="pf-hero">
            <Avatar p={me} big />
            {fromServer
              ? <><div className="pf-id"><h1 id="pf-name">{me.name}</h1>{rAll!.klass && <ClassBadge klass={rAll!.klass} />}</div>
                <RemoteAwards earned={rAll!.awards ?? []} /></>
              : <><div className="pf-id"><h1 id="pf-name">{me.name}</h1>{mine.length ? <ClassBadge list={mine} pid={profile.id} /> : <small>{tr('Noch keine Partie', 'No games yet')}</small>}</div>
                <Awards list={mine} pid={profile.id} titles={titles} onGame={id => setShown({ pid: profile.id, id })} /></>}
          </div>
          {fromServer && <FriendBody rows={remote.rows!} friend={me as Player} self={self} together={together} names={Object.fromEntries(history.map(h => [h.key, h.name]))}
            onGame={id => setShown({ pid: profile.id, id })} />}
          {!fromServer && mine.length > 0 && <>
            <div className="fchips">
              {chip(tr('Immer', 'All time'), same(profile.time, 'all'), () => a.setProfile({ time: 'all' }))}
              {chip(tr('30 Tage', '30 days'), same(profile.time, '30'), () => a.setProfile({ time: '30' }))}
              {chip(tr('Dieses Jahr', 'This year'), same(profile.time, 'year'), () => a.setProfile({ time: 'year' }))}
              {eventIds(mine).map(id => events.find(e => e.id === id)).filter(e => !!e).map(e => chip(e!.name, same(profile.time, { event: e!.id }), () => a.setProfile({ time: { event: e!.id } })))}
            </div>
            <div className="fchips">
              {chip(tr('Alle Spiele', 'All games'), profile.key === null, () => a.setProfile({ key: null }))}
              {keys.map(([k, n]) => chip(n, profile.key === k, () => a.setProfile({ key: k }), k))}
            </div>
            <div className="tiles">
              <div className="tile accent" id="perf-tile" style={css({ '--c': me.color, '--on': onColor(me.color) })}><small>{tr('Leistung', 'Performance')}</small><b>{fmtPerf(performance(list, profile.id).score)}</b><span>{tr('vom Schnitt', 'of average')}</span></div>
              <div className="tile"><small>{tr('Siege', 'Wins')}</small><b>{s.wins}</b><span>{tr('von', 'of')} {s.played}</span></div>
              <div className="tile"><small>{tr('Ø Platz', 'Avg. place')}</small><b>{list.length ? (list.reduce((x, g) => x + resultOf(g, profile.id)!.place, 0) / list.length).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) : '–'}</b><span>&nbsp;</span></div>
            </div>
            {list.length > 0 && <div className={'pf-charts' + (profile.key !== null ? ' one' : '')}>
              {profile.key === null && <GamesPie list={list} />}
              <FormLine list={list} pid={profile.id} color={me.color} />
            </div>}
            {profile.key !== null && list.length > 0 && (
              <div className="tiles two">
                {hits && hits.rounds > 0
                  ? <div className="tile"><small>{tr('Ansagen getroffen', 'Bids made')}</small><b>{hits.rate}%</b><span>{hits.hits} {tr('von', 'of')} {hits.rounds}</span></div>
                  : <div className="tile"><small>{tr('Durchschnitt', 'Average')}</small><b>{fmt(Math.round(best.reduce((x, y) => x + y, 0) / best.length))}</b><span>{tr('Punkte', 'points')}</span></div>}
                <div className="tile"><small>{tr('Bestwert', 'Best')}</small><b>{fmt(Math.max(...best))}</b><span>{tr('Punkte', 'points')}</span></div>
              </div>
            )}
            {profile.key === null && <TournamentRecord pid={profile.id} />}
            {top.length > 0 && (
              <div className="group"><div className="eyebrow">{tr('Beste Spiele', 'Top games')}</div>
                <div className="list" id="pf-top">
                  {(allTop ? top : top.slice(0, 3)).map(x => {
                    const ic = iconFor(x.key, x.name);
                    return (
                      <button key={x.key} className="row" onClick={() => a.setProfile({ key: x.key })}>
                        <GameIcon icon={ic.icon} tint={ic.tint} />
                        <span className="t"><b>{x.name}</b><small>{tr(`${x.wins} von ${x.played} gewonnen`, `won ${x.wins} of ${x.played}`)}</small></span>
                        <span className="mini-bar"><i style={{ width: Math.min(x.pf / 2, 1) * 100 + '%', background: me.color }} /></span><span className="mini-pct">{fmtPerf(x.pf)}</span>
                      </button>
                    );
                  })}
                  {top.length > 3 && <button className="row more" id="pf-top-more" onClick={() => setAllTop(!allTop)}><span className="t"><b>{allTop ? tr('Weniger', 'Less') : tr(`Alle ${top.length} Spiele`, `All ${top.length} games`)}</b></span></button>}
                </div>
              </div>
            )}
            {friendId && <Together friend={me as Player} self={self} together={together} />}
            {!friendId && others.length > 0 && (
              <div className="group" id="pf-rival"><div className="eyebrow">{vsIds.length > 1 ? tr('Rivalen', 'Rivals') : tr('Rivale', 'Rival')}</div>
                <div className="card">
                  {one && oneDuel && (
                    <div className="rv-head">
                      <Avatar p={one} big />
                      <span className="t"><b>{one.name}</b><small>{plural(oneDuel.shared, 'Duell', 'Duelle', 'duel', 'duels')}</small></span>
                      <span className="rival-score">{oneDuel.winsA} {tr('zu', 'to')} {oneDuel.winsB}</span>
                    </div>
                  )}
                  {vsIds.length > 0 && <div className="rv-acts">
                    <button className="secondary" id="rv-compare" aria-pressed={cmp} onClick={() => setCmp(!cmp)}>{tr('Vergleichen', 'Compare')}</button>
                    <button className="secondary" id="rv-swap" aria-pressed={pick} onClick={() => setPick(!pick)}>{tr('Wechseln', 'Switch')}</button>
                  </div>}
                  {(pick || !vsIds.length) && <div className="vs-pick">
                    {others.map(o => (
                      <button key={o.id} className="vs-p" aria-pressed={vsIds.includes(o.id)} onClick={() => choose(o.id)}>
                        <Avatar p={o} /><span>{o.name}</span>
                      </button>
                    ))}
                  </div>}
                  {cmp && one && <DuelView head={!oneDuel} list={list} me={me as Player} other={one as Player} low={!!profile.key && (gameDef(profile.key)?.template ?? templates.find(t => t.key === profile.key))?.win === 'low'} />}
                  {cmp && vs && (vs.shared
                    ? <>
                      <p className="vs-sum">{tr(`${vs.shared} gemeinsame ${vs.shared === 1 ? 'Partie' : 'Partien'}`, `${vs.shared} ${vs.shared === 1 ? 'game' : 'games'} together`)}</p>
                      <div className="vs-bars">
                        {[profile.id, ...vsIds].sort((x, y) => vs.ahead[y] - vs.ahead[x]).map(id => {
                          const p = playerOf(players, id);
                          return <div key={id} className="vs-row"><Avatar p={p} /><span className="vs-n">{p.name}</span><span className="vs-bar"><i style={{ width: vs.ahead[id] / maxAhead * 100 + '%', background: p.color }} /></span><b>{vs.ahead[id]}×</b></div>;
                        })}
                      </div>
                    </>
                    : <p className="vs-sum">{tr('Keine gemeinsamen Partien', 'No games together')}</p>)}
                </div>
              </div>
            )}
            <TallyBalance pid={profile.id} />
            <div className="group"><div className="eyebrow">{tr('Letzte Partien', 'Recent games')}</div>
              <div className="list">
                {list.slice(0, 8).map(g => {
                  const r = resultOf(g, profile.id)!, ic = iconFor(g.key, g.name);
                  return (
                    <button key={g.id} className="row pf-game" onClick={() => setShown({ pid: profile.id, id: g.id })}>
                      <GameIcon icon={ic.icon} tint={ic.tint} />
                      <span className="t"><b>{g.name}</b><small>{dateShort(g.finishedAt)}{g.occasion ? `, ${g.occasion}` : ''}</small></span>
                      <span className={'place-badge' + (r.place === 1 ? ' win' : '')} style={css({ '--c': me.color, '--on': onColor(me.color) })}>{r.place === 1 && <Crown />}{r.place}.</span>
                      <span className="pts-sm">{fmt(r.total)}</span>
                    </button>
                  );
                })}
                {!list.length && <div className="row"><span className="t"><small>{tr('Keine Partien in diesem Zeitraum', 'No games in this period')}</small></span></div>}
              </div>
            </div>
            <Fold key={profile.id + profile.time + profile.key} id="pf-older" label={tr('Ältere Partien', 'Older games')} count={Math.max(0, list.length - 8)}><GamesByMonth games={list.slice(8)} pid={profile.id} /></Fold>
          </>}
          {!fromServer && !mine.length && <TournamentRecord pid={profile.id} />}
          {!fromServer && !mine.length && <TallyBalance pid={profile.id} />}
          {friendId && !fromServer && !mine.length && remote.offline && !remote.rows && <div className="card empty"><p>{tr('Gerade keine Verbindung', 'No connection right now')}</p></div>}
        </div>
      </div>
      {shown?.pid === profile.id && (() => { const g = history.find(h => h.id === shown.id); return g ? <GameDetail h={g} onClose={() => setShown(null)} /> : null; })()}
    </section>
  );
}

/** Vergleich eines Freundes mit mir: gemeinsame Partien wie unter „Vergleichen“ */
function Together({ friend, self, together }: { friend: Player; self: Player | null; together: HistGame[] }) {
  if (!self) return null;
  return (
    <div className="group" id="pf-vs-me"><div className="eyebrow">{tr('Vergleich', 'Comparison')}</div>
      {together.length ? <div className="card"><DuelView list={together} me={self} other={friend} low={false} games={false} /></div>
        : <div className="card empty"><p>{tr('Noch keine gemeinsame Partie', 'No games together yet')}</p></div>}
    </div>
  );
}

/** Freundesprofil aus den Kennzahlen vom Server: Zeitraum, Leistung, Spiele, Form, beste Spiele;
 *  darunter der Vergleich mit mir und die gemeinsamen Partien von diesem Gerät */
function FriendBody({ rows, friend, self, together, names, onGame }: { rows: FriendStatsRow[]; friend: Player; self: Player | null; together: HistGame[];
  names: Record<string, string>; onGame: (id: string) => void }) {
  const [period, setPeriod] = useState<FriendStatsRow['period']>('all');
  const [allTop, setAllTop] = useState(false);
  const st = rows.find(r => r.period === period);
  const has = !!st && st.performance !== null;
  const chip = (p: FriendStatsRow['period'], label: string) => <button className="fchip" aria-pressed={period === p} onClick={() => setPeriod(p)}>{label}</button>;
  const nameOf = (k: string) => st?.game_shares.find(s => s.game === k)?.name || names[k] || gameDef(k)?.template.name || '';
  const top = has ? Object.entries(st!.game_perf ?? {}).map(([key, pf]) => ({ key, pf: Number(pf), name: nameOf(key) })).filter(x => x.name).sort((a, b) => b.pf - a.pf) : [];
  return <>
    <div className="fchips">{chip('all', tr('Immer', 'All time'))}{chip('30d', tr('30 Tage', '30 days'))}{chip('year', tr('Dieses Jahr', 'This year'))}</div>
    {has ? <>
      <div className="tiles two">
        <div className="tile accent" id="perf-tile" style={css({ '--c': friend.color, '--on': onColor(friend.color) })}><small>{tr('Leistung', 'Performance')}</small><b>{fmtPerf(Number(st!.performance))}</b><span>{tr('vom Schnitt', 'of average')}</span></div>
        <div className="tile"><small>{tr('Ø Platz', 'Avg. place')}</small><b>{st!.avg_place === null ? '–' : Number(st!.avg_place).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}</b><span>&nbsp;</span></div>
      </div>
      <div className="pf-charts">
        <SharePie shares={st!.game_shares} />
        <FormOnly vals={st!.form.map(Number)} color={friend.color} />
      </div>
      {top.length > 0 && (
        <div className="group"><div className="eyebrow">{tr('Beste Spiele', 'Top games')}</div>
          <div className="list" id="pf-top">
            {(allTop ? top : top.slice(0, 3)).map(x => {
              const ic = iconFor(x.key, x.name);
              return (
                <div key={x.key} className="row">
                  <GameIcon icon={ic.icon} tint={ic.tint} />
                  <span className="t"><b>{x.name}</b></span>
                  <span className="mini-bar"><i style={{ width: Math.min(x.pf / 2, 1) * 100 + '%', background: friend.color }} /></span><span className="mini-pct">{fmtPerf(x.pf)}</span>
                </div>
              );
            })}
            {top.length > 3 && <button className="row more" id="pf-top-more" onClick={() => setAllTop(!allTop)}><span className="t"><b>{allTop ? tr('Weniger', 'Less') : tr(`Alle ${top.length} Spiele`, `All ${top.length} games`)}</b></span></button>}
          </div>
        </div>
      )}
    </> : <div className="card empty"><p>{tr('Keine Partien in diesem Zeitraum', 'No games in this period')}</p></div>}
    <Together friend={friend} self={self} together={together} />
    {together.length > 0 && <>
      <div className="group"><div className="eyebrow">{tr('Gemeinsame Partien', 'Games together')}</div>
        <div className="list">
          {together.slice(0, 8).map(g => {
            const r = resultOf(g, friend.id)!, ic = iconFor(g.key, g.name);
            return (
              <button key={g.id} className="row pf-game" onClick={() => onGame(g.id)}>
                <GameIcon icon={ic.icon} tint={ic.tint} />
                <span className="t"><b>{g.name}</b><small>{dateShort(g.finishedAt)}{g.occasion ? `, ${g.occasion}` : ''}</small></span>
                <span className={'place-badge' + (r.place === 1 ? ' win' : '')} style={css({ '--c': friend.color, '--on': onColor(friend.color) })}>{r.place === 1 && <Crown />}{r.place}.</span>
                <span className="pts-sm">{fmt(r.total)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Fold id="pf-older" label={tr('Ältere Partien', 'Older games')} count={Math.max(0, together.length - 8)}><GamesByMonth games={together.slice(8)} pid={friend.id} /></Fold>
    </>}
  </>;
}

/** Feste Reihenfolge der Farben für die Spiele im Kreis; der Rest ist grau */
const PIE = ['var(--pie-1)', 'var(--pie-2)', 'var(--pie-3)', 'var(--pie-4)'];

/** Gespielte Partien je Spiel als Ring, die vier häufigsten mit Farbe, der Rest als „Andere“ */
function GamesPie({ list }: { list: HistGame[] }) {
  const counts = [...list.reduce((m, g) => m.set(g.key, { name: g.name, n: (m.get(g.key)?.n ?? 0) + 1 }), new Map<string, { name: string; n: number }>()).values()].sort((x, y) => y.n - x.n);
  const parts = counts.length > 4 ? [...counts.slice(0, 3), { name: tr('Andere', 'Other'), n: counts.slice(3).reduce((x, y) => x + y.n, 0) }] : counts;
  const total = list.length, R = 42, C = 2 * Math.PI * R;
  let at = 0;
  return (
    <div className="pf-chart" id="pf-pie">
      <div className="eyebrow">{tr('Gespielt', 'Played')}</div>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${tr('Gespielt', 'Played')}: ${parts.map(p => `${p.name} ${p.n}`).join(', ')}`}>
        {parts.map((p, i) => {
          const len = (p.n / total) * C, gap = parts.length > 1 ? 1.5 : 0;
          const el = <circle key={p.name} cx="50" cy="50" r={R} className="slice" style={{ stroke: counts.length > 4 && i === 3 ? 'var(--pie-rest)' : PIE[i] }}
            strokeDasharray={`${Math.max(0.1, len - gap)} ${C}`} strokeDashoffset={-at} transform="rotate(-90 50 50)" />;
          at += len; return el;
        })}
        <text x="50" y="50" className="mid">{total}</text>
        <text x="50" y="64" className="mid-s">{total === 1 ? tr('Partie', 'game') : tr('Partien', 'games')}</text>
      </svg>
      <div className="pie-legend">
        {parts.map((p, i) => <span key={p.name}><i style={{ background: counts.length > 4 && i === 3 ? 'var(--pie-rest)' : PIE[i] }} /><em>{p.name}</em><b>{p.n}</b></span>)}
      </div>
    </div>
  );
}

/** Form: Leistung in den letzten zehn Partien, gestrichelt der Schnitt */
function FormLine({ list, pid, color }: { list: HistGame[]; pid: string; color: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const games = list.filter(g => g.results.length > 1).slice(0, 10).reverse();
  if (games.length < 2) return null;
  const vals = games.map(g => performance([g], pid).score);
  const W = 160, H = 170, padX = 8, padL = 22, padT = 10, padB = 10;
  const hi = Math.max(2, ...vals);
  const x = (k: number) => padL + (k / (games.length - 1)) * (W - padL - padX);
  const y = (v: number) => padT + (1 - v / hi) * (H - padT - padB);
  const d = vals.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const g = sel !== null ? games[sel] : null, r = g ? resultOf(g, pid) : null;
  return (
    <div className="pf-chart" id="pf-form">
      <div className="eyebrow">{tr(`Letzte ${games.length}`, `Last ${games.length}`)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${tr('Leistung', 'Performance')}: ${vals.map(fmtPerf).join(', ')}`}>
        {/* Leicht vorgezeichnet: 0×, 1× (Schnitt) und 2× zum Einordnen */}
        {[0, 1, 2].map(v => <g key={v}><line className={v === 1 ? 'avg' : 'guide'} x1={padL} x2={W - padX} y1={y(v)} y2={y(v)} /><text className="avg-t" x={0} y={y(v) + 3}>{v}×</text></g>)}
        <path className="ln" d={d} style={{ stroke: color }} />
        {vals.map((v, k) => (
          <g key={k} onClick={() => setSel(sel === k ? null : k)}>
            <circle cx={x(k)} cy={y(v)} r="11" className="hit" />
            <circle cx={x(k)} cy={y(v)} r={sel === k ? 5 : 3.5} className="pt" style={{ fill: color }} />
          </g>
        ))}
      </svg>
      <div className="form-tip">{g && r ? <><b>{g.name}</b> {dateShort(g.finishedAt)}, {tr(`${r.place}. Platz`, `place ${r.place}`)}</> : <>&nbsp;</>}</div>
    </div>
  );
}

/** Direktvergleich zweier Spieler: gespiegelte Balken in den Spielerfarben */
function DuelView({ list, me, other, low, head = true, games = true }: { list: HistGame[]; me: Player; other: Player; low: boolean; head?: boolean; games?: boolean }) {
  const d = duel(list, me.id, other.id, low);
  // Spiele, die nur den Platz notieren (Monopoly): Punkte wären bloß Platzzahlen
  const placeOnly = d.games.length > 0 && d.games.every(g => gameDef(g.key)?.template.params?.unit === 'Platz');
  const [rate, setRate] = useState(false);
  if (!d.shared) return <p className="vs-sum">{tr('Keine gemeinsamen Partien', 'No games together')}</p>;
  const pct = (x: number, n: number) => (n ? Math.round(x / n * 100) : 0);
  const cnt = (a: number, b: number, n: number) => (rate ? [pct(a, n), pct(b, n)] : [a, b]) as [number, number];
  const unit = (n: number) => dec(n) + (rate ? ' %' : '');
  const dec = (n: number) => n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  const row = (label: string, a: number, b: number, better: 'high' | 'low' = 'high', show: (n: number) => string = dec, small = false) => {
    const wa = better === 'high' ? a : b, wb = better === 'high' ? b : a;
    const lead = a === b ? 0 : (better === 'high' ? a > b : a < b) ? 1 : 2;
    return (
      <div className={'duel-row' + (small ? ' small' : '')} key={label}>
        <div className="eyebrow">{label}</div>
        <div className="duel-line">
          <b className={lead === 2 ? 'dim' : ''}>{show(a)}</b>
          <span className="duel-bar">
            <i style={{ flex: Math.max(wa, 0) || (wa === wb ? 1 : 0.0001), background: me.color }} />
            <i style={{ flex: Math.max(wb, 0) || (wa === wb ? 1 : 0.0001), background: other.color }} />
          </span>
          <b className={lead === 1 ? 'dim' : ''}>{show(b)}</b>
        </div>
      </div>
    );
  };
  return (
    <div className="duel">
      {head && <div className="duel-head">
        <div><Avatar p={me} big /><span>{me.name}</span></div>
        <small>{tr(`${d.shared} gemeinsame ${d.shared === 1 ? 'Partie' : 'Partien'}`, `${d.shared} ${d.shared === 1 ? 'game' : 'games'} together`)}</small>
        <div><Avatar p={other} big /><span>{other.name}</span></div>
      </div>}
      <div className="seg duel-seg">
        <button id="duel-count" aria-pressed={!rate} onClick={() => setRate(false)}>{tr('Anzahl', 'Count')}</button>
        <button id="duel-rate" aria-pressed={rate} onClick={() => setRate(true)}>{tr('Quote', 'Rate')}</button>
      </div>
      {row(tr('Leistung', 'Performance'), d.a.perf, d.b.perf, 'high', fmtPerf)}
      {row(rate ? tr('Siegquote', 'Win rate') : tr('Siege', 'Wins'), ...cnt(d.a.wins, d.b.wins, d.shared), 'high', unit)}
      {row(tr('Durchschnittsplatz', 'Average place'), d.a.avgPlace, d.b.avgPlace, 'low')}
      {!placeOnly && d.a.avgPts !== null && d.b.avgPts !== null && row(tr('Durchschnitt', 'Average'), d.a.avgPts, d.b.avgPts, low ? 'low' : 'high', fmt)}
      {!placeOnly && d.a.best !== null && d.b.best !== null && row(tr('Bestwert', 'Best'), d.a.best, d.b.best, low ? 'low' : 'high', fmt)}
      {d.extras.map(x => row(x.label, x.a, x.b, x.lowBetter ? 'low' : 'high', n => dec(n) + (x.unit ? ' ' + x.unit : '')))}
      {d.perGame.length > 1 && <><div className="eyebrow duel-last">{tr('Siege je Spiel', 'Wins per game')}</div>{d.perGame.map(x => row(x.name + (rate ? '' : ', ' + plural(x.n, 'Partie', 'Partien', 'game', 'games')), ...cnt(x.a, x.b, x.n), 'high', unit, true))}</>}
      {games && <><div className="eyebrow duel-last">{tr('Gemeinsame Partien', 'Games together')}</div>
      <div className="duel-games">
        {d.games.slice(0, 3).map(g => {
          const ra = resultOf(g, me.id)!, rb = resultOf(g, other.id)!, ic = iconFor(g.key, g.name);
          return (
            <div key={g.id} className="duel-game">
              <GameIcon icon={ic.icon} tint={ic.tint} />
              <span className="t">
                <small>{g.name}, {dateShort(g.finishedAt)}</small>
                <span className={ra.place < rb.place ? 'w' : ''}>{me.name} {fmt(ra.total)}{ra.place < rb.place && <Crown />}</span>
                <span className={rb.place < ra.place ? 'w' : ''}>{other.name} {fmt(rb.total)}{rb.place < ra.place && <Crown />}</span>
              </span>
              <button className="rematch" onClick={() => act().rematch(g.id)} aria-label={tr(`Revanche ${g.name}`, `Rematch ${g.name}`)}>{tr('Revanche', 'Rematch')}</button>
            </div>
          );
        })}
      </div></>}
    </div>
  );
}

/** Turniere der Person: Siege, gewonnene Duelle und Tische, Platz je Turnier */
function TournamentRecord({ pid }: { pid: string }) {
  const { events } = useApp();
  const lines = tournamentLines(events, pid);
  if (!lines.length) return null;
  const done = lines.filter(l => l.done), won = lines.reduce((x, l) => x + l.won, 0), played = lines.reduce((x, l) => x + l.played, 0);
  return (
    <div className="group" id="pf-tournaments"><div className="eyebrow">{tr('Turniere', 'Tournaments')}</div>
      <div className="tiles">
        <div className="tile"><small>{tr('Turniersiege', 'Titles')}</small><b>{done.filter(l => l.champ).length}</b><span>{tr('von', 'of')} {done.length}</span></div>
        <div className="tile"><small>{tr('Bester Platz', 'Best place')}</small><b>{done.length ? Math.min(...done.map(l => l.place)) : '–'}</b><span>&nbsp;</span></div>
        <div className="tile"><small>{tr('Duellsiege', 'Match wins')}</small><b>{won}</b><span>{tr('von', 'of')} {played}</span></div>
      </div>
      <div className="list">
        {lines.map(l => {
          const ev = events.find(e => e.id === l.eventId)!;
          return (
            <button key={l.eventId} className="row pf-tn" onClick={() => act().openSeries(l.eventId)}>
              <span className="t"><b>{ev.name}</b><small>{l.done ? tr(`Platz ${l.place} von ${l.of}`, `Place ${l.place} of ${l.of}`) : tr('Läuft noch', 'Still running')}</small></span>
              {l.champ && <Crown />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Anteile der Spiele (Freund, vom Server, ohne Anzahl) */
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
      <div className="eyebrow">{tr(`Letzte ${vals.length}`, `Last ${vals.length}`)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={vals.map(fmtPerf).join(', ')}>
        {[0, 1, 2].map(v => <g key={v}><line className={v === 1 ? 'avg' : 'guide'} x1={padL} x2={W - padX} y1={y(v)} y2={y(v)} /><text className="avg-t" x={0} y={y(v) + 3}>{v}×</text></g>)}
        <path className="ln" d={vals.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('')} style={{ stroke: color }} />
        {vals.map((v, k) => <circle key={k} cx={x(k)} cy={y(v)} r="3.5" className="pt" style={{ fill: color }} />)}
      </svg>
    </div>
  );
}
