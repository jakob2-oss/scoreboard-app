import { leagueEnds, leagueStatus } from './League';
import { NewSeries } from './NewSeries';
import { plural, tr } from '../i18n';
import { useState } from 'react';
import { act, useApp, useSeriesHistory } from '../store';
import { DEFAULT_POINTS, inEvent, seriesOpts, seriesPlaces, seriesTable } from '../game/stats';
import { champion } from '../game/bracket';
import type { GameEvent } from '../model/types';
import { Avatar } from './Avatar';
import { Crown, IconPlus } from './icons';
import { playerOf, recentEvents, spanOf } from './lookup';
import { TabBar } from './TabBar';
import { bannerHtml } from './banners';

/** Laufende Serie als Karte: Name, Partien und wer führt (Startseite und Reiter Serien) */
export function LiveSeries({ ev, first = true, compact = false }: { ev: GameEvent; first?: boolean; compact?: boolean }) {
  const { players } = useApp(); const history = useSeriesHistory();
  const games = history.filter(h => inEvent(h, ev.id));
  const lg = ev.league?.players.length ? leagueEnds(ev) : null;
  const table = lg ? lg.rows.map(r => r.playerId) : seriesTable(games, ev.points ?? DEFAULT_POINTS, 'perf', seriesOpts(ev)).map(r => r.playerId);
  const top = lg ? (lg.champ.length === 1 ? { playerId: lg.champ[0] } : undefined) : table.length ? { playerId: table[0] } : undefined;
  const lead = top ? playerOf(players, top.playerId) : null;
  // Wer dabei ist: die Führenden zuerst, ohne Partie die Mitglieder
  const who = (table.length ? table : ev.members ?? []).slice(0, 4), more = Math.max(0, (table.length || (ev.members ?? []).length) - 4);
  return (
    <button className={compact ? 'ser-live compact' : 'ser-live'} id={first ? 'series-live' : undefined} data-series={ev.name} onClick={() => act().openSeries(ev.id)}>
      <span className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerHtml(ev) }} />
      <span className="t"><b>{ev.name}</b>
        <span className="sub">{lg ? leagueStatus(ev) + (lead ? tr(`, ${lead.name} führt`, `, ${lead.name} leads`) : '') : games.length ? plural(games.length, 'Partie', 'Partien', 'game', 'games') + (lead ? tr(`, ${lead.name} führt`, `, ${lead.name} leads`) : '') : tr('Noch keine Partien', 'No games yet')}</span></span>
      <span className="win-stack ser-stack">{who.map(id => <Avatar key={id} p={playerOf(players, id)} />)}{more > 0 && <span className="ser-more">+{more}</span>}</span>
    </button>
  );
}

/** Reiter Serien: Spieleabende, Urlaube, Turniere. Laufende groß mit Titelbild, frühere als Bildkacheln. */
export function Events() {
  const { events, players } = useApp(); const history = useSeriesHistory();
  const lives = events.filter(e => e.active);
  const [adding, setAdding] = useState(false);
  const others = recentEvents(events, history).filter(e => !e.active);
  if (adding) return <NewSeries onClose={() => setAdding(false)} />;
  const stack = (ids: string[], champs: string[], n: number) => {
    const rest = ids.filter(id => !champs.includes(id)), k = Math.max(0, n - champs.length);
    return (
      <span className="win-stack ser-stack">
        {champs.slice(0, n).map(id => <span key={id} className="ser-champ-av" aria-label={tr(`Sieger: ${playerOf(players, id).name}`, `Winner: ${playerOf(players, id).name}`)}><Crown /><Avatar p={playerOf(players, id)} /></span>)}
        {rest.slice(0, k).map(id => <Avatar key={id} p={playerOf(players, id)} />)}
        {rest.length > k && <span className="ser-more">+{rest.length - k}</span>}
      </span>
    );
  };
  const info = (e: GameEvent) => {
    const games = history.filter(h => inEvent(h, e.id));
    const table = seriesTable(games, e.points ?? DEFAULT_POINTS, 'perf', seriesOpts(e)), places = seriesPlaces(table, 'perf');
    const lg = e.league?.players.length ? leagueEnds(e) : null;
    const ids = lg ? lg.rows.map(r => r.playerId) : table.length ? table.map(r => r.playerId) : e.members ?? [];
    // Sieger mit Krone (nur abgeschlossen), sonst wer gerade vorne liegt
    const tn = e.kind === 'turnier' && e.bracket ? champion(e.bracket) : null;
    const champs = !e.endedAt ? [] : e.kind === 'turnier' ? (tn ? [tn] : []) : lg ? lg.champ : table.filter((_, i) => places[i] === 1).map(r => r.playerId);
    const sub = lg && e.active ? leagueStatus(e) : games.length ? (e.active ? plural(games.length, 'Partie', 'Partien', 'game', 'games') : spanOf(games.map(g => g.finishedAt))) : tr('Noch keine Partien', 'No games yet');
    return { ids, champs, sub };
  };
  return (
    <section className="screen plain" id="s-events">
      <div className="scroll">
        <div className="gutter page-body">
          <div className="page-head">
            <h1 className="page-title">{tr('Serien', 'Series')}</h1>
            <button className="page-add" id="series-create" aria-label={tr('Neue Serie', 'New series')} onClick={() => setAdding(true)}><IconPlus /></button>
          </div>
          {lives.length > 0 && <div className="group">
            <div className="eyebrow">{tr('Aktuell', 'Current')}</div>
            <div className="ser-cards">{lives.map((e, i) => { const x = info(e); return (
              <button key={e.id} className="ser-card big" id={i === 0 ? 'series-live' : undefined} data-series={e.name} onClick={() => act().openSeries(e.id)}>
                <span className="ser-cimg" dangerouslySetInnerHTML={{ __html: bannerHtml(e) }} />
                <span className="ser-cbody"><span className="t"><b>{e.name}</b><small>{x.sub}</small></span>{stack(x.ids, [], 4)}</span>
              </button>
            ); })}</div>
          </div>}
          {others.length > 0 && <div className="group">
            <div className="eyebrow">{tr('Frühere', 'Earlier')}</div>
            <div className="ser-cards grid">{others.map(e => { const x = info(e); return (
              <button key={e.id} className="ser-card series-row" data-series={e.name} onClick={() => act().openSeries(e.id)}>
                <span className="ser-cimg" dangerouslySetInnerHTML={{ __html: bannerHtml(e) }} />
                <span className="ser-cbody"><span className="t"><b>{e.name}</b><small>{x.sub}</small></span>{stack(x.ids, x.champs, 3)}</span>
              </button>
            ); })}</div>
          </div>}
          {!events.length && <div className="card empty"><p>{tr('Noch keine Serien', 'No series yet')}</p></div>}
        </div>
      </div>
      <TabBar active="events" />
    </section>
  );
}
