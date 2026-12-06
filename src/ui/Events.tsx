import { plural, tr } from '../i18n';
import { useState } from 'react';
import { act, useApp } from '../store';
import { DEFAULT_POINTS, seriesTable } from '../game/stats';
import type { GameEvent } from '../model/types';
import { Avatar } from './Avatar';
import { Chevron } from './icons';
import { playerOf, recentEvents, spanOf } from './lookup';
import { TabBar } from './TabBar';
import { bannerOf } from './banners';

/** Laufende Serie als Karte: Name, Partien und wer führt (Startseite und Reiter Serien) */
export function LiveSeries({ ev, first = true }: { ev: GameEvent; first?: boolean }) {
  const { history, players } = useApp();
  const games = history.filter(h => h.eventId === ev.id);
  const top = seriesTable(games, ev.points ?? DEFAULT_POINTS)[0];
  const lead = top ? playerOf(players, top.playerId) : null;
  return (
    <button className="ser-live" id={first ? 'series-live' : undefined} data-series={ev.name} onClick={() => act().openSeries(ev.id)}>
      <span className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerOf(ev.id, ev.banner).svg }} />
      <span className="t"><small>{tr('Läuft', 'Running')}</small><b>{ev.name}</b>
        <span className="sub">{games.length ? plural(games.length, 'Partie', 'Partien', 'game', 'games') + (lead ? tr(`, ${lead.name} führt`, `, ${lead.name} leads`) : '') : tr('Noch keine Partien', 'No games yet')}</span></span>
      {lead && <Avatar p={lead} />}
      <Chevron />
    </button>
  );
}

/** Reiter Serien: Spieleabende, Urlaube, Turniere. Eine läuft, die anderen sind Geschichte. */
export function Events() {
  const { events, history, players } = useApp();
  const lives = events.filter(e => e.active), live = lives[0];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'serie' | 'liga' | 'turnier'>('serie');
  const start = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = act().startEvent(name, kind);
    if (ev) { setName(''); setAdding(false); if (kind === 'turnier') act().openSeries(ev.id); }
  };
  const others = recentEvents(events, history).filter(e => !e.active);
  return (
    <section className="screen" id="s-events">
      <div className="scroll">
        <div className="gutter page-body">
          <h1 className="page-title">{tr('Serien', 'Series')}</h1>
          {lives.map((e, i) => <LiveSeries key={e.id} ev={e} first={i === 0} />)}
          {!live || adding
            ? <form className="ser-start-wrap" onSubmit={start}>
              <div className="seg" role="group" aria-label={tr('Art', 'Type')}>
                {(['serie', 'liga', 'turnier'] as const).map(k => <button type="button" key={k} id={`kind-${k}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'serie' ? tr('Serie', 'Series') : k === 'liga' ? tr('Liga', 'League') : tr('Turnier', 'Tournament')}</button>)}
              </div>
              <div className="ser-start">
                <input id="series-name" value={name} maxLength={32} autoComplete="off" placeholder={kind === 'turnier' ? tr('Name des Turniers', 'Tournament name') : kind === 'liga' ? tr('Name der Liga', 'League name') : tr('Name der Serie', 'Series name')} onChange={e => setName(e.target.value)} />
                <button className="primary" id="series-start" type="submit" disabled={!name.trim()}>{tr('Starten', 'Start')}</button>
              </div>
            </form>
            : <button className="secondary ser-new" id="series-create" onClick={() => setAdding(true)}>{tr('Neue Serie', 'New series')}</button>}
          {others.length > 0 && <div className="group">
            <div className="eyebrow">{tr('Frühere', 'Earlier')}</div>
            <div className="list">
              {others.map(e => {
                const games = history.filter(h => h.eventId === e.id);
                const table = seriesTable(games, e.points ?? DEFAULT_POINTS);
                return (
                  <button key={e.id} className="row series-row" onClick={() => act().openSeries(e.id)}>
                    <span className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerOf(e.id, e.banner).svg }} />
                    <span className="t"><b>{e.name}</b><small>{games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : tr('Noch keine Partien', 'No games yet')}</small></span>
                    <span className="win-stack ser-stack">{table.slice(0, 4).map(r => <Avatar key={r.playerId} p={playerOf(players, r.playerId)} />)}</span>
                    <Chevron />
                  </button>
                );
              })}
            </div>
          </div>}
          {!events.length && <div className="card empty"><p>{tr('Noch keine Serien', 'No series yet')}</p></div>}
        </div>
      </div>
      <TabBar active="events" />
    </section>
  );
}
