import { isNative, shareText } from '../lib/native';
import { heroSvg } from '../components/heroSvg';
import { LiveSeries } from './Events';
import { bannerHtml } from './banners';
import { TallyMarks, TallyRows } from './Tally';
import { Fragment, useState } from 'react';
import { createPortal } from 'react-dom';
import { act, useApp } from '../store';
import { describeTemplate } from '../game/templates';
import type { Template } from '../model/types';
import { currentRoundIndex, seated, isCats, isResultOnly } from '../game/engine';
import { Chevron, IconGear } from './icons';
import { SettingsSheet } from './Settings';
import { TabBar } from './TabBar';
import { GameIcon } from './GamePage';
import { FREE_ICON, GAME_ART, ownArt } from './art';
import { FAMILIES, GAMES, gameDef, type GameDef } from '../game/games';
import { FREE_TINT } from './Setup';
import { shown, tr } from '../i18n';

/** „Anna, Ben und Clara“ */
export function names(list: string[]): string {
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + tr(' und ', ' and ') + list[list.length - 1];
}

export function Home() {
  const { game, parked, templates, events, favs, tallies } = useApp();
  const lives = events.filter(e => e.active);
  const running = [game, ...parked].filter((x): x is NonNullable<typeof game> => !!x).sort((a, b) => b.game.updatedAt.localeCompare(a.game.updatedAt));
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hit = (name: string) => norm(name).includes(norm(q.trim()));
  // Favoriten oben, dann nach Spielart; eigene Spiele ohne Spielart in „Eigene Spiele“
  const favGames = GAMES.filter(d => d.family && favs.includes(d.template.key)), favOwn = templates.filter(t => favs.includes(t.key));
  // Kacheln: Spielarten, eigene Spiele, Serien und Strichlisten; zu Beginn alle zu, gemerkt auf dem Gerät
  const [open, setOpen] = useState<string[] | 'all'>(() => { try { return JSON.parse(localStorage.getItem('pz:tiles') || '[]'); } catch { return []; } });
  const allIds = [...FAMILIES.map(f => f.id), 'own', 'series', 'tallies'];
  const isOpen = (id: string) => open === 'all' || open.includes(id);
  const toggle = (id: string) => {
    const cur = open === 'all' ? allIds : open;
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    setOpen(next); try { localStorage.setItem('pz:tiles', JSON.stringify(next)); } catch { /* privater Modus */ }
  };
  // Favoriten bleiben ein eigener Block oben
  const [favOpen, setFavOpen] = useState(() => { try { return localStorage.getItem('pz:favs-closed') !== '1'; } catch { return true; } });
  const toggleFavs = () => { const n = !favOpen; setFavOpen(n); try { localStorage.setItem('pz:favs-closed', n ? '0' : '1'); } catch { /* privater Modus */ } };
  const [searching, setSearching] = useState(false);
  const [settings, setSettings] = useState(false);
  return (
    <section className="screen" id="s-home">
      <div className="scroll">
        <div className="gutter">
          {/* Kopf: Name und Bild auf einer Fläche, die Suche sitzt an ihrer Unterkante */}
          <div className="hero-banner">
            <div className="hb-card">
              {/* Organische Fläche mit langsam treibenden Formen darin */}
              <svg className="hb-bg" viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true">
                <defs><clipPath id="hb-clip"><path d="M26 18C74 0 150 8 226 5s122 2 128 40c6 36-4 70-9 98-6 30-44 36-96 34-62-2-130 4-192 2C26 178 6 158 4 118S-4 34 26 18z" /></clipPath></defs>
                <path className="hb-shape" d="M26 18C74 0 150 8 226 5s122 2 128 40c6 36-4 70-9 98-6 30-44 36-96 34-62-2-130 4-192 2C26 178 6 158 4 118S-4 34 26 18z" />
                <g clipPath="url(#hb-clip)">
                  <path className="hb-f hb-f1" d="M-40 150C0 96 70 110 120 140s90 60 60 90H-40z" />
                  <path className="hb-f hb-f2" d="M250-30c60 0 120 40 110 100S300 140 260 110 190 40 200 10s20-40 50-40z" />
                  <circle className="hb-f hb-f3" cx="150" cy="30" r="46" />
                </g>
              </svg>
              <button className="icon-btn hb-theme" id="open-settings" onClick={() => setSettings(true)} aria-label={tr('Einstellungen', 'Settings')}>
                <IconGear />
              </button>
              <button className="icon-btn hb-theme hb-find" id="open-search" aria-pressed={searching} onClick={() => { setSearching(!searching); setQ(''); }} aria-label={tr('Spiel suchen', 'Search games')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
              </button>
              <h1 className="wordmark" aria-label="Oina no?"><span className="w1">OINA</span><span className="w2">NO?</span></h1>
              <div className="hb-ill" dangerouslySetInnerHTML={{ __html: heroSvg }} />
            </div>
            {searching && <label className="hb-search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
              <input className="game-search" id="game-search" type="search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Spiel suchen', 'Search games')} aria-label={tr('Spiel suchen', 'Search games')} autoComplete="off" />
            </label>}
          </div>
          <div className="home-body">
            {running.length > 0 && (
              <div className="group">
                <div className="eyebrow">{running.length > 1 ? tr('Laufende Partien', 'Games in progress') : tr('Laufende Partie', 'Game in progress')}</div>
                <div className="resume-list">
                  {running.map(g => (
                    <button key={g.game.id} className="resume" onClick={() => act().resume(g.game.id)}>
                      <span className="t">
                        <b>{shown(g.game.rules.name)}</b>
                        <small>{isCats(g) || isResultOnly(g) ? tr('Mit', 'With') : tr(`Runde ${currentRoundIndex(g) + 1} mit`, `Round ${currentRoundIndex(g) + 1} with`)} {names(seated(g).map(p => p.name))}</small>
                      </span>
                      <span className="go-pill">{tr('Weiter', 'Resume')}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {q.trim() ? (
              <div className="group">
                <div className="list" id="search-results">
                  {GAMES.filter(d => d.family && hit(d.template.name)).map(d => (
                    <button key={d.template.key} className="row tpl" data-game={d.template.key} onClick={() => act().openGame(d.template)}>
                      <GameIcon icon={GAME_ART[d.template.key].icon} tint={d.tint} />
                      <span className="t"><b>{d.template.name}</b></span>
                    </button>
                  ))}
                  {templates.filter(t => hit(t.name)).map(t => <OwnRow key={t.key} t={t} />)}
                  {!GAMES.some(d => d.family && hit(d.template.name)) && !templates.some(t => hit(t.name)) && <div className="row"><span className="t"><small>{tr('Keine Treffer', 'No matches')}</small></span></div>}
                </div>
              </div>
            ) : <>
            {/* Oben: Schnelles Spiel (Zettel ohne Vorlage) und die Favoriten */}
            <Section id="favs" title={tr('Favoriten', 'Favorites')} count={favGames.length + favOwn.length} open={favOpen} onToggle={toggleFavs} grid>
              <button className="fav-tile" id="new-free" onClick={() => act().openSetup()}>
                <GameIcon icon={FREE_ICON} tint={FREE_TINT} /><b>{tr('Schnelles Spiel', 'Quick game')}</b>
              </button>
              {favGames.map(d => (
                <button key={d.template.key} className="fav-tile" data-game={d.template.key} onClick={() => act().openGame(d.template)}>
                  <GameIcon icon={GAME_ART[d.template.key].icon} tint={d.tint} /><b>{d.template.name}</b>
                </button>
              ))}
              {favOwn.map(t => { const ic = ownArt(t.key, t.name, t.params); return (
                <button key={t.key} className="fav-tile" data-own={t.key} onClick={() => act().editTemplate(t)}>
                  <GameIcon icon={ic.icon} tint={ic.tint} /><b>{t.name}</b>
                </button>
              ); })}
            </Section>
            <TileGrid id="game-tiles" isOpen={isOpen} onToggle={toggle} tiles={[
              ...FAMILIES.map((f): TileDef => {
                const fixed = GAMES.filter(d => d.family === f.id), own = templates.filter(t => familyOf(t) === f.id);
                return { id: f.id, suit: SUIT[f.id], title: f.label, count: fixed.length + own.length,
                  icons: fixed.slice(0, 3).map(d => <GameIcon key={d.template.key} icon={GAME_ART[d.template.key].icon} tint={d.tint} />),
                  body: <>{fixed.map(d => <GameRow key={d.template.key} d={d} />)}{own.map(t => <OwnRow key={t.key} t={t} />)}</> };
              }),
              { id: 'own', suit: SUIT.own, title: tr('Eigenes Spiel', 'Own game'), count: templates.length, listId: 'my-games',
                icons: templates.length ? templates.slice(0, 3).map(t => { const ic = ownArt(t.key, t.name, t.params); return <GameIcon key={t.key} icon={ic.icon} tint={ic.tint} />; }) : [<span key="plus" className="plus-ic tile-plus" aria-hidden="true">+</span>],
                body: <>
                  {templates.map(t => <OwnRow key={t.key} t={t} />)}
                  <button className="row tpl new-own" id="new-own" onClick={() => act().openSetup(true)}>
                    <span className="plus-ic" aria-hidden="true">+</span>
                    <span className="t"><b>{tr('Eigenes Spiel erstellen', 'Create your own game')}</b></span>
                  </button>
                </> },
            ]} />
            <TileGrid id="side-tiles" side isOpen={isOpen} onToggle={toggle} tiles={[
              { id: 'series', suit: SUIT.series, title: lives.length > 1 ? tr('Laufende Serien', 'Running series') : tr('Laufende Serie', 'Running series'), count: lives.length, listId: 'live-list',
                icons: lives.length ? lives.slice(0, 2).map(e => <span key={e.id} className="ser-bicon" dangerouslySetInnerHTML={{ __html: bannerHtml(e) }} />) : [<TrophyMark key="t" />],
                body: <>
                  {lives.map((e, i) => <LiveSeries key={e.id} ev={e} first={i === 0} compact />)}
                  {!lives.length && <button className="row" id="series-go" onClick={() => act().openTab('events')}><span className="t"><b>{tr('Keine Serie läuft', 'No series running')}</b></span></button>}
                </> },
              { id: 'tallies', suit: SUIT.tallies, title: tr('Strichlisten', 'Tallies'), count: tallies.length, listId: 'tally-list', icons: [<TallyMarks key="m" n={5} />], body: <TallyRows /> },
            ]} />
            </>}
            <div className="home-links">
              <AppStoreRow />
              <Feedback />
            </div>
            <p className="version">Version {__APP_VERSION__}</p>
          </div>
        </div>
      </div>
      <TabBar active="home" />
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </section>
  );
}

/** Feedback: kurzer Text, dann das Teilen-Menü des Geräts (Nachricht, Mail …). Version und Gerät hängen an. */
/** Web-App auf iPhone oder iPad: Weg zur App im App Store (in der App selbst und anderswo nicht) */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6845351969';
const onIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function AppStoreRow() {
  if (isNative() || !onIos()) return null;
  return (
    <a className="row feedback-row" id="app-store" href={APP_STORE_URL} target="_blank" rel="noopener">
      <span className="t"><b>{tr('Oina no? im App Store', 'Oina no? on the App Store')}</b></span><Chevron />
    </a>
  );
}

function Feedback() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const send = async () => {
    const body = `${text.trim()}\n\nOina no? ${__APP_VERSION__}\n${navigator.userAgent}`;
    try {
      if (!(await shareText(body, tr('Feedback zu Oina no?', 'Feedback on Oina no?')))) { await navigator.clipboard.writeText(body); act().notify(tr('Text kopiert', 'Text copied')); }
      setText(''); setOpen(false);
    } catch { /* Teilen abgebrochen */ }
  };
  return (
    <>
      <button className="row feedback-row" id="feedback" onClick={() => setOpen(true)}>
        <span className="t"><b>{tr('Feedback geben', 'Send feedback')}</b></span><Chevron />
      </button>
      {open && createPortal(
        <>
          <div className="scrim" onClick={() => setOpen(false)} />
          <div className="bsheet" role="dialog" aria-label="Feedback">
            <div className="grab" />
            <div className="sheet-body">
              <h3>Feedback</h3>
              <textarea id="feedback-text" className="fb-text" value={text} rows={5} maxLength={2000} placeholder={tr('Was ist dir aufgefallen?', 'What did you notice?')} onChange={e => setText(e.target.value)} />
              <div className="pad-actions">
                <button className="secondary" onClick={() => setOpen(false)}>{tr('Abbrechen', 'Cancel')}</button>
                <button className="primary" id="feedback-send" disabled={!text.trim()} onClick={send}>{tr('Senden', 'Send')}</button>
              </div>
            </div>
          </div>
        </>, document.body
      )}
    </>
  );
}

function OwnRow({ t }: { t: Template }) {
  const ic = ownArt(t.key, t.name, t.params);
  return (
    <button className="row tpl" data-own={t.key} onClick={() => act().editTemplate(t)}>
      <GameIcon icon={ic.icon} tint={ic.tint} />
      <span className="t"><b>{t.name}</b><small>{t.params?.resultOnly ? (t.params.unit === 'Platz' ? tr('Platz am Ende', 'Place at the end') : tr('Punkte am Ende', 'Points at the end')) : describeTemplate(t)}</small></span>
    </button>
  );
}

/** Spielart eines eigenen Spiels: selbst gewählt oder vom festen Spiel, von dem es kopiert ist */
const familyOf = (t: Template) => t.params?.family ?? (t.params?.base ? gameDef(t.params.base)?.family : undefined);

function GameRow({ d }: { d: GameDef }) {
  return (
    <button className="row tpl" data-game={d.template.key} onClick={() => act().openGame(d.template)}>
      <GameIcon icon={GAME_ART[d.template.key].icon} tint={d.tint} />
      <span className="t"><b>{d.template.name}</b></span>
    </button>
  );
}

/** leichte Schräglage wie hingelegte Karten */
const TILT = [-1.2, 1, .8, -.9];
/** jede Kategorie hat ihre eigene Kartenfarbe */
const SUIT: Record<string, string> = { karten: '♥', wuerfel: '♣', brett: '♠', own: '♦', series: '♥', tallies: '♣' };
const RED = new Set(['♥', '♦']);
type TileDef = { id: string; suit?: string; title: string; count: number; listId?: string; icons: React.ReactNode[]; body: React.ReactNode };
/** Kacheln zu zweit nebeneinander; eine offene Kachel bleibt stehen, ihre Liste geht unter der Reihe auf */
function TileGrid({ id, side, tiles, isOpen, onToggle }: { id: string; side?: boolean; tiles: TileDef[]; isOpen: (id: string) => boolean; onToggle: (id: string) => void }) {
  const rows: TileDef[][] = [];
  tiles.forEach((t, i) => { if (i % 2 === 0) rows.push([t]); else rows[rows.length - 1].push(t); });
  return (
    <div className={'tile-grid' + (side ? ' side' : '')} id={id}>
      {rows.map(row => <Fragment key={row[0].id}>
        {row.map(t => (
          <div key={t.id} className="tile-card" style={{ '--tilt': `${TILT[tiles.indexOf(t) % TILT.length]}deg` } as React.CSSProperties}>
            <button className={'tile-head' + (isOpen(t.id) ? ' on' : '')} id={`grp-${t.id}`} aria-expanded={isOpen(t.id)} onClick={() => onToggle(t.id)}>
              <span className={'grp-count' + (RED.has(t.suit ?? '') ? ' red' : '')} data-suit={t.suit ?? '♦'}>{t.count}</span>
              <span className={'tile-dot' + (RED.has(t.suit ?? '') ? ' red' : '')} aria-hidden="true" />
              <span className="tile-icons" aria-hidden="true">{t.icons}</span>
              <span className="tile-title">{t.title}</span>
            </button>
          </div>
        ))}
        {row.filter(t => isOpen(t.id)).map(t => <div key={t.id} className="list tile-panel" id={t.listId} data-panel={t.id}>{t.body}</div>)}
      </Fragment>)}
    </div>
  );
}
function TrophyMark() {
  return <svg className="tile-trophy" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 14h24v12a12 12 0 0 1-24 0z" fill="#f2cf86" /><rect x="29" y="37" width="6" height="8" fill="#e0b45e" /><rect x="22" y="45" width="20" height="6" rx="3" fill="#e0b45e" /></svg>;
}

/** Aufklappbare Gruppe mit Zahl der Spiele */
function Section({ id, title, count, open, onToggle, listId, grid, children }: { id: string; title: string; count: number; open: boolean; onToggle: (id: string) => void; listId?: string; grid?: boolean; children: React.ReactNode }) {
  return (
    <div className={'group grp' + (open ? ' open' : '')}>
      <button className="grp-head" id={`grp-${id}`} aria-expanded={open} onClick={() => onToggle(id)}>
        <span className="eyebrow">{title}</span>{count > 0 && <span className="grp-count">{count}</span>}
        <svg className="grp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
      </button>
      {open && <div className={grid ? 'fav-grid' : 'list'} id={listId}>{children}</div>}
    </div>
  );
}
