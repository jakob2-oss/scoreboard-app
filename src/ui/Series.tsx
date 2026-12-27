import { SeriesLead, useMemberOnly } from '../sync/SeriesLead';
import { useLiveMe } from '../sync/useLive';
import { settleRequest, useLeadRequests } from '../sync/seriesRemove';
import { toUuid } from '../sync/map';
import { LOCALE, ordinal, plural, tr } from '../i18n';
import { act, useApp, useSeriesHistory } from '../store';
import { RaceLines } from './RaceChart';
import { DEFAULT_POINTS, inEvent, matchdays, seriesAwards, seriesAwardTop, seriesGames, seriesRace, seriesPlaces, seriesOpts, seriesTable, type HistGame, type SeriesRow, type SeriesSort } from '../game/stats';
import { fmt } from '../lib/color';
import { BANNERS, bannerHtml, bannerOf, seriesChampScene } from './banners';
import { CROP_CENTER, sourceFromFile, type Crop } from '../lib/photo';
import { PhotoCrop } from './PhotoCrop';
import { GameDetail } from './History';
import { Fold } from './GameList';
import { FrontStrip } from './FrontPage';
import { DefaultGamePicker, FormatEditor, TournamentSetup, TournamentStandings, TournamentView } from './Tournament';
import { champion, roundName, standings } from '../game/bracket';
import { seriesEndSvg } from './seriesArt';
import { frontPng } from './frontArt';
import { shareFile } from '../lib/native';
import { LeagueView, PlanSettings, PlanSetup, leagueEnds, leagueStatus } from './League';
import { useRef, useState } from 'react';
import type { GameEvent } from '../model/types';
import { AWARD_ART } from './awardArt';
import { bracketAwards, playedInApp } from '../game/bracket';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown, IconBack, IconGear, IconShare } from './icons';
import { sendPacket } from './send';
import { dateShort, fmtPerf, iconFor, nameList, playerOf, spanOf } from './lookup';

const dec = (n: number) => n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
const VALUE: Record<SeriesSort, (r: SeriesRow) => string> = {
  perf: r => fmtPerf(r.perf), points: r => String(r.points), avg: r => dec(r.avg), rate: r => r.rate + ' %'
};

const kind0 = (e: { kind?: string }) => e.kind ?? 'serie';

/** Statistikseite einer Serie: Tabelle, Spiele, Partien und die Platzpunkte */
export function Series() {
  const { series, events, players } = useApp(); const history = useSeriesHistory();
  const [open, setOpen] = useState<string | null>(null);
  const [kindOpen, setKindOpen] = useState<string | null>(null);
  const [awardOpen, setAwardOpen] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [crop, setCrop] = useState<{ src: string; crop: Crop } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [shareMenu, setShareMenu] = useState(false);
  const ev = events.find(e => e.id === series?.id);
  const memberOnly = useMemberOnly(ev);
  if (!series || !ev) return null;
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { setCrop({ src: await sourceFromFile(f), crop: CROP_CENTER }); } catch { act().notify(tr('Foto lässt sich nicht öffnen', 'Could not open the photo')); }
  };
  const a = act(), pts = ev.points ?? DEFAULT_POINTS;
  const games = history.filter(h => inEvent(h, ev.id));
  const opts = seriesOpts(ev), rows = seriesTable(games, pts, series.sort, opts), places = seriesPlaces(rows, series.sort);
  const size = Math.max(3, ...games.map(g => g.results.length));
  const setPt = (i: number, d: number) => {
    const next = Array.from({ length: size }, (_, k) => pts[k] ?? 0);
    next[i] = Math.max(0, Math.min(99, next[i] + d));
    while (next.length > 1 && next[next.length - 1] === 0) next.pop();
    a.updateEvent(ev.id, { points: next });
  };
  const isDefault = JSON.stringify(pts) === JSON.stringify(DEFAULT_POINTS);
  const awards = tournamentAwards(ev, games), awardTop = !ev.bracket || (playedInApp(ev.bracket) && games.length) ? seriesAwardTop(games, ev.minGames ?? 0) : {}, names = (ids: string[]) => nameList(ids.map(id => playerOf(players, id).name));
  // Beendet: Abschlussseite mit Otter, Sieger und Auszeichnungen. Bild: das meistgespielte Spiel
  // Spielplan jeder gegen jeden: angelegt (lg) oder noch einzurichten (planSetup)
  const lg = kind0(ev) === 'serie' && ev.league?.players.length ? leagueEnds(ev) : null, planSetup = kind0(ev) === 'serie' && !!ev.league && !ev.league.players.length;
  const lgPlayed = !!lg && (games.length > 0 || !!ev.league?.schedule?.some(f => f.result));
  const done = !!ev.endedAt && !ev.active && (games.length > 0 || lgPlayed);
  const champ = lg ? lg.champ : rows.filter((_, i) => places[i] === 1).map(r => r.playerId);
  const banner = bannerOf(ev.id, ev.banner);
  const tnChamp = kind0(ev) === 'turnier' && ev.bracket ? champion(ev.bracket) : null;
  // Der Otter krönt den Sieger, wenn es genau einen gibt
  const champId = kind0(ev) === 'turnier' ? tnChamp : champ.length === 1 ? champ[0] : null;
  const crowned = champId ? { name: playerOf(players, champId).name, color: playerOf(players, champId).color, photo: playerOf(players, champId).photo } : undefined;
  const champTop = !!ev.endedAt && !ev.active && (kind0(ev) === 'turnier' ? !!tnChamp : lg ? lgPlayed && champ.length > 0 : games.length > 0 && rows.length > 0);
  // Liga: Spieltage, Bewegung seit dem letzten Spieltag, Spieler des Spieltags, Rote Laterne für den Letzten (ab drei)
  const kind = ev.kind ?? 'serie';
  const days = matchdays(games);
  // Teilnehmer: alle, die in einer Partie der Serie mitgespielt haben (Reihenfolge wie die Tabelle), dann die beim Anlegen gewählten
  const people = [...rows.map(r => r.playerId), ...(ev.members ?? []).filter(id => !rows.some(r => r.playerId === id) && players.some(p => p.id === id))]
    .map(id => ({ ...playerOf(players, id), id }));
  // Verlauf nach dem Wert der Tabelle (Leistung, Platzpunkte, Schnitt, Quote); beim Turnier Platzpunkte
  const raceSort: SeriesSort = kind === 'turnier' ? 'points' : series.sort;
  const race = seriesRace(games, kind === 'turnier' ? DEFAULT_POINTS : pts, raceSort, kind === 'turnier' ? {} : opts);
  const RACE_T: Record<SeriesSort, string> = { perf: tr('Leistung im Verlauf', 'Performance over time'), points: tr('Platzpunkte im Verlauf', 'Place points over time'), avg: tr('Schnitt im Verlauf', 'Average over time'), rate: tr('Quote im Verlauf', 'Rate over time') };
  const raceFmt: Record<SeriesSort, (v: number) => string> = { perf: fmtPerf, points: v => String(v), avg: dec, rate: v => v + ' %' };
  const pointsRace = raceSort === 'points';
  const raceView = race && <RaceLines id="series-race" lines={race} kind="points" players={people} winners={new Set(champId ? [champId] : rows.filter((_, i) => places[i] === 1).map(r => r.playerId))}
    title={RACE_T[raceSort]} fmtV={raceFmt[raceSort]} free={!pointsRace} guides={raceSort === 'perf' ? [0, 1, 2] : undefined} tipFrom={pointsRace ? 1 : 0}
    first={pointsRace ? tr('Start', 'Start') : tr('Partie 1', 'Game 1')} last={String(games.length)}
    step={k => tr(`Partie ${pointsRace ? k : k + 1}`, `Game ${pointsRace ? k : k + 1}`)} />;
  // Partien nach Tag (Spieltag bei der Liga), antippen zeigt Plätze und Punkte
  const dayList = <>
            {[...days].reverse().map((d, k) => (
              <div key={d.day + k} className="group"><div className="eyebrow">{dateShort(d.day + 'T12:00:00')}</div>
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
  const awardsView = awards.length > 0 && <div className="group"><div className="eyebrow">{tr('Auszeichnungen', 'Awards')}</div>
            <div className="ser-awards">
              {awards.map(x => { const top = awardTop[x.key], on = awardOpen === x.key; return (
                <button key={x.key} className={'award a-' + x.key + (on ? ' on' : '')} data-award={x.key} disabled={!top?.length} aria-expanded={top?.length ? on : undefined}
                  onClick={() => setAwardOpen(on ? null : x.key)}>
                  <span className="award-ill" dangerouslySetInnerHTML={{ __html: AWARD_ART[x.key] }} />
                  <small>{x.label}</small>
                  <b>{x.key === 'laterne' ? tr(x.n + '.', ordinal(x.n)) : x.n}<em>{x.unit}</em></b>
                  <span className="award-who">{names(x.who)}</span>
                </button>
              ); })}
            </div>
            {awardOpen && awardTop[awardOpen as keyof typeof awardTop]?.length && <div className="list award-top" id="award-top" key={awardOpen}>
              {awardTop[awardOpen as keyof typeof awardTop]!.map((r, _i, all) => { const p = playerOf(players, r.who), place = all.findIndex(o => o.n === r.n) + 1; return (
                <div key={r.who} className="row award-rank">
                  <span className="award-place">{place}.</span>
                  <Avatar p={p} />
                  <span className="t"><b>{p.name}</b></span>
                  <span className="award-n">{r.n}{awardOpen === 'pech' && <em>{tr(` von ${r.played}`, ` of ${r.played}`)}</em>}</span>
                </div>
              ); })}
            </div>}
          </div>;
  // Turnier: unter dem Namen die laufende Runde, am Ende das Datum
  const tnTotal = ev.bracket ? ev.bracket.rounds[0].matches.reduce((n, m) => n + m.players.length, 0) : 0;
  const tnStatus = kind !== 'turnier' || !ev.bracket ? null : tnChamp
    ? (games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : dateShort(ev.endedAt ?? ev.updatedAt))
    : roundName(ev.bracket, Math.max(0, ev.bracket.rounds.findIndex(r => r.matches.some(m => !m.winners && !m.bye))), tnTotal);
  // Abschlussbild: Siegerbild, Endstand und Auszeichnungen als PNG zum Teilen
  const shareEnd = async () => {
    const VAL: Record<SeriesSort, (r: SeriesRow) => string> = { perf: r => fmtPerf(r.perf), points: r => String(r.points), avg: r => dec(r.avg), rate: r => r.rate + ' %' };
    const final = kind === 'turnier' && ev.bracket ? standings(ev.bracket).map(x => ({ id: x.playerId, place: x.place, value: '' }))
      : lg ? lg.rows.map((r, i) => ({ id: r.playerId, place: lg.places[i], value: String(r.points) }))
      : rows.map((r, i) => ({ id: r.playerId, place: places[i], value: VAL[series.sort](r) })).filter(x => x.place > 0);
    const svg = seriesEndSvg({
      scene: kind === 'turnier' ? seriesChampScene(crowned, tr('TURNIERSIEG', 'CHAMPION')) : seriesChampScene(crowned),
      name: ev.name, sub: games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : tnStatus ?? '',
      rows: final.map(x => ({ name: playerOf(players, x.id).name, color: playerOf(players, x.id).color, place: x.place, value: x.value })),
      awards: awards.map(x => ({ label: x.label, value: String(x.n), who: names(x.who) }))
    });
    try { await shareFile(await frontPng(svg), `${ev.name.normalize('NFD').replace(/ß/g, 'ss').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'serie'}.png`, ev.name); }
    catch { /* abgebrochen */ }
  };
  return (
    <section className="screen" id="s-series">
      <div className="scroll">
        {/* Titelbild über die volle Breite wie auf der Spielseite; abgeschlossen: das Siegerbild */}
        <div className="ser-top">
          {champTop
            ? <div className="ser-banner ser-banner-champ" id="series-champ-top" dangerouslySetInnerHTML={{ __html: kind === 'turnier' ? seriesChampScene(crowned, tr('TURNIERSIEG', 'CHAMPION')) : seriesChampScene(crowned) }} />
            : <button className="ser-banner" id="banner-edit" data-bleed aria-label={tr('Banner ändern', 'Change banner')} onClick={() => setSettings(true)} dangerouslySetInnerHTML={{ __html: bannerHtml(ev) }} />}
          <button className="tpl-back" onClick={() => a.goBack(a.closeSeries)} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
          <button className="tpl-fav ser-gear ser-send" id="series-send" onClick={() => (champTop ? setShareMenu(true) : sendPacket({ eventId: ev.id }))} aria-label={tr('Serie teilen', 'Share series')}><IconShare /></button>
          <button className="tpl-fav ser-gear" id="series-settings-open" onClick={() => setSettings(true)} aria-label={tr('Einstellungen', 'Settings')}><IconGear /></button>
        </div>
        <LeadAsks ev={ev} history={history} />
        <div className="gutter pf-body">
          <div className="ser-hero">
            {ev.active && <span className="ser-badge">{tr('Läuft', 'Running')}</span>}
            {ev.kind === 'turnier' && <span className="eyebrow ser-kind-h">{ev.bracket?.groups ? tr('Turnier mit Gruppenphase', 'Tournament with group stage') : tr('Turnier', 'Tournament')}</span>}
            <h1>{ev.name}</h1>
            <small>{tnStatus ?? (lg && !done ? leagueStatus(ev) : games.length ? `${plural(games.length, 'Partie', 'Partien', 'game', 'games')}, ${spanOf(games.map(g => g.finishedAt))}` : tr('Noch keine Partien', 'No games yet'))}</small>
            {people.length > 0 && !(kind === 'turnier' && ev.bracket) && <div className="ser-fans" id="series-people">
              {fans(people).map((hand, h) => <div key={h} className="ser-people">
                {hand.map((p, i) => <button key={p.id} className="ser-person" style={{ '--i': i, '--n': hand.length, '--d': h * hand.length + i } as React.CSSProperties} onClick={() => a.openProfile(p.id)}><Avatar p={p} /><span>{p.name}</span></button>)}
              </div>)}
            </div>}
          </div>
          {done && kind !== 'turnier' && champ.length > 0 && <div className="ser-champ-card">
            <div className="ser-champ">{names(champ)} {champ.length > 1 ? tr('gewinnen die Serie', 'win the series') : tr('gewinnt die Serie', 'wins the series')}</div>
          </div>}
          {planSetup && <PlanSetup ev={ev} start={(ev.members ?? []).filter(id => players.some(p => p.id === id))} />}
          {!planSetup && !ev.active && !ev.endedAt && <button className="secondary ser-end" id="series-resume" onClick={() => a.resumeEvent(ev.id)}>{tr('Starten', 'Start')}</button>}
          {kind !== 'turnier' && awardsView}
          {kind === 'turnier' && <TournamentStandings ev={ev} />}
          {kind === 'turnier' && tnChamp && awardsView}
          {kind === 'turnier' && (ev.bracket ? <TournamentView ev={ev} /> : <TournamentSetup ev={ev} />)}
          {kind === 'turnier' && raceView}
          {kind === 'turnier' && ev.bracket && champion(ev.bracket) && games.length > 0 && <div className="group"><div className="eyebrow">{tr('Spiele', 'By game')}</div>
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
          {kind === 'turnier' && <Fold id="series-games" label={tr('Partien', 'Games')} count={games.length}>{dayList}</Fold>}
          {kind !== 'turnier' && rows.length > 0 && <>
<div className="group">
            <div className="eyebrow ser-table-h">{tr('Tabelle', 'Table')}</div>
            <div className="podium ser-table">
              {rows.map((r, i) => {
                const p = playerOf(players, r.playerId);
                return (
                  <button key={r.playerId} className={'prow' + (places[i] === 1 ? ' win' : '') + (r.short ? ' short' : '')} onClick={() => a.openProfile(r.playerId)}>
                    <span className="place">{places[i] || ''}</span><Avatar p={p} />
                    <span className="nm">{p.name}<small>{`${plural(r.played, 'Partie', 'Partien', 'game', 'games')}, ${plural(r.wins, 'Sieg', 'Siege', 'win', 'wins')}`}</small></span>
                    {places[i] === 1 && <Crown />}<span className="pts">{VALUE[series.sort](r)}</span>
                  </button>
                );
              })}
            </div>
            </div>
            {raceView}
            <div className="group"><div className="eyebrow">{tr('Spiele', 'By game')}</div>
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
          </>}
          {/* Spielplan jeder gegen jeden: Duelle zusätzlich zur offenen Serie */}
          {lg && <LeagueView ev={ev} />}
          {kind !== 'turnier' && rows.length > 0 && <Fold id="series-games" label={tr('Partien', 'Games')} count={games.length}>{dayList}</Fold>}
          <FrontStrip eventId={ev.id} />
          {/* Beendet: weiterspielen als stille Möglichkeit ganz unten */}
          {!planSetup && !ev.active && !!ev.endedAt && !tnChamp && <div className="menu-list ser-resume-row">
            <button className="row" id="series-resume" onClick={() => a.resumeEvent(ev.id)}><span className="t"><b>{kind === 'turnier' ? tr('Turnier fortsetzen', 'Continue tournament') : tr('Serie fortsetzen', 'Continue series')}</b></span></button>
          </div>}
        </div>
      </div>
      {shareMenu && <>
        <div className="scrim" onClick={() => setShareMenu(false)} />
        <div className="bsheet" role="dialog" aria-label={tr('Teilen', 'Share')} id="series-share-menu"><div className="grab" /><div className="sheet-body">
          <div className="menu-list">
            <button id="share-finale" onClick={() => { setShareMenu(false); void shareEnd(); }}>{tr('Abschlussbild', 'Finale picture')}</button>
            <button id="share-file" onClick={() => { setShareMenu(false); void sendPacket({ eventId: ev.id }); }}>{tr('Datei exportieren', 'Export file')}</button>
          </div>
        </div></div>
      </>}
      {crop && <PhotoCrop src={crop.src} crop={crop.crop} format="banner" onClose={() => setCrop(null)}
        onDone={(photo, c) => { act().updateEvent(ev.id, { bannerPhoto: photo, bannerSrc: crop.src, bannerCrop: c }); setCrop(null); }} />}
      {settings && <>
        <div className="scrim" onClick={() => setSettings(false)} />
        <div className="bsheet" id="series-settings" role="dialog" aria-label={tr('Einstellungen', 'Settings')}>
          <div className="grab" />
          <div className="sheet-body">
            <h3>{tr('Einstellungen', 'Settings')}</h3>
            {memberOnly ? <><SeriesLead ev={ev} /><DeleteSeries id={ev.id} kind={kind} leave /></> : <>
            <div className="group"><div className="eyebrow">{tr('Banner', 'Banner')}</div><div className="ser-banners ser-banners-top">
            {BANNERS.map((b, i) => (
              <button key={b.name} className="ser-bthumb" aria-pressed={!ev.bannerPhoto && banner.i === i} aria-label={b.name} id={`banner-${i}`} onClick={() => a.updateEvent(ev.id, { banner: i, bannerPhoto: null, bannerSrc: null, bannerCrop: null })}
                dangerouslySetInnerHTML={{ __html: bannerOf(ev.id, i).svg }} />
            ))}
            <button className="ser-bthumb ser-bphoto" aria-pressed={!!ev.bannerPhoto} id="banner-photo" aria-label={tr('Eigenes Foto', 'Own photo')} onClick={() => file.current?.click()}>
              {ev.bannerPhoto ? <img src={ev.bannerPhoto} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div>
            {ev.bannerPhoto && <div className="menu-list ser-crop"><button id="banner-crop" onClick={() => setCrop({ src: ev.bannerSrc ?? ev.bannerPhoto!, crop: ev.bannerCrop ?? CROP_CENTER })}>{tr('Ausschnitt ändern', 'Change crop')}</button></div>}
          </div>
            <div className="group"><div className="eyebrow">{tr('Name', 'Name')}</div>
              <input className="ser-rename" id="series-rename" defaultValue={ev.name} maxLength={32} autoComplete="off" aria-label={tr('Name der Serie', 'Series name')}
                onBlur={e => a.updateEvent(ev.id, { name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            </div>
            {kind !== 'turnier' && <PlanSettings ev={ev} start={rows.map(r => r.playerId)} />}
            {kind !== 'turnier' && <div className="group"><div className="eyebrow">{tr('Platzpunkte', 'Points per place')}</div>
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
              <div className="seg" role="group" aria-label={tr('Wertung', 'Ranking')}>
              <button id="sort-perf" aria-pressed={series.sort === 'perf'} onClick={() => a.setSeriesSort('perf')}>{tr('Leistung', 'Performance')}</button>
              <button id="sort-points" aria-pressed={series.sort === 'points'} onClick={() => a.setSeriesSort('points')}>{tr('Punkte', 'Points')}</button>
              <button id="sort-avg" aria-pressed={series.sort === 'avg'} onClick={() => a.setSeriesSort('avg')}>{tr('Schnitt', 'Average')}</button>
              </div>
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
            <SeriesLead ev={ev} />
            {ev.active && !planSetup && <button className="secondary ser-end" id="series-end" onClick={() => { setSettings(false); a.endEvent(ev.id); }}>{ev.kind === 'turnier' ? tr('Turnier beenden', 'End tournament') : tr('Serie beenden', 'End series')}</button>}
            <DeleteSeries id={ev.id} kind={kind} />
            </>}
          </div>
        </div>
      </>}
      {kindOpen && <KindSheet games={games.filter(g => g.key === kindOpen)} onClose={() => setKindOpen(null)} />}
      {open && games.some(h => h.id === open) && <GameDetail h={games.find(h => h.id === open)!} onClose={() => setOpen(null)} />}
    </section>
  );
}

function DeleteSeries({ id, kind, leave }: { id: string; kind: GameEvent['kind']; leave?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const label = leave
    ? (kind === 'turnier' ? tr('Turnier verlassen', 'Leave tournament') : tr('Serie verlassen', 'Leave series'))
    : kind === 'turnier' ? tr('Turnier löschen', 'Delete tournament') : tr('Serie löschen', 'Delete series');
  return (
    <div className="menu-list hist-del">
      {!confirm
        ? <button className="warn" id="series-delete" onClick={() => setConfirm(true)}>{label}</button>
        : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="series-delete-yes" onClick={() => act().deleteEvent(id)}>{leave ? tr('Wirklich verlassen', 'Leave for good') : tr('Wirklich löschen', 'Delete for good')}</button></div>}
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

/** Bis acht Leute ein Fächer, darüber zwei gleich große */
const fans = <T,>(list: T[]): T[][] => list.length > 8 ? [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))] : [list];

/** Auszeichnungen: im Turnier ohne Spielstände nur, was der Baum hergibt (Siege, Außenseiter, Freilose) */
function tournamentAwards(ev: GameEvent, games: HistGame[]) {
  const b = ev.bracket; if (!b) return seriesAwards(games, ev.minGames ?? 0);
  const tree = bracketAwards(b);
  return playedInApp(b) && games.length ? [...seriesAwards(games, ev.minGames ?? 0), ...tree.filter(x => x.key !== 'siege')] : tree;
}

/** Anfragen an mich als Leitung: jemand möchte eine Partie aus der Serie nehmen */
function LeadAsks({ ev, history }: { ev: GameEvent; history: HistGame[] }) {
  const { players } = useApp(), me = useLiveMe();
  const asks = useLeadRequests().filter(r => r.series_id === toUuid(ev.id));
  if (!asks.length || !me) return null;
  return <>{asks.map(r => {
    const h = history.find(x => toUuid(x.id) === r.game_id);
    const who = players.find(p => p.linkedUserId === r.user_id)?.name ?? '?';
    const done = () => void settleRequest(r.id);
    return (
      <div key={r.id} className="ser-asks" id="ser-ask">
        <p>{h ? tr(`${who} möchte ${h.name} vom ${dateShort(h.finishedAt)} aus der Serie nehmen`, `${who} wants to take ${h.name} of ${dateShort(h.finishedAt)} out of the series`)
          : tr(`${who} möchte eine Partie aus der Serie nehmen`, `${who} wants to take a game out of the series`)}</p>
        <div className="confirm-row">
          <button className="no" id="ser-ask-keep" onClick={done}>{tr('Behalten', 'Keep')}</button>
          <button className="yes" id="ser-ask-yes" onClick={() => { if (h) void act().removeFromSeries(h.id, ev.id, 'lead'); done(); }}>{tr('Entfernen', 'Remove')}</button>
        </div>
      </div>
    );
  })}</>;
}
