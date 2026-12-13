import { leagueEnds, leagueStatus } from './League';
import { Diagram } from './Diagrams';
import { plural, tr } from '../i18n';
import { useState } from 'react';
import { act, useApp } from '../store';
import { DEFAULT_POINTS, seriesOpts, seriesPlaces, seriesTable } from '../game/stats';
import { champion } from '../game/bracket';
import type { GameEvent } from '../model/types';
import { Avatar } from './Avatar';
import { Chevron, Crown } from './icons';
import { playerOf, recentEvents, spanOf } from './lookup';
import { TabBar } from './TabBar';
import { bannerHtml } from './banners';

/** Laufende Serie als Karte: Name, Partien und wer führt (Startseite und Reiter Serien) */
export function LiveSeries({ ev, first = true, compact = false }: { ev: GameEvent; first?: boolean; compact?: boolean }) {
  const { history, players } = useApp();
  const games = history.filter(h => h.eventId === ev.id);
  const lg = ev.league ? leagueEnds(ev, games) : null;
  const top = lg ? (lg.champ.length === 1 ? { playerId: lg.champ[0] } : undefined) : seriesTable(games, ev.points ?? DEFAULT_POINTS, 'perf', seriesOpts(ev))[0];
  const lead = top ? playerOf(players, top.playerId) : null;
  return (
    <button className={compact ? 'ser-live compact' : 'ser-live'} id={first ? 'series-live' : undefined} data-series={ev.name} onClick={() => act().openSeries(ev.id)}>
      <span className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerHtml(ev) }} />
      <span className="t">{!compact && <small>{tr('Läuft', 'Running')}</small>}<b>{ev.name}</b>
        <span className="sub">{lg ? leagueStatus(ev, games) + (lead ? tr(`, ${lead.name} führt`, `, ${lead.name} leads`) : '') : games.length ? plural(games.length, 'Partie', 'Partien', 'game', 'games') + (lead ? tr(`, ${lead.name} führt`, `, ${lead.name} leads`) : '') : tr('Noch keine Partien', 'No games yet')}</span></span>
      {lead && <Avatar p={lead} />}
      {!compact && <Chevron />}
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
    if (ev) { setName(''); setAdding(false); if (kind !== 'serie') act().openSeries(ev.id); }
  };
  const others = recentEvents(events, history).filter(e => !e.active);
  return (
    <section className="screen" id="s-events">
      <div className="scroll">
        <div className="gutter page-body">
          <h1 className="page-title">{tr('Serien', 'Series')}</h1>
          {lives.length > 0 && <div className="group">
            <div className="eyebrow">{tr('Aktuell', 'Current')}</div>
            {lives.map((e, i) => <LiveSeries key={e.id} ev={e} first={i === 0} />)}
          </div>}
          <div className="group">
          <div className="eyebrow">{tr('Neu', 'New')}</div>
          {!live || adding
            ? <form className="ser-start-wrap" onSubmit={start}>
              <div className="seg" role="group" aria-label={tr('Art', 'Type')}>
                {(['serie', 'liga', 'turnier'] as const).map(k => <button type="button" key={k} id={`kind-${k}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'serie' ? tr('Serie', 'Series') : k === 'liga' ? tr('Liga', 'League') : tr('Turnier', 'Tournament')}</button>)}
              </div>
              <Diagram kind={kind} id="kind-diagram" />
              <div className="ser-start">
                <input id="series-name" value={name} maxLength={32} autoComplete="off" placeholder={kind === 'turnier' ? tr('Name des Turniers', 'Tournament name') : kind === 'liga' ? tr('Name der Liga', 'League name') : tr('Name der Serie', 'Series name')} onChange={e => setName(e.target.value)} />
                <button className="primary" id="series-start" type="submit" disabled={!name.trim()}>{tr('Starten', 'Start')}</button>
              </div>
            </form>
            : <button className="secondary ser-new" id="series-create" onClick={() => setAdding(true)}>{tr('Neue Serie', 'New series')}</button>}
          </div>
          {others.length > 0 && <div className="group">
            <div className="eyebrow">{tr('Frühere', 'Earlier')}</div>
            <div className="list">
              {others.map(e => {
                const games = history.filter(h => h.eventId === e.id);
                const table = seriesTable(games, e.points ?? DEFAULT_POINTS, 'perf', seriesOpts(e)), places = seriesPlaces(table, 'perf');
                // Sieger mit Krone (nur abgeschlossen), danach die übrigen Teilnehmer
                const tn = e.kind === 'turnier' && e.bracket ? champion(e.bracket) : null;
                const champs = !e.endedAt ? [] : e.kind === 'turnier' ? (tn ? [tn] : []) : e.league ? leagueEnds(e, games).champ : table.filter((_, i) => places[i] === 1).map(r => r.playerId);
                const rest = table.map(r => r.playerId).filter(id => !champs.includes(id));
                return (
                  <button key={e.id} className="row series-row" onClick={() => act().openSeries(e.id)}>
                    <span className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerHtml(e) }} />
                    <span className="t"><b>{e.name}</b><small>{games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : tr('Noch keine Partien', 'No games yet')}</small></span>
                    <span className="win-stack ser-stack">
                      {champs.slice(0, 3).map(id => <span key={id} className="ser-champ-av" aria-label={tr(`Sieger: ${playerOf(players, id).name}`, `Winner: ${playerOf(players, id).name}`)}><Crown /><Avatar p={playerOf(players, id)} /></span>)}
                      {rest.slice(0, champs.length ? 3 : 4).map(id => <Avatar key={id} p={playerOf(players, id)} />)}
                      {rest.length > (champs.length ? 3 : 4) && <span className="ser-more">+{rest.length - (champs.length ? 3 : 4)}</span>}
                    </span>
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
