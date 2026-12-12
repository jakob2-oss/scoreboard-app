import { shown, tr } from '../i18n';
import { useMemo, useState } from 'react';
import { act, useApp } from '../store';
import { advanceOf, canReset, champion, createBracket, finished, swapCandidates, groupLetter, groupTable, placeTreeName, placeTrees, plannedRounds, roundName, standings, tierName, winsNeeded, type Bracket, type Match } from '../game/bracket';
import { GAMES } from '../game/games';
import type { GameEvent, Template } from '../model/types';
import { Avatar } from './Avatar';
import { Crown } from './icons';
import { GameIcon } from './GamePage';
import { fmtPerf, iconFor, nameList, playerOf } from './lookup';
import { DEFAULT_POINTS, seriesTable } from '../game/stats';
import { seriesChampScene } from './banners';
import { Diagram } from './Diagrams';
import { GameDetail } from './History';

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Spiele für Turniere: feste Spiele mit Spielart und eigene Spiele */
export const gamesFor = (templates: Template[]): Template[] => [...GAMES.filter(d => d.family).map(d => d.template), ...templates];

/** Turnier anlegen: Teilnehmer, Format (Duelle oder Tische), Paarung (auslosen oder von Hand), Vorschau der ersten Runde */
export function TournamentSetup({ ev }: { ev: GameEvent }) {
  const { players } = useApp();
  const [sel, setSel] = useState<string[]>([]);
  const [format, setFormat] = useState<'duel' | 'tables' | 'groups'>('duel');
  const tables = format === 'tables', groups = format === 'groups';
  const [places, setPlaces] = useState(false);
  const [gCount, setGCount] = useState(2), [gGames, setGGames] = useState(3), [gAdv, setGAdv] = useState(2);
  const [size, setSize] = useState(4), [adv, setAdv] = useState(2), [bestOf, setBestOf] = useState(1);
  const [manual, setManual] = useState(false);
  const [seed, setSeed] = useState(0);
  // Ein Spiel für das ganze Turnier oder freie Wahl je Tisch
  const { templates } = useApp();
  const allGames = gamesFor(templates);
  // Das zuletzt gewählte Standardspiel ist beim nächsten Turnier wieder vorausgewählt
  const remembered = (() => { try { const k = localStorage.getItem('pz:tnGame'); return k && allGames.some(t => t.key === k) ? k : null; } catch { return null; } })();
  const [one, setOne] = useState(!!remembered), [game, setGame0] = useState<string | null>(remembered);
  const setGame = (k: string) => { setGame0(k); try { localStorage.setItem('pz:tnGame', k); } catch { /* egal */ } };
  const order = useMemo(() => (manual ? sel : shuffle(sel)), [sel, manual, seed]);
  const maxGroups = Math.max(1, Math.floor(sel.length / 2)), gc = Math.min(gCount, maxGroups), gSize = Math.ceil(sel.length / gc) || 2;
  const opts = { size: tables ? size : 2, advance: tables ? adv : 1, bestOf: tables ? 1 : bestOf, game: one ? game : null, places: !tables && places,
    groups: groups ? { count: gc, games: gGames, advance: Math.min(gAdv, Math.max(1, Math.floor(sel.length / gc) - 1)) } : null };
  const preview = sel.length >= 2 ? createBracket(order, opts, (() => { let n = 0; return () => 'p' + (++n); })()) : null;
  const tap = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const [name, setName] = useState('');
  /** Neuen Spieler anlegen und gleich als Teilnehmer wählen; bekannte Namen werden nur gewählt */
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    const known = players.find(p => p.name.toLowerCase() === n.toLowerCase());
    const id = known?.id ?? await act().addPlayer(n, false);
    if (id) setSel(s => (s.includes(id) ? s : [...s, id]));
    setName('');
  };
  const stepper = (label: string, v: number, set: (n: number) => void, min: number, max: number, id: string) => (
    <div className="pt-row"><span className="pt-place">{label}</span>
      <button className="pt-btn" aria-label={tr(`${label} weniger`, `${label} fewer`)} disabled={v <= min} onClick={() => set(Math.max(min, v - 1))}>−</button>
      <b className="pt-val" id={id}>{v}</b>
      <button className="pt-btn" aria-label={tr(`${label} mehr`, `${label} more`)} disabled={v >= max} onClick={() => set(Math.min(max, v + 1))}>+</button></div>
  );
  return (
    <div className="tn-setup" id="tn-setup">
      <div className="group"><div className="eyebrow">{tr('Teilnehmer', 'Players')}</div>
        {players.length > 0 && <div className="chips">{players.map(p => <button key={p.id} className="chip" aria-pressed={sel.includes(p.id)} onClick={() => tap(p.id)}>{manual && sel.includes(p.id) ? `${sel.indexOf(p.id) + 1}. ` : ''}{p.name}</button>)}</div>}
        <form className="add-row" onSubmit={add}>
          <input id="tn-add-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
          <button type="submit" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
        </form>
      </div>
      <div className="seg" role="group" aria-label={tr('Format', 'Format')}>
        <button id="tn-duel" aria-pressed={format === 'duel'} onClick={() => setFormat('duel')}>{tr('Duelle', 'Duels')}</button>
        <button id="tn-tables" aria-pressed={tables} onClick={() => setFormat('tables')}>{tr('Tische', 'Tables')}</button>
        <button id="tn-groups" aria-pressed={groups} onClick={() => setFormat('groups')}>{tr('Gruppenphase', 'Group stage')}</button>
      </div>
      <Diagram kind={format} id="tn-diagram" places={!tables && places} />
      {groups && <div className="card ser-points">
        {stepper(tr('Gruppen', 'Groups'), gc, setGCount, 1, Math.max(1, maxGroups), 'tn-gcount')}
        {stepper(tr('Partien je Gruppe', 'Games per group'), gGames, setGGames, 1, 9, 'tn-ggames')}
        {stepper(tr('Kommen weiter', 'Advance'), opts.groups!.advance, setGAdv, 1, Math.max(1, gSize - 1), 'tn-gadv')}
      </div>}
      {tables
        ? <div className="card ser-points">{stepper(tr('Am Tisch', 'Per table'), size, n => { setSize(n); setAdv(a => Math.min(a, n - 1)); }, 3, 8, 'tn-size')}{stepper(tr('Kommen weiter', 'Advance'), adv, setAdv, 1, size - 1, 'tn-adv')}</div>
        : <div className="seg" role="group" aria-label="Best of">
          {[1, 3, 5].map(n => <button key={n} id={`tn-bo-${n}`} aria-pressed={bestOf === n} onClick={() => setBestOf(n)}>{n === 1 ? tr('Eine Partie', 'One game') : `Best of ${n}`}</button>)}
        </div>}
      {!tables && <label className="switch-row tn-places">
        <input type="checkbox" id="tn-places" checked={places} onChange={e => setPlaces(e.target.checked)} />
        <span className="t"><b>{tr('Alle Plätze ausspielen', 'Play out all places')}</b></span>
      </label>}
      <div className="seg" role="group" aria-label={tr('Spiel', 'Game')}>
        <button id="tn-free" aria-pressed={!one} onClick={() => { setOne(false); try { localStorage.removeItem('pz:tnGame'); } catch { /* egal */ } }}>{tr('Freie Wahl', 'Free choice')}</button>
        <button id="tn-one" aria-pressed={one} onClick={() => setOne(true)}>{tr('Standardspiel', 'Default game')}</button>
      </div>
      {one && <div className="tn-games" id="tn-one-games">
        {allGames.map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
          <button key={t.key} className="tn-game" aria-pressed={game === t.key} onClick={() => setGame(t.key)}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
        ); })}
      </div>}
      <div className="seg" role="group" aria-label={tr('Paarung', 'Pairing')}>
        <button id="tn-draw" aria-pressed={!manual} onClick={() => setManual(false)}>{tr('Auslosen', 'Random draw')}</button>
        <button id="tn-manual" aria-pressed={manual} onClick={() => setManual(true)}>{tr('Von Hand', 'Manual')}</button>
      </div>
      {preview && <div className="group"><div className="eyebrow">{roundName(preview, 0, sel.length)}</div>
        <div className="tn-preview">
          {preview.rounds[0].matches.map((m, i) => <div key={i} className="tn-pre">{m.group ? <><small>{tr(`Gruppe ${groupLetter(i)}`, `Group ${groupLetter(i)}`)}</small>{nameList(m.players.map(id => playerOf(players, id).name))}</> : m.bye ? <>{playerOf(players, m.players[0]).name}<small>{tr('Freilos', 'Bye')}</small></> : nameList(m.players.map(id => playerOf(players, id).name))}</div>)}
        </div>
        {!manual && <button className="text-btn" id="tn-shuffle" onClick={() => setSeed(x => x + 1)}>{tr('Neu mischen', 'Shuffle again')}</button>}
      </div>}
      <button className="primary" id="tn-start" disabled={sel.length < 2 || (one && !game)} onClick={() => act().bracketCreate(ev.id, order, opts)}>{tr('Turnier starten', 'Start tournament')}</button>
    </div>
  );
}

/** Turnierbaum: Runden nebeneinander, Tische mit Spielern und Siegen; offene Tische lassen sich spielen oder von Hand entscheiden */
export function TournamentView({ ev, trophy = true }: { ev: GameEvent; trophy?: boolean }) {
  const { players, history } = useApp();
  const b = ev.bracket!;
  const [open, setOpen0] = useState<string | null>(null), [game, setGame] = useState<string | null>(null);
  // Entschiedener Tisch mit genau einer gespielten Partie: direkt die Partie zeigen
  const setOpen = setOpen0;
  const shownGame = game ? history.find(h => h.id === game) : undefined;
  const total = b.rounds[0].matches.reduce((a, m) => a + m.players.length, 0);
  const trees = placeTrees(b);
  const planTables = (n: number) => (n < 2 ? 0 : n <= b.size ? 1 : Math.ceil(n / b.size));
  const champ = champion(b), m = open ? b.rounds.flatMap(r => r.matches).find(x => x.id === open) : undefined;
  return (
    <>
      {champ && <div className="ser-champ-card" id="tn-champ">
        {trophy && <div className="ser-trophy" dangerouslySetInnerHTML={{ __html: seriesChampScene({ name: playerOf(players, champ).name, color: playerOf(players, champ).color }, tr('TURNIERSIEG', 'CHAMPION')) }} />}
        <div className="ser-champ">{playerOf(players, champ).name}{tr(' gewinnt das Turnier', ' wins the tournament')}</div>
      </div>}
      <div className="tn-tree" id="tn-tree">
        {b.rounds.map((r, ri) => {
          const main = r.matches.filter(x => (x.tier ?? 1) === 1);
          if (!main.length && champ) return null;
          return (
            <div key={ri} className="tn-round">
              <div className="eyebrow">{roundName(b, ri, total)}</div>
              <div className="tn-stack">
                {/* Hauptbaum noch nicht so weit, die Platzspiele schon: leere Plätze für ihn */}
                {!main.length && Array.from({ length: planTables(plannedRounds(b, total)[ri] ?? 0) }, (_, i) => <div key={'e' + i} className="tn-match tn-empty" aria-hidden="true"><span /><span /></div>)}
                {main.map((x, i) => <MatchCard key={x.id} b={b} m={x} label={x.group ? tr(`Gruppe ${groupLetter(i)}`, `Group ${groupLetter(i)}`) : undefined} onOpen={() => setOpen(x.id)} />)}
              </div>
            </div>
          );
        })}
        {plannedRounds(b, total).slice(b.rounds.length).map((n, k) => {
          const ri = b.rounds.length + k, tables = planTables(n);
          return (
            <div key={'plan' + ri} className="tn-round plan">
              <div className="eyebrow">{roundName(b, ri, total)}</div>
              <div className="tn-stack">{Array.from({ length: tables }, (_, i) => <div key={i} className="tn-match tn-empty" aria-hidden="true"><span /><span /></div>)}</div>
            </div>
          );
        })}
      </div>
      {trees.length > 0 && <div className="group tn-places" id="tn-places">
        <div className="eyebrow">{tr('Platzierungsspiele', 'Placement matches')}</div>
        {trees.map(t => (
          <div key={t.lo} className="tn-pl">
            <div className="tn-pl-title">{placeTreeName(t)}</div>
            <div className="tn-tree tn-ptree">
              {t.cols.map(c => (
                <div key={c.ri} className="tn-pcol"><div className="tn-stack">
                  {c.matches.map(x => { const nm = tierName(b.rounds[c.ri], x); return <MatchCard key={x.id} b={b} m={x} label={nm && nm !== placeTreeName(t) ? nm : undefined} onOpen={() => setOpen(x.id)} />; })}
                </div></div>
              ))}
              {/* Noch kommende Runden dieses Bereichs: jeder spielt weiter, bis alle Plätze feststehen */}
              {b.size === 2 && Array.from({ length: Math.max(0, Math.ceil(Math.log2(t.hi - t.lo + 1)) - t.cols.length) }, (_, k) => (
                <div key={'p' + k} className="tn-pcol plan"><div className="tn-stack">
                  {Array.from({ length: Math.floor((t.hi - t.lo + 1) / 2) }, (_, i) => <div key={i} className="tn-match tn-empty" aria-hidden="true"><span /><span /></div>)}
                </div></div>
              ))}
            </div>
          </div>
        ))}
      </div>}
      {shownGame && <GameDetail h={shownGame} onClose={() => setGame(null)} />}
      {m && <MatchSheet ev={ev} b={b} m={m} onGame={id => { setOpen0(null); setGame(id); }} title={m.group ? tr(`Gruppe ${groupLetter(b.rounds[0].matches.indexOf(m))}`, `Group ${groupLetter(b.rounds[0].matches.indexOf(m))}`) : tierName(b.rounds.find(r => r.matches.includes(m))!, m) ?? roundName(b, b.rounds.findIndex(r => r.matches.includes(m)), total)} onClose={() => setOpen0(null)} />}
    </>
  );
}

function MatchCard({ b, m, label, onOpen }: { b: Bracket; m: Match; label?: string; onOpen: () => void }) {
  const { players, game, parked } = useApp();
  const playable = !m.winners && !m.bye, swap = m.bye && swapCandidates(b, m.id).length > 0;
  // Läuft für diesen Tisch eine Partie, führt der Tisch direkt dorthin zurück
  const running = playable ? [game, ...parked].find(x => x?.game.matchId === m.id) : undefined;
  // In der Gruppe stehen die Spieler nach ihrer Platzsumme, sobald gespielt wurde
  const list = m.group && m.games.length ? groupTable(m) : m.players;
  return (
    <button className={'tn-match' + (m.winners ? ' done' : '') + (m.bye ? ' bye' : '') + (m.group ? ' grp' : '')} onClick={() => (running ? act().resume(running.game.id) : onOpen())} disabled={m.bye && !swap} aria-label={label ?? m.players.map(id => playerOf(players, id).name).join(tr(' gegen ', ' vs. '))}>
      {label && <small className="tn-gname">{label}</small>}
      {list.map(id => {
        const p = playerOf(players, id), won = !!m.winners?.includes(id);
        return (
          <span key={id} className={'tn-p' + (won ? ' won' : m.winners ? ' out' : '')}>
            <Avatar p={p} /><span className="nm">{p.name}</span>
            {!m.group && b.bestOf > 1 && m.players.length === 2 && <b className="num">{m.wins[id] ?? 0}</b>}
            {m.group && m.games.length > 0 && <b className="num">{m.pts?.[id] ?? 0}</b>}
          </span>
        );
      })}
      {m.bye && <small className="tn-bye">{tr('Freilos', 'Bye')}</small>}
      {running && <small className="tn-go tn-live">{tr('Weiter', 'Resume')}</small>}
      {playable && !running && <small className="tn-go">{m.group ? tr(`Partie ${m.games.length + 1} von ${b.groups!.games}`, `Game ${m.games.length + 1} of ${b.groups!.games}`) : tr('Spielen', 'Play')}</small>}
    </button>
  );
}

/** Ein Tisch: Spiel wählen und starten, oder Sieger von Hand eintragen */
function MatchSheet({ ev, b, m, title, onClose, onGame }: { ev: GameEvent; b: Bracket; m: Match; title: string; onClose: () => void; onGame: (id: string) => void }) {
  const { players, templates, history } = useApp();
  const played = m.games.map(id => history.find(h => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
  const need = advanceOf(b, m);
  const [win, setWin] = useState<string[]>(m.winners ?? []);
  const fixedGame = b.game ? gamesFor(templates).find(t => t.key === b.game) : undefined;
  const [more, setMore] = useState(!fixedGame);
  const others: Template[] = gamesFor(templates).filter(t => t.key !== fixedGame?.key && t.players.min <= m.players.length && t.players.max >= m.players.length);
  const cands = swapCandidates(b, m.id), [swapOpen, setSwapOpen] = useState(false), [pick, setPick] = useState<string | null>(m.players.length === 1 ? m.players[0] : null);
  const tap = (id: string) => setWin(w => (w.includes(id) ? w.filter(x => x !== id) : [...w, id].slice(-need)));
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tn-match" role="dialog" aria-label={title}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{title}</h3>
          <div className="eyebrow">{nameList(m.players.map(id => playerOf(players, id).name))}{m.group ? tr(`, Partie ${Math.min(m.games.length + 1, b.groups!.games)} von ${b.groups!.games}`, `, game ${Math.min(m.games.length + 1, b.groups!.games)} of ${b.groups!.games}`) : ''}{!m.group && b.bestOf > 1 && m.players.length === 2 ? tr(`, Best of ${b.bestOf}, ${winsNeeded(b)} Siege nötig`, `, best of ${b.bestOf}, ${winsNeeded(b)} wins needed`) : ''}</div>
          {played.length > 0 && <div className="list tn-played" id="tn-played">
            {played.map(h => { const ic = iconFor(h.key, h.name); return (
              <button key={h.id} className="row ser-game" onClick={() => onGame(h.id)}>
                <GameIcon icon={ic.icon} tint={ic.tint} /><span className="t"><b>{h.name}</b></span>
                <span className="win-stack">{h.results.filter(r => r.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
              </button>
            ); })}
          </div>}
          {!m.winners && fixedGame && <button className="primary tn-play" id="tn-play-default" onClick={() => { onClose(); act().bracketPlay(ev.id, m.id, fixedGame); }}>{tr(`${shown(fixedGame.name)} spielen`, `Play ${shown(fixedGame.name)}`)}</button>}
          {!m.winners && fixedGame && !more && <button className="text-btn" id="tn-other-game" onClick={() => setMore(true)}>{tr('Anderes Spiel', 'Other game')}</button>}
          {!m.winners && more && <div className="tn-games">
            {others.map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
              <button key={t.key} className="tn-game" onClick={() => { onClose(); act().bracketPlay(ev.id, m.id, t); }}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
            ); })}
          </div>}
          {!m.winners && !m.bye && <>
            <div className="eyebrow">{need > 1 ? tr(`Die ${need} Besten von Hand`, `Pick the top ${need} by hand`) : tr('Sieger von Hand', 'Pick the winner by hand')}</div>
            <div className="chips">{m.players.map(id => <button key={id} className="chip" aria-pressed={win.includes(id)} onClick={() => tap(id)}>{playerOf(players, id).name}</button>)}</div>
            <div className="pad-actions"><button className="secondary" id="tn-set" disabled={win.length !== need} onClick={() => { act().bracketWinners(ev.id, m.id, win); onClose(); }}>{tr('Eintragen', 'Enter')}</button></div>
          </>}
          {cands.length > 0 && !swapOpen && !m.bye && <button className="text-btn" id="tn-swap" onClick={() => setSwapOpen(true)}>{tr('Paarung ändern', 'Change pairing')}</button>}
          {cands.length > 0 && (swapOpen || m.bye) && <div id="tn-swap-box">
            {m.players.length > 1 && <>
              <div className="eyebrow">{tr('Wer tauscht', 'Who swaps')}</div>
              <div className="chips" id="tn-swap-from">{m.players.map(id => <button key={id} className="chip" aria-pressed={pick === id} onClick={() => setPick(id)}>{playerOf(players, id).name}</button>)}</div>
            </>}
            <div className="eyebrow">{m.bye ? tr('Freilos geben an', 'Give the bye to') : tr('Tauschen mit', 'Swap with')}</div>
            <div className="chips" id="tn-swap-to">{cands.map(id => <button key={id} className="chip" disabled={!pick} onClick={() => { act().bracketSwap(ev.id, m.id, pick!, id); onClose(); }}>{playerOf(players, id).name}</button>)}</div>
          </div>}
          {(m.winners || m.games.length > 0) && canReset(b, m.id) && <div className="menu-list hist-del">
            <button className="warn" id="tn-reset" onClick={() => act().bracketReset(ev.id, m.id)}>{tr('Ergebnis zurücknehmen', 'Undo result')}</button>
          </div>}
        </div>
      </div>
    </>
  );
}

/** Standardspiel eines laufenden Turniers ändern (Einstellungen); nochmal antippen hebt es auf */
export function DefaultGamePicker({ ev }: { ev: GameEvent }) {
  const { templates } = useApp();
  const b = ev.bracket; if (!b) return null;
  return (
    <div className="tn-games" id="tn-default-games">
      {gamesFor(templates).map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
        <button key={t.key} className="tn-game" aria-pressed={b.game === t.key} onClick={() => act().bracketGame(ev.id, b.game === t.key ? null : t.key)}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
      ); })}
    </div>
  );
}

/** Abgeschlossenes Turnier: Endstand mit erreichter Runde und gewonnenen Partien */
export function TournamentStandings({ ev }: { ev: GameEvent }) {
  const { players, history } = useApp();
  // Leistung über alle Turnierpartien (wie in der Serie); bei Ergebnissen von Hand bleibt sie leer
  const perf = Object.fromEntries(seriesTable(history.filter(h => h.eventId === ev.id), DEFAULT_POINTS, 'perf').map(r => [r.playerId, r]));
  const b = ev.bracket; if (!b || !finished(b)) return null;
  const total = b.rounds[0].matches.reduce((a, m) => a + m.players.length, 0);
  const st = standings(b);
  return (
    <div className="group"><div className="eyebrow">{tr('Endstand', 'Final standings')}</div>
      <div className="podium ser-table" id="tn-standings">
        {st.map(x => {
          const p = playerOf(players, x.playerId);
          return (
            <button key={x.playerId} className={'prow' + (x.place === 1 ? ' win' : '')} onClick={() => act().openProfile(x.playerId)}>
              <span className="place">{x.place}</span><Avatar p={p} />
              <span className="nm">{p.name}<small>{roundName(b, x.reach, total)}</small></span>
              {x.place === 1 && <Crown />}{perf[x.playerId]?.played > 0 && <span className="pts">{fmtPerf(perf[x.playerId].perf)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Format eines laufenden Turniers: gilt für offene Tische und die nächsten Runden */
export function FormatEditor({ ev }: { ev: GameEvent }) {
  const b = ev.bracket; if (!b) return null;
  const a = act(), set = (p: Parameters<typeof a.bracketFormat>[1]) => a.bracketFormat(ev.id, p);
  const groupOpen = !!b.groups && b.rounds.length === 1;
  const row = (label: string, v: number, min: number, max: number, id: string, on: (n: number) => void) => (
    <div className="pt-row"><span className="pt-place">{label}</span>
      <button className="pt-btn" aria-label={tr(`${label} weniger`, `${label} fewer`)} disabled={v <= min} onClick={() => on(v - 1)}>−</button>
      <b className="pt-val" id={id}>{v}</b>
      <button className="pt-btn" aria-label={tr(`${label} mehr`, `${label} more`)} disabled={v >= max} onClick={() => on(v + 1)}>+</button></div>
  );
  if (champion(b)) return null;
  return (
    <div className="group"><div className="eyebrow">{tr('Format', 'Format')}</div>
      <div className="card ser-points" id="tn-format">
        {groupOpen && row(tr('Partien je Gruppe', 'Games per group'), b.groups!.games, 1, 9, 'tnf-ggames', n => set({ groupGames: n }))}
        {groupOpen && row(tr('Kommen weiter', 'Advance'), b.groups!.advance, 1, Math.max(1, Math.min(...b.rounds[0].matches.map(m => m.players.length)) - 1), 'tnf-gadv', n => set({ groupAdvance: n }))}
        {row(tr('Am Tisch', 'Per table'), b.size, 2, 8, 'tnf-size', n => set({ size: n }))}
        {b.size > 2 && row(tr('Kommen weiter', 'Advance'), b.advance, 1, b.size - 1, 'tnf-adv', n => set({ advance: n }))}
      </div>
      {b.size === 2 && <div className="seg" role="group" aria-label="Best of">
        {[1, 3, 5].map(n => <button key={n} id={`tnf-bo-${n}`} aria-pressed={b.bestOf === n} onClick={() => set({ bestOf: n })}>{n === 1 ? tr('Eine Partie', 'One game') : `Best of ${n}`}</button>)}
      </div>}
    </div>
  );
}
