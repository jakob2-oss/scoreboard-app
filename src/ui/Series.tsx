import { LOCALE, ordinal, plural, tr } from '../i18n';
import { act, useApp } from '../store';
import { DEFAULT_POINTS, dayStar, matchdays, seriesAwards, seriesGames, seriesPlaces, seriesOpts, seriesTable, tableMoves, type HistGame, type SeriesRow, type SeriesSort } from '../game/stats';
import { fmt } from '../lib/color';
import { BANNERS, bannerHtml, bannerOf, seriesChampScene } from './banners';
import { bannerFromFile } from '../lib/photo';
import { GameDetail } from './History';
import { FrontStrip } from './FrontPage';
import { DefaultGamePicker, FormatEditor, TournamentSetup, TournamentStandings, TournamentView } from './Tournament';
import { champion } from '../game/bracket';
import { LeagueSettings, LeagueSetup, LeagueView, leagueEnds, leagueStatus } from './League';
import { useRef, useState } from 'react';
import type { GameEvent } from '../model/types';
import { AWARD_ART } from './awardArt';
import { bracketAwards, playedInApp } from '../game/bracket';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown, IconBack, IconGear } from './icons';
import { dateShort, fmtPerf, iconFor, nameList, playerOf, spanOf } from './lookup';

const dec = (n: number) => n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
const VALUE: Record<SeriesSort, (r: SeriesRow) => string> = {
  perf: r => fmtPerf(r.perf), points: r => String(r.points), avg: r => dec(r.avg), rate: r => r.rate + ' %'
};

const kind0 = (e: { kind?: string }) => e.kind ?? 'serie';

/** Bewegung seit dem letzten Spieltag: kleines Dreieck nach oben oder unten, „neu“ für Neue */
function Move({ m }: { m: number | 'neu' | undefined }) {
  if (m === undefined) return null;
  if (m === 'neu') return <span className="mv neu">{tr('neu', 'new')}</span>;
  if (m === 0) return <span className="mv same" aria-label="unverändert" />;
  return <span className={'mv ' + (m > 0 ? 'up' : 'down')} aria-label={m > 0 ? tr(`${m} hoch`, `up ${m}`) : tr(`${-m} runter`, `down ${-m}`)}><i />{Math.abs(m)}</span>;
}
/** Rote Laterne: kleine rote Laterne für den Letzten */
function Lantern() {
  return <svg className="lantern-ic" viewBox="0 0 16 22" aria-hidden="true"><rect x="6.5" y="0" width="3" height="3" rx="1" fill="#7e5136" /><path d="M3 5h10l-1 2v9l1 2H3l1-2V7z" fill="#d9463a" /><rect x="5.5" y="8" width="5" height="7" rx="2" fill="#ffd27a" /><rect x="2" y="18" width="12" height="3" rx="1.5" fill="#7e5136" /></svg>;
}

/** Statistikseite einer Serie: Tabelle, Spiele, Partien und die Platzpunkte */
export function Series() {
  const { series, events, history, players } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [kindOpen, setKindOpen] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const ev = events.find(e => e.id === series?.id);
  if (!series || !ev) return null;
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { act().updateEvent(ev.id, { bannerPhoto: await bannerFromFile(f) }); } catch { act().notify(tr('Foto lässt sich nicht öffnen', 'Could not open the photo')); }
  };
  const a = act(), pts = ev.points ?? DEFAULT_POINTS;
  const games = history.filter(h => h.eventId === ev.id);
  const opts = seriesOpts(ev), rows = seriesTable(games, pts, series.sort, opts), places = seriesPlaces(rows, series.sort);
  const size = Math.max(3, ...games.map(g => g.results.length));
  const setPt = (i: number, d: number) => {
    const next = Array.from({ length: size }, (_, k) => pts[k] ?? 0);
    next[i] = Math.max(0, Math.min(99, next[i] + d));
    while (next.length > 1 && next[next.length - 1] === 0) next.pop();
    a.updateEvent(ev.id, { points: next });
  };
  const isDefault = JSON.stringify(pts) === JSON.stringify(DEFAULT_POINTS);
  const awards = tournamentAwards(ev, games), names = (ids: string[]) => nameList(ids.map(id => playerOf(players, id).name));
  // Beendet: Abschlussseite mit Otter, Sieger und Auszeichnungen. Bild: das meistgespielte Spiel
  const done = !!ev.endedAt && !ev.active && (games.length > 0 || (ev.kind === 'liga' && !!ev.league?.schedule?.some(f => f.result)));
  const lg = ev.kind === 'liga' && ev.league ? leagueEnds(ev, games) : null, lgPlayed = !!lg && (games.length > 0 || !!ev.league?.schedule?.some(f => f.result));
  const champ = lg ? lg.champ : rows.filter((_, i) => places[i] === 1).map(r => r.playerId);
  const banner = bannerOf(ev.id, ev.banner);
  const tnChamp = kind0(ev) === 'turnier' && ev.bracket ? champion(ev.bracket) : null;
  // Der Otter krönt den Sieger, wenn es genau einen gibt
  const champId = kind0(ev) === 'turnier' ? tnChamp : champ.length === 1 ? champ[0] : null;
  const crowned = champId ? { name: playerOf(players, champId).name, color: playerOf(players, champId).color, photo: playerOf(players, champId).photo } : undefined;
  const champTop = !!ev.endedAt && !ev.active && (kind0(ev) === 'turnier' ? !!tnChamp : lg ? lgPlayed && champ.length > 0 : games.length > 0 && rows.length > 0);
  // Liga: Spieltage, Bewegung seit dem letzten Spieltag, Spieler des Spieltags, Rote Laterne für den Letzten (ab drei)
  const kind = ev.kind ?? 'serie', liga = kind === 'liga';
  const cuts = liga ? ev.cuts : undefined;
  const days = matchdays(games, cuts), moves = liga ? tableMoves(games, pts, series.sort, cuts, opts) : {}, star = liga && days.length ? dayStar(games, pts, cuts) : null;
  // Liga: offener Spieltag lässt sich abschließen (ältere Ligen ohne Schnitte: jederzeit, danach mit Schnitten)
  const closed = days.filter(d => !d.open).length, openDay = days.find(d => d.open);
  const canClose = liga && !ev.league?.schedule && !!ev.active && (!!openDay || (!ev.cuts && games.length > 0));
  const setup = liga && !ev.league && games.length === 0;
  const lastPl = Math.max(...places, 0), lanternIds = rows.filter((_, i) => places[i] === lastPl).map(r => r.playerId);
  const lantern = lg ? lg.lantern : liga && rows.length >= 3 && lanternIds.length === 1 ? lanternIds[0] : null;
  // Teilnehmer: alle, die in einer Partie der Serie mitgespielt haben (Reihenfolge wie die Tabelle)
  const people = rows.map(r => ({ ...playerOf(players, r.playerId), id: r.playerId }));
  // Partien nach Tag (Spieltag bei der Liga), antippen zeigt Plätze und Punkte
  const dayList = <>
            {[...days].reverse().map((d, k) => (
              <div key={d.day + k} className="group"><div className="eyebrow">{liga ? tr(`Spieltag ${days.length - k}, `, `Matchday ${days.length - k}, `) : ''}{d.open ? tr('läuft', 'in progress') : dateShort(d.day + 'T12:00:00')}</div>
                <div className="list">
                  {[...d.games].reverse().map(h => {
                    const ic = iconFor(h.key, h.name);
                    return (
                      <button key={h.id} className="row ser-game" onClick={() => setOpen(h.id)}>
                        <GameIcon icon={ic.icon} tint={ic.tint} />
                        <span className="t"><b>{h.name}</b></span>
                        <span className="win-stack">{h.results.filter(r => r.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
  </>;
  return (
    <section className="screen" id="s-series">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => a.goBack(a.closeSeries)} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{ev.kind === 'turnier' && ev.bracket?.groups ? tr('Turnier mit Gruppenphase', 'Tournament with group stage') : ev.kind === 'turnier' ? tr('Turnier', 'Tournament') : ev.kind === 'liga' ? tr('Liga', 'League') : tr('Serie', 'Series')}</h2></div>
        <button className="icon-btn" id="series-settings-open" onClick={() => setSettings(true)} aria-label={tr('Einstellungen', 'Settings')}><IconGear /></button>
      </div>
      <div className="scroll">
        <div className="gutter pf-body">
          {/* Abgeschlossen: oben das Siegerbild statt des Banners */}
          {champTop
            ? <div className="ser-banner ser-banner-champ" id="series-champ-top" dangerouslySetInnerHTML={{ __html: seriesChampScene(crowned) }} />
            : <button className="ser-banner" id="banner-edit" aria-label={tr('Banner ändern', 'Change banner')} onClick={() => setSettings(true)} dangerouslySetInnerHTML={{ __html: bannerHtml(ev) }} />}
          <div className="ser-hero">
            {ev.active && <span className="ser-badge">{tr('Läuft', 'Running')}</span>}
            <h1>{ev.name}</h1>
            <small>{lg ? leagueStatus(ev, games) : games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : tr('Noch keine Partien', 'No games yet')}</small>
            {people.length > 0 && <div className="ser-people" id="series-people">
              {people.map(p => <button key={p.id} className="ser-person" onClick={() => a.openProfile(p.id)}><Avatar p={p} /><span>{p.name}</span></button>)}
            </div>}
          </div>
          {done && kind !== 'turnier' && champ.length > 0 && <div className="ser-champ-card">
            <div className="ser-champ">{names(champ)} {liga ? (champ.length > 1 ? tr('holen den Titel', 'take the title') : tr('holt den Titel', 'takes the title')) : (champ.length > 1 ? tr('gewinnen die Serie', 'win the series') : tr('gewinnt die Serie', 'wins the series'))}</div>
            {lantern && <div className="ser-lantern"><Lantern />{tr('Rote Laterne für ', 'Lanterne rouge for ')}{playerOf(players, lantern).name}</div>}
          </div>}
          {setup && <LeagueSetup ev={ev} />}
          {!setup && (ev.active
            ? <>{canClose && !lg && <button className="primary ser-end" id="matchday-close" onClick={() => a.closeMatchday(ev.id)}>{tr(`Spieltag ${days.length} abschließen`, `Close matchday ${days.length}`)}</button>}
              {!lg && <button className="secondary ser-end" id="series-end" onClick={() => a.endEvent(ev.id)}>{ev.kind === 'turnier' ? tr('Turnier beenden', 'End tournament') : ev.kind === 'liga' ? tr('Liga beenden', 'End league') : tr('Serie beenden', 'End series')}</button>}</>
            : <>{lg && ev.endedAt && <button className="primary ser-end" id="league-next" onClick={() => a.newSeason(ev.id)}>{tr('Neue Saison', 'New season')}</button>}
              <button className="secondary ser-end" id="series-resume" onClick={() => a.resumeEvent(ev.id)}>{ev.endedAt ? tr('Fortsetzen', 'Continue') : tr('Starten', 'Start')}</button></>)}
          <FrontStrip eventId={ev.id} />
          {awards.length > 0 && <div className="group"><div className="eyebrow">{tr('Auszeichnungen', 'Awards')}</div>
            <div className="ser-awards">
              {awards.map(x => (
                <div key={x.key} className={'award a-' + x.key}>
                  <span className="award-ill" dangerouslySetInnerHTML={{ __html: AWARD_ART[x.key] }} />
                  <small>{x.label}</small>
                  <b>{x.n}<em>{x.unit}</em></b>
                  <span className="award-who">{names(x.who)}</span>
                </div>
              ))}
            </div>
          </div>}
          {kind === 'turnier' && (ev.bracket ? <TournamentView ev={ev} trophy={!champTop} /> : <TournamentSetup ev={ev} />)}
          {kind === 'turnier' && <TournamentStandings ev={ev} />}
          {kind === 'turnier' && ev.bracket && champion(ev.bracket) && games.length > 0 && <div className="group"><div className="eyebrow">{tr('Spiele', 'Games')}</div>
            <div className="list">
              {seriesGames(games).map(x => {
                const ic = iconFor(x.key, x.name);
                return (
                  <button key={x.key} className="row ser-kind" onClick={() => setKindOpen(x.key)}>
                    <GameIcon icon={ic.icon} tint={ic.tint} />
                    <span className="t"><b>{x.name}</b><small>{plural(x.played, 'Partie', 'Partien', 'game', 'games')}</small></span>
                    <span className="win-stack">{x.leaders.slice(0, 3).map(id => <Avatar key={id} p={playerOf(players, id)} />)}</span>
                  </button>
                );
              })}
            </div>
          </div>}
          {kind === 'turnier' && dayList}
          {lg && <LeagueView ev={ev} games={games} close={canClose ? <button className="secondary ser-end" id="matchday-close" onClick={() => a.closeMatchday(ev.id)}>{tr(`Spieltag ${days.length} abschließen`, `Close matchday ${days.length}`)}</button> : null} />}
          {kind !== 'turnier' && rows.length > 0 && <>
            {star && !ev.league?.schedule && <div className="ser-star" id="series-star">
              <span className="ser-star-ic" aria-hidden="true" />
              <Avatar p={playerOf(players, star.playerId)} />
              <span className="t"><small>{tr('Spieler des Spieltags', 'Player of the matchday')}</small><b>{playerOf(players, star.playerId).name}</b>
                <span>{tr(`${star.points} Punkte, ${star.wins} ${star.wins === 1 ? 'Sieg' : 'Siege'} am ${dateShort(star.day + 'T12:00:00')}`, `${star.points} points, ${star.wins} ${star.wins === 1 ? 'win' : 'wins'} on ${dateShort(star.day + 'T12:00:00')}`)}</span></span>
            </div>}
{!lg && <>
            <div className="eyebrow ser-table-h">{liga && closed ? tr(`Tabelle nach Spieltag ${closed}`, `Table after matchday ${closed}`) : tr('Tabelle', 'Table')}</div>
            <div className="seg" role="group" aria-label={tr('Wertung', 'Ranking')}>
              <button id="sort-perf" aria-pressed={series.sort === 'perf'} onClick={() => a.setSeriesSort('perf')}>{tr('Leistung', 'Performance')}</button>
              <button id="sort-points" aria-pressed={series.sort === 'points'} onClick={() => a.setSeriesSort('points')}>{tr('Punkte', 'Points')}</button>
              <button id="sort-avg" aria-pressed={series.sort === 'avg'} onClick={() => a.setSeriesSort('avg')}>{tr('Schnitt', 'Average')}</button>
            </div>
            <div className="podium ser-table">
              {rows.map((r, i) => {
                const p = playerOf(players, r.playerId);
                return (
                  <button key={r.playerId} className={'prow' + (places[i] === 1 ? ' win' : '') + (lantern === r.playerId ? ' lantern' : '') + (r.short ? ' short' : '')} onClick={() => a.openProfile(r.playerId)}>
                    <span className="place">{places[i] || ''}</span><Move m={moves[r.playerId]} /><Avatar p={p} />
                    <span className="nm">{p.name}<small>{lantern === r.playerId ? tr('Rote Laterne', 'Lanterne rouge') : `${plural(r.played, 'Partie', 'Partien', 'game', 'games')}, ${plural(r.wins, 'Sieg', 'Siege', 'win', 'wins')}`}</small></span>
                    {places[i] === 1 && <Crown />}{lantern === r.playerId && <Lantern />}<span className="pts">{VALUE[series.sort](r)}</span>
                  </button>
                );
              })}
            </div>
</>}
            <div className="group"><div className="eyebrow">{tr('Spiele', 'Games')}</div>
              <div className="list">
                {seriesGames(games).map(x => {
                  const ic = iconFor(x.key, x.name);
                  return (
                    <button key={x.key} className="row ser-kind" onClick={() => setKindOpen(x.key)}>
                      <GameIcon icon={ic.icon} tint={ic.tint} />
                      <span className="t"><b>{x.name}</b><small>{plural(x.played, 'Partie', 'Partien', 'game', 'games')}</small></span>
                      <span className="win-stack">{x.leaders.slice(0, 3).map(id => <Avatar key={id} p={playerOf(players, id)} />)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {!ev.league?.schedule && dayList}
          </>}
          {lg && ev.active && <button className="secondary ser-end lg-end" id="series-end" onClick={() => a.endEvent(ev.id)}>{tr('Liga beenden', 'End league')}</button>}
        </div>
      </div>
      {settings && <>
        <div className="scrim" onClick={() => setSettings(false)} />
        <div className="bsheet" id="series-settings" role="dialog" aria-label={tr('Einstellungen', 'Settings')}>
          <div className="grab" />
          <div className="sheet-body">
            <h3>{tr('Einstellungen', 'Settings')}</h3>
            <div className="group"><div className="eyebrow">{tr('Banner', 'Banner')}</div><div className="ser-banners ser-banners-top">
            {BANNERS.map((b, i) => (
              <button key={b.name} className="ser-bthumb" aria-pressed={!ev.bannerPhoto && banner.i === i} aria-label={b.name} id={`banner-${i}`} onClick={() => a.updateEvent(ev.id, { banner: i, bannerPhoto: null })}
                dangerouslySetInnerHTML={{ __html: bannerOf(ev.id, i).svg }} />
            ))}
            <button className="ser-bthumb ser-bphoto" aria-pressed={!!ev.bannerPhoto} id="banner-photo" aria-label={tr('Eigenes Foto', 'Own photo')} onClick={() => file.current?.click()}>
              {ev.bannerPhoto ? <img src={ev.bannerPhoto} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div></div>
            <div className="group"><div className="eyebrow">{tr('Name', 'Name')}</div>
              <input className="ser-rename" id="series-rename" defaultValue={ev.name} maxLength={32} autoComplete="off" aria-label={tr('Name der Serie', 'Series name')}
                onBlur={e => a.updateEvent(ev.id, { name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            </div>
            {lg && <LeagueSettings ev={ev} closed={closed} />}
            {kind !== 'turnier' && !ev.league?.schedule && <div className="group"><div className="eyebrow">{tr('Platzpunkte', 'Points per place')}</div>
              <div className="card ser-points">
                {Array.from({ length: size }, (_, i) => (
                  <div key={i} className="pt-row">
                    <span className="pt-place">{tr(`${i + 1}. Platz`, ordinal(i + 1) + ' place')}</span>
                    <button className="pt-btn" aria-label={tr(`Platz ${i + 1} weniger`, `Place ${i + 1} fewer`)} onClick={() => setPt(i, -1)} disabled={!(pts[i] ?? 0)}>−</button>
                    <b className="pt-val" id={`pt-${i + 1}`}>{pts[i] ?? 0}</b>
                    <button className="pt-btn" aria-label={tr(`Platz ${i + 1} mehr`, `Place ${i + 1} more`)} onClick={() => setPt(i, 1)}>+</button>
                  </div>
                ))}
                {!isDefault && <button className="text-btn pt-reset" onClick={() => a.updateEvent(ev.id, { points: [...DEFAULT_POINTS] })}>{tr('Vorschlag 3, 2, 1', 'Default 3, 2, 1')}</button>}
              </div>
            </div>}
            {kind !== 'turnier' && !lg && <div className="group"><div className="eyebrow">{tr('Wertung', 'Ranking')}</div>
              <div className="card ser-points">
                <div className="pt-row">
                  <span className="pt-place">{tr('Mindestens Partien', 'Minimum games')}</span>
                  <button className="pt-btn" aria-label={tr('Mindestens Partien weniger', 'Minimum games fewer')} disabled={!ev.minGames} onClick={() => a.updateEvent(ev.id, { minGames: Math.max(0, (ev.minGames ?? 0) - 1) })}>−</button>
                  <b className="pt-val" id="min-games">{ev.minGames || tr('Keine', 'None')}</b>
                  <button className="pt-btn" aria-label={tr('Mindestens Partien mehr', 'Minimum games more')} onClick={() => a.updateEvent(ev.id, { minGames: Math.min(99, (ev.minGames ?? 0) + 1) })}>+</button>
                </div>
                <div className="pt-row">
                  <span className="pt-place">{tr('Beste Partien zählen', 'Best games count')}</span>
                  <button className="pt-btn" aria-label={tr('Beste Partien weniger', 'Best games fewer')} disabled={!ev.bestOf} onClick={() => a.updateEvent(ev.id, { bestOf: Math.max(0, (ev.bestOf ?? 0) - 1) })}>−</button>
                  <b className="pt-val" id="best-of">{ev.bestOf || tr('Alle', 'All')}</b>
                  <button className="pt-btn" aria-label={tr('Beste Partien mehr', 'Best games more')} onClick={() => a.updateEvent(ev.id, { bestOf: Math.min(99, (ev.bestOf ?? 0) + 1) })}>+</button>
                </div>
              </div>
            </div>}
            {kind === 'turnier' && ev.bracket && <FormatEditor ev={ev} />}
            {kind === 'turnier' && ev.bracket && <div className="group"><div className="eyebrow">{tr('Standardspiel', 'Default game')}</div><DefaultGamePicker ev={ev} /></div>}
            <DeleteSeries id={ev.id} kind={kind} />
          </div>
        </div>
      </>}
      {kindOpen && <KindSheet games={games.filter(g => g.key === kindOpen)} onClose={() => setKindOpen(null)} />}
      {open && games.some(h => h.id === open) && <GameDetail h={games.find(h => h.id === open)!} onClose={() => setOpen(null)} />}
    </section>
  );
}

function DeleteSeries({ id, kind }: { id: string; kind: GameEvent['kind'] }) {
  const [confirm, setConfirm] = useState(false);
  const label = kind === 'turnier' ? tr('Turnier löschen', 'Delete tournament') : kind === 'liga' ? tr('Liga löschen', 'Delete league') : tr('Serie löschen', 'Delete series');
  return (
    <div className="menu-list hist-del">
      {!confirm
        ? <button className="warn" id="series-delete" onClick={() => setConfirm(true)}>{label}</button>
        : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="series-delete-yes" onClick={() => act().deleteEvent(id)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
    </div>
  );
}

/** Alle Partien eines Spiels in der Serie: je Partie Datum, Plätze und Punkte */
function KindSheet({ games, onClose }: { games: HistGame[]; onClose: () => void }) {
  const { players } = useApp();
  if (!games.length) return null;
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="ser-kind" role="dialog" aria-label={games[0].name}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{games[0].name}</h3>
          {[...games].reverse().map(h => (
            <div key={h.id} className="group">
              <div className="eyebrow">{dateShort(h.finishedAt)}</div>
              <div className="podium">
                {h.results.map(r => {
                  const p = playerOf(players, r.playerId);
                  return (
                    <button key={r.playerId} className={'prow' + (r.place === 1 ? ' win' : '')} onClick={() => act().openProfile(r.playerId)}>
                      <span className="place">{r.place}</span><Avatar p={p} /><span className="nm">{p.name}</span>
                      {r.place === 1 && <Crown />}<span className="pts">{fmt(r.total)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/** Auszeichnungen: im Turnier ohne Spielstände nur, was der Baum hergibt (Siege, Außenseiter, Freilose) */
function tournamentAwards(ev: GameEvent, games: HistGame[]) {
  const b = ev.bracket; if (!b) return seriesAwards(games);
  const tree = bracketAwards(b);
  return playedInApp(b) && games.length ? [...seriesAwards(games), ...tree.filter(x => x.key !== 'siege')] : tree;
}
