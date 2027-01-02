import { shown, tr } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PickCards } from './PlayerSelect';
import { act, useApp, useSeriesHistory } from '../store';
import { makeTeams, type BracketTeam } from '../game/bracket';
import { advanceOf, canCorrect, canReset, groupGames, groupPlayed, pairDone, resetImpact, resetLoses, champion, createBracket, finished, swapCandidates, groupLetter, groupTable, placeTreeName, placeTrees, plannedPlaceRanges, plannedRounds, roundName, standings, tierName, winsNeeded, type Bracket, type BracketOpts, type Match } from '../game/bracket';
import { GAMES } from '../game/games';
import type { GameEvent, Template } from '../model/types';
import { Avatar } from './Avatar';
import { Crown } from './icons';
import { GameIcon } from './GamePage';
import { fmtPerf, iconFor, nameList, playerOf, registerTeams } from './lookup';
import { DEFAULT_POINTS, seriesTable } from '../game/stats';
import { Diagram } from './Diagrams';
import { GameDetail } from './History';
import { BracketLoss } from './BracketLoss';

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Spiele für Turniere: feste Spiele mit Spielart und eigene Spiele */
export const gamesFor = (templates: Template[]): Template[] => [...GAMES.filter(d => d.family).map(d => d.template), ...templates];

/** Spielwahl, kurz: die meistgespielten passenden Spiele, der Rest hinter „Alle Spiele“ */
export function GameChoice({ id, list, on, onPick, lead, top = 5 }: { id?: string; list: Template[]; on?: string | null; onPick: (t: Template) => void; lead?: React.ReactNode; top?: number }) {
  const { history } = useApp();
  const [all, setAll] = useState(false);
  const plays = new Map<string, number>();
  for (const h of history) plays.set(h.key, (plays.get(h.key) ?? 0) + 1);
  const ranked = [...list].sort((a, b) => (plays.get(b.key) ?? 0) - (plays.get(a.key) ?? 0));
  const first = ranked.slice(0, top), shownList = all || list.length <= top + 1 ? ranked : [...first, ...ranked.filter(t => t.key === on && !first.includes(t))];
  return (
    <div className="tn-games" id={id}>
      {lead}
      {shownList.map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
        <button key={t.key} className="tn-game" aria-pressed={on === undefined ? undefined : on === t.key} onClick={() => onPick(t)}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
      ); })}
      {shownList.length < list.length && <button className="tn-game tn-all" onClick={() => setAll(true)}><span className="tn-any" aria-hidden="true">+{list.length - shownList.length}</span><span>{tr('Alle Spiele', 'All games')}</span></button>}
    </div>
  );
}

/** Zuletzt in dieser Serie gespieltes Spiel, das zur Spielerzahl passt: gleich wieder anbieten */
export function lastGameOf(history: { eventId?: string | null; key: string }[], eventId: string, list: Template[], fits: (t: Template) => boolean): Template | undefined {
  for (const h of history) {
    if (h.eventId !== eventId) continue;
    const t = list.find(x => x.key === h.key);
    if (t && fits(t)) return t;
  }
  return undefined;
}

/** Turnier anlegen: Teilnehmer, Format, Spiel, Einteilung (ausgelost oder von Hand im Blatt), Vorschau der ersten Runde */
export function TournamentSetup({ ev }: { ev: GameEvent }) {
  const { players } = useApp();
  const [sel, setSel] = useState<string[]>(() => (ev.members ?? []).filter(id => players.some(p => p.id === id)));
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
  return (
    <div className="tn-setup" id="tn-setup">
      <div className="group"><div className="eyebrow">{tr('Teilnehmer', 'Players')}</div>
        <PickCards selected={sel} onToggle={tap} />
        <form className="add-row" onSubmit={add}>
          <input id="tn-add-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
          <button type="submit" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
        </form>
      </div>
      <TournamentPlan sel={sel} onStart={(order, o) => act().bracketCreate(ev.id, order, o)} />
    </div>
  );
}

/** Spielweise und Auslosung für die gewählten Teilnehmer; Start legt den Baum an */
export function TournamentPlan({ sel: people, onStart }: { sel: string[]; onStart: (order: string[], o: BracketOpts) => void }) {
  const { players } = useApp();
  // Als Teams antreten: Teams aus den gewählten Spielern, ausgelost oder von Hand eingeteilt
  const [teamsOn, setTeamsOn] = useState(false), [tSize, setTSize] = useState(2), [tSeed, setTSeed] = useState(0);
  const [tFixed, setTFixed] = useState<{ key: string; teams: string[][] } | null>(null), [tArrange, setTArrange] = useState(false);
  const tPrefix = useMemo(() => 'team-' + Math.random().toString(36).slice(2, 8) + '-', []);
  const tKey = [people.join(), tSize].join('|');
  const tGroups = useMemo(() => {
    if (tFixed?.key === tKey) return tFixed.teams;
    return makeTeams(tSeed ? shuffle(people) : people, tSize, id => id, () => '', i => String(i)).map(t => t.members);
  }, [people, tSize, tSeed, tFixed, tKey]);
  const teams: BracketTeam[] | null = teamsOn && people.length >= 2 ? tGroups.filter(g => g.length).map((g, i) => {
    const nm = g.map(id => playerOf(players, id).name);
    return { id: tPrefix + i, members: g, name: nm.length < 2 ? nm.join('') : nm.slice(0, -1).join(', ') + ' & ' + nm[nm.length - 1], color: playerOf(players, g[0]).color };
  }) : null;
  if (teams) registerTeams(teams);
  const sel = teams ? teams.map(t => t.id) : people;
  const [format, setFormat] = useState<'duel' | 'tables' | 'groups'>('duel');
  const tables = format === 'tables', groups = format === 'groups';
  const [places, setPlaces] = useState(false);
  const [gCount, setGCount] = useState(2), [gGames, setGGames] = useState(3), [gAdv, setGAdv] = useState(2), [duels, setDuels] = useState(false);
  const [size, setSize] = useState(4), [adv, setAdv] = useState(2), [bestOf, setBestOf] = useState(1);
  const [seed, setSeed] = useState(0);
  // Ein Spiel für das ganze Turnier oder jedes Mal neu wählen
  const { templates } = useApp();
  const allGames = gamesFor(templates);
  // Das zuletzt gewählte Standardspiel ist beim nächsten Turnier wieder vorausgewählt
  const remembered = (() => { try { const k = localStorage.getItem('pz:tnGame'); return k && allGames.some(t => t.key === k) ? k : null; } catch { return null; } })();
  const [game, setGame0] = useState<string | null>(remembered);
  const setGame = (k: string | null) => { setGame0(k); try { if (k) localStorage.setItem('pz:tnGame', k); else localStorage.removeItem('pz:tnGame'); } catch { /* egal */ } };
  const order = useMemo(() => shuffle(sel), [sel, seed]);
  const maxGroups = Math.max(1, Math.floor(sel.length / 2)), gc = Math.min(gCount, maxGroups), gSize = Math.ceil(sel.length / gc) || 2;
  const opts = { size: tables ? size : 2, advance: tables ? adv : 1, bestOf: tables ? 1 : bestOf, game, places: !tables && places,
    groups: groups ? { count: gc, games: gGames, advance: Math.min(gAdv, Math.max(1, Math.floor(sel.length / gc) - 1)), duels } : null };
  // Von Hand eingeteilt: gilt, solange Teilnehmer und Format gleich bleiben
  const key = [sel.join(), format, size, gc].join('|');
  const [fixed, setFixed] = useState<{ key: string; tables: string[][] } | null>(null), [arrange, setArrange] = useState(false);
  const own = fixed?.key === key ? fixed.tables : null;
  const pid = (() => { let n = 0; return () => 'p' + (++n); })();
  const preview = sel.length >= 2 ? createBracket(order, { ...opts, fixed: own }, pid) : null;
  const stepper = (label: string, v: number, set: (n: number) => void, min: number, max: number, id: string) => (
    <div className="pt-row"><span className="pt-place">{label}</span>
      <button className="pt-btn" aria-label={tr(`${label} weniger`, `${label} fewer`)} disabled={v <= min} onClick={() => set(Math.max(min, v - 1))}>−</button>
      <b className="pt-val" id={id}>{v}</b>
      <button className="pt-btn" aria-label={tr(`${label} mehr`, `${label} more`)} disabled={v >= max} onClick={() => set(Math.min(max, v + 1))}>+</button></div>
  );
  const label = (m: Match, i: number) => (m.group ? tr(`Gruppe ${groupLetter(i)}`, `Group ${groupLetter(i)}`) : tr(`Tisch ${i + 1}`, `Table ${i + 1}`));
  return (
    <div className="tn-plan" id="tn-plan">
      <label className="switch-row tn-teams">
        <input type="checkbox" id="tn-teams" checked={teamsOn} disabled={people.length < 4 && !teamsOn} onChange={e => setTeamsOn(e.target.checked)} />
        <span className="t"><b>{tr('Als Teams antreten', 'Play as teams')}</b></span>
      </label>
      {teams && <div className="group">
        <div className="card ser-points">{stepper(tr('Pro Team', 'Per team'), tSize, n => { setTSize(n); setTFixed(null); }, 2, Math.max(2, Math.floor(people.length / 2)), 'tn-tsize')}</div>
        <div className="tn-preview" id="tn-team-list">{teams.map(t => <div key={t.id} className="tn-pre">{t.name}</div>)}</div>
        <div className="tn-pre-actions">
          <button className="text-btn" id="tn-team-shuffle" onClick={() => { setTFixed(null); setTSeed(x => x + 1); }}>{tr('Neu mischen', 'Shuffle')}</button>
          <button className="text-btn" id="tn-team-arrange" onClick={() => setTArrange(true)}>{tr('Von Hand einteilen', 'Arrange by hand')}</button>
        </div>
        {tArrange && <Arrange start={tGroups} cap={99} min={1} label={i => `Team ${i + 1}`} onClose={() => setTArrange(false)}
          onDone={t => { setTFixed({ key: tKey, teams: t }); setTArrange(false); }} />}
      </div>}
      <div className="eyebrow">{tr('Spielweise', 'Format')}</div>
      <div className="seg" role="group" aria-label={tr('Format', 'Format')}>
        <button id="tn-duel" aria-pressed={format === 'duel'} onClick={() => setFormat('duel')}>{tr('Duelle', 'Duels')}</button>
        <button id="tn-tables" aria-pressed={tables} onClick={() => setFormat('tables')}>{tr('Tische', 'Tables')}</button>
        <button id="tn-groups" aria-pressed={groups} onClick={() => setFormat('groups')}>{tr('Gruppenphase', 'Group stage')}</button>
      </div>
      <Diagram kind={format} id="tn-diagram" places={!tables && places} />
      {groups && <div className="seg" role="group" aria-label={tr('In der Gruppe', 'In the group')}>
        <button id="tn-gtable" aria-pressed={!duels} onClick={() => setDuels(false)}>{tr('Alle an einem Tisch', 'All at one table')}</button>
        <button id="tn-gduels" aria-pressed={duels} onClick={() => setDuels(true)}>{tr('Jeder gegen jeden', 'Round robin')}</button>
      </div>}
      {groups && <div className="card ser-points">
        {stepper(tr('Gruppen', 'Groups'), gc, setGCount, 1, Math.max(1, maxGroups), 'tn-gcount')}
        {!duels && stepper(tr('Partien je Gruppe', 'Games per group'), gGames, setGGames, 1, 9, 'tn-ggames')}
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
      <div className="group"><div className="eyebrow">{tr('Spiel', 'Game')}</div>
        <GameChoice id="tn-one-games" list={allGames} on={game} onPick={t => setGame(t.key)}
          lead={<button className="tn-game tn-free" id="tn-free" aria-pressed={!game} onClick={() => setGame(null)}><span className="tn-any" aria-hidden="true">?</span><span>{tr('Jedes Mal wählen', 'Choose each time')}</span></button>} />
      </div>
      {preview && <div className="group"><div className="eyebrow">{roundName(preview, 0, sel.length)}</div>
        <div className="tn-preview">
          {preview.rounds[0].matches.map((m, i) => <div key={i} className="tn-pre">{m.group ? <><small>{tr(`Gruppe ${groupLetter(i)}`, `Group ${groupLetter(i)}`)}</small>{nameList(m.players.map(id => playerOf(players, id).name))}</> : m.bye ? <>{playerOf(players, m.players[0]).name}<small>{tr('Freilos', 'Bye')}</small></> : nameList(m.players.map(id => playerOf(players, id).name))}</div>)}
        </div>
        <div className="tn-pre-actions">
          <button className="text-btn" id="tn-shuffle" onClick={() => { setFixed(null); setSeed(x => x + 1); }}>{tr('Neu auslosen', 'Draw again')}</button>
          <button className="text-btn" id="tn-arrange" onClick={() => setArrange(true)}>{tr('Von Hand einteilen', 'Arrange by hand')}</button>
        </div>
      </div>}
      {arrange && <Arrange start={own ?? createBracket(sel, { ...opts, fixed: null }, pid).rounds[0].matches.map(m => m.players)} cap={groups ? 99 : tables ? size : 2}
        label={i => label({ group: groups } as Match, i)} onClose={() => setArrange(false)} onDone={t => { setFixed({ key, tables: t }); setArrange(false); }} min={groups ? 2 : 1} />}
      <button className="primary" id="tn-start" disabled={sel.length < 2} onClick={() => onStart(order, { ...opts, fixed: own, teams })}>{tr('Turnier starten', 'Start tournament')}</button>
    </div>
  );
}

/** Einteilung von Hand: je Spieler die Gruppe oder den Tisch antippen */
function Arrange({ start, cap, min, label, onClose, onDone }: { start: string[][]; cap: number; min: number; label: (i: number) => string; onClose: () => void; onDone: (t: string[][]) => void }) {
  const { players } = useApp();
  const [t, setT] = useState(start);
  const ids = start.flat(), at = (id: string) => t.findIndex(g => g.includes(id));
  const move = (id: string, k: number) => setT(cur => cur.map((g, i) => (i === k ? [...g.filter(x => x !== id), id] : g.filter(x => x !== id))));
  const short = (i: number) => (label(0).startsWith(tr('Gruppe', 'Group')) ? groupLetter(i) : String(i + 1));
  const ok = t.every(g => !g.length || g.length >= min) && t.some(g => g.length >= 2);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tn-arrange-sheet" role="dialog" aria-label={tr('Einteilen', 'Arrange')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Einteilen', 'Arrange')}</h3>
          <div className="list tn-arr">
            {ids.map(id => { const p = playerOf(players, id); return (
              <div key={id} className="row tn-arr-row"><Avatar p={p} /><span className="t"><b>{p.name}</b></span>
                <span className="tn-arr-chips">{t.map((g, k) => <button key={k} className="chip" aria-label={`${p.name}: ${label(k)}`} aria-pressed={at(id) === k} disabled={at(id) !== k && g.length >= cap} onClick={() => move(id, k)}>{short(k)}</button>)}</span>
              </div>
            ); })}
          </div>
          <div className="pad-actions"><button className="primary" id="tn-arrange-done" disabled={!ok} onClick={() => onDone(t.filter(g => g.length))}>{tr('Übernehmen', 'Apply')}</button></div>
        </div>
      </div>
    </>
  );
}

/** Turnierbaum: Runden nebeneinander, Tische mit Spielern und Siegen; offene Tische lassen sich spielen oder von Hand entscheiden */
export function TournamentView({ ev }: { ev: GameEvent }) {
  const history = useSeriesHistory();
  const tree = useRef<HTMLDivElement>(null);
  // Der Baum steht auf der Runde, in der gerade gespielt wird
  const cur = ev.bracket ? Math.max(0, ev.bracket.rounds.findIndex(r => r.matches.some(x => !x.winners && !x.bye))) : 0;
  useEffect(() => {
    const el = tree.current, col = el?.querySelectorAll<HTMLElement>('.tn-round')[cur];
    if (el && col) el.scrollLeft = Math.max(0, col.offsetLeft - el.offsetLeft - 16);
  }, [cur]);
  const b = ev.bracket!;
  const [open, setOpen0] = useState<string | null>(null), [game, setGame] = useState<string | null>(null);
  // Entschiedener Tisch mit genau einer gespielten Partie: direkt die Partie zeigen
  const setOpen = setOpen0;
  const shownGame = game ? history.find(h => h.id === game) : undefined;
  const total = b.rounds[0].matches.reduce((a, m) => a + m.players.length, 0);
  // Noch nicht entstandene Platzbereiche als leere Bäume dazu
  const trees = [...placeTrees(b), ...plannedPlaceRanges(b, total).filter(r => !placeTrees(b).some(t => r.lo <= t.hi && r.hi >= t.lo)).map(r => ({ ...r, cols: [] }))].sort((x, y) => x.lo - y.lo);
  const planTables = (n: number) => (n < 2 ? 0 : n <= b.size ? 1 : Math.ceil(n / b.size));
  const champ = champion(b), m = open ? b.rounds.flatMap(r => r.matches).find(x => x.id === open) : undefined;
  return (
    <>
      {champ && <div className="eyebrow">{tr('Turnierbaum', 'Bracket')}</div>}
      <div className="tn-tree" id="tn-tree" ref={tree}>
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
  const list = m.group && groupPlayed(m) ? groupTable(m) : m.players;
  return (
    <button className={'tn-match' + (m.winners ? ' done' : '') + (m.bye ? ' bye' : '') + (m.group ? ' grp' : '')} onClick={() => (running ? act().resume(running.game.id) : onOpen())} disabled={m.bye && !swap} aria-label={label ?? m.players.map(id => playerOf(players, id).name).join(tr(' gegen ', ' vs. '))}>
      {label && <small className="tn-gname">{label}</small>}
      {list.map(id => {
        const p = playerOf(players, id), won = !!m.winners?.includes(id);
        return (
          <span key={id} className={'tn-p' + (won ? ' won' : m.winners ? ' out' : '')}>
            <Avatar p={p} /><span className="nm">{p.name}</span>
            {!m.group && b.bestOf > 1 && m.players.length === 2 && <b className="num">{m.wins[id] ?? 0}</b>}
            {m.group && groupPlayed(m) > 0 && <b className="num">{m.pairs ? m.wins[id] ?? 0 : m.pts?.[id] ?? 0}</b>}
          </span>
        );
      })}
      {m.bye && <small className="tn-bye">{tr('Freilos', 'Bye')}</small>}
      {running && <small className="tn-go tn-live">{tr('Weiter', 'Resume')}</small>}
      {playable && !running && <small className="tn-go">{m.group ? tr(`Partie ${groupPlayed(m) + 1} von ${groupGames(b, m)}`, `Game ${groupPlayed(m) + 1} of ${groupGames(b, m)}`) : tr('Spielen', 'Play')}</small>}
    </button>
  );
}

/** Ein Tisch: Spiel wählen und starten, oder Sieger von Hand eintragen. In der Gruppe mit Duellen erst die Paarung wählen */
function MatchSheet({ ev, b, m, title, onClose, onGame }: { ev: GameEvent; b: Bracket; m: Match; title: string; onClose: () => void; onGame: (id: string) => void }) {
  const { players, templates } = useApp(); const history = useSeriesHistory();
  const played = m.games.map(id => history.find(h => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
  const need = advanceOf(b, m);
  const [win, setWin] = useState<string[]>(m.winners ?? []);
  const [pair, setPair] = useState<number | null>(null), [pairWin, setPairWin] = useState<string | null | undefined>(undefined);
  const px = pair !== null ? m.pairs?.[pair] : undefined, seat = px ? [px.a, px.b] : undefined;
  // Spiele, die zur Zahl am Tisch passen; das Standardspiel nur, wenn es passt (Präsident braucht drei)
  const n = m.pairs ? 2 : m.players.length, fits = (t: Template) => t.players.min <= n && t.players.max >= n;
  // Ohne festes Spiel: das zuletzt im Turnier gespielte, das passt
  const fixed = b.game ? gamesFor(templates).find(t => t.key === b.game) : undefined;
  const fixedGame = fixed && fits(fixed) ? fixed : lastGameOf(history, ev.id, gamesFor(templates), fits);
  const [more, setMore] = useState(!fixedGame);
  const others: Template[] = gamesFor(templates).filter(t => t.key !== fixedGame?.key && fits(t));
  const cands = swapCandidates(b, m.id), [swapOpen, setSwapOpen] = useState(false), [pick, setPick] = useState<string | null>(m.players.length === 1 ? m.players[0] : null);
  const [sure, setSure] = useState(false), loses = resetLoses(b, m.id), impact = resetImpact(b, m.id);
  const tap = (id: string) => setWin(w => (w.includes(id) ? w.filter(x => x !== id) : [...w, id].slice(-need)));
  const fix = !!m.winners && canCorrect(b, m.id), same = !!m.winners && win.length === m.winners.length && win.every(id => m.winners!.includes(id));
  const name = (id: string) => playerOf(players, id).name;
  const choose = (k: number | null) => { setPair(k); setPairWin(undefined); setMore(!fixedGame); };
  const play = (t: Template) => { onClose(); act().bracketPlay(ev.id, m.id, t, seat); };
  // Ohne Duelle immer, mit Duellen sobald eine Paarung gewählt ist
  const canPlay = !m.winners && (!m.pairs || !!px);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tn-match" role="dialog" aria-label={title}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{title}</h3>
          <div className="eyebrow">{nameList(m.players.map(id => playerOf(players, id).name))}{m.group && !m.winners ? tr(`, Partie ${Math.min(groupPlayed(m) + 1, groupGames(b, m))} von ${groupGames(b, m)}`, `, game ${Math.min(groupPlayed(m) + 1, groupGames(b, m))} of ${groupGames(b, m)}`) : ''}{!m.group && b.bestOf > 1 && m.players.length === 2 ? tr(`, Best of ${b.bestOf}, ${winsNeeded(b)} Siege nötig`, `, best of ${b.bestOf}, ${winsNeeded(b)} wins needed`) : ''}</div>
          {played.length > 0 && !m.pairs && <div className="list tn-played" id="tn-played">
            {played.map(h => { const ic = iconFor(h.key, h.name); return (
              <button key={h.id} className="row ser-game" onClick={() => onGame(h.id)}>
                <GameIcon icon={ic.icon} tint={ic.tint} /><span className="t"><b>{h.name}</b></span>
                <span className="win-stack">{h.results.filter(r => r.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
              </button>
            ); })}
          </div>}
          {m.pairs && <div className="list tn-pairs" id="tn-pairs">
            {m.pairs.map((x, i) => { const done = pairDone(x), on = pair === i; return (
              <button key={i} className={'row tn-pair' + (on ? ' on' : '') + (done ? ' done' : '')} disabled={done ? !x.game : !!m.winners}
                onClick={() => (x.game ? onGame(x.game) : choose(on ? null : i))}>
                <span className={'t' + (x.w === x.a ? ' w' : '')}>{name(x.a)}</span><small>{tr('gegen', 'vs.')}</small><span className={'t' + (x.w === x.b ? ' w' : '')}>{name(x.b)}</span>
                {done && x.w === null && <small className="tn-draw">{tr('Unentschieden', 'Draw')}</small>}
              </button>
            ); })}
          </div>}
          {canPlay && fixedGame && <button className="primary tn-play" id="tn-play-default" onClick={() => play(fixedGame)}>{tr(`${shown(fixedGame.name)} spielen`, `Play ${shown(fixedGame.name)}`)}</button>}
          {canPlay && fixedGame && !more && <button className="text-btn" id="tn-other-game" onClick={() => setMore(true)}>{tr('Anderes Spiel', 'Other game')}</button>}
          {canPlay && more && <GameChoice list={others} onPick={play} />}
          {px && !m.winners && <>
            <div className="eyebrow">{tr('Sieger von Hand', 'Pick the winner by hand')}</div>
            <div className="chips" id="tn-pair-chips">
              {[px.a, px.b].map(id => <button key={id} className="chip" aria-pressed={pairWin === id} onClick={() => setPairWin(pairWin === id ? undefined : id)}>{name(id)}</button>)}
              <button className="chip" aria-pressed={pairWin === null} onClick={() => setPairWin(pairWin === null ? undefined : null)}>{tr('Unentschieden', 'Draw')}</button>
            </div>
            <div className="pad-actions"><button className="secondary" id="tn-pair-set" disabled={pairWin === undefined} onClick={() => { act().bracketPair(ev.id, m.id, pair!, pairWin!); choose(null); }}>{tr('Eintragen', 'Enter')}</button></div>
          </>}
          {!px && ((!m.winners && !m.bye) || fix) && <>
            <div className="eyebrow">{fix ? (need > 1 ? tr(`Die ${need} Besten`, `Top ${need}`) : tr('Sieger', 'Winner')) : need > 1 ? tr(`Die ${need} Besten von Hand`, `Pick the top ${need} by hand`) : tr('Sieger von Hand', 'Pick the winner by hand')}</div>
            <div className="pick-grid tn-win" id="tn-win-chips">{m.players.map(id => (
              <button key={id} className="chip pick-tile" aria-pressed={win.includes(id)} onClick={() => tap(id)}>
                <span className="pick-av"><Avatar p={playerOf(players, id)} big />{win.includes(id) && <i className="pick-seat"><Crown /></i>}</span><span className="nm">{name(id)}</span>
              </button>))}</div>
            <div className="pad-actions">{fix
              ? <button className="secondary" id="tn-correct" disabled={win.length !== need || same} onClick={() => { act().bracketCorrect(ev.id, m.id, win); onClose(); }}>{tr('Ergebnis ändern', 'Change result')}</button>
              : <button className="secondary" id="tn-set" disabled={win.length !== need} onClick={() => { act().bracketWinners(ev.id, m.id, win); onClose(); }}>{tr('Eintragen', 'Enter')}</button>}</div>
          </>}
          {!px && cands.length > 0 && !swapOpen && !m.bye && <button className="text-btn" id="tn-swap" onClick={() => setSwapOpen(true)}>{tr('Paarung ändern', 'Change pairing')}</button>}
          {!px && cands.length > 0 && (swapOpen || m.bye) && <div id="tn-swap-box">
            {m.players.length > 1 && <>
              <div className="eyebrow">{tr('Wer tauscht', 'Who swaps')}</div>
              <div className="chips" id="tn-swap-from">{m.players.map(id => <button key={id} className="chip" aria-pressed={pick === id} onClick={() => setPick(id)}>{playerOf(players, id).name}</button>)}</div>
            </>}
            <div className="eyebrow">{m.bye ? tr('Freilos geben an', 'Give the bye to') : tr('Tauschen mit', 'Swap with')}</div>
            <div className="chips" id="tn-swap-to">{cands.map(id => <button key={id} className="chip" disabled={!pick} onClick={() => { act().bracketSwap(ev.id, m.id, pick!, id); onClose(); }}>{playerOf(players, id).name}</button>)}</div>
          </div>}
          {!px && canReset(b, m.id) && <div className="menu-list hist-del">
            {!sure
              ? <button className="warn" id="tn-reset" onClick={() => (loses.length || impact.games.length ? setSure(true) : (act().bracketReset(ev.id, m.id), onClose()))}>{tr('Ergebnis zurücknehmen', 'Undo result')}</button>
              : <>
                <BracketLoss b={b} matches={loses} games={impact.games.length} />
                <div className="confirm-row"><button className="no" onClick={() => setSure(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="tn-reset-yes" onClick={() => { act().bracketReset(ev.id, m.id); onClose(); }}>{tr('Zurücknehmen', 'Undo')}</button></div>
              </>}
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

/** Abgeschlossenes Turnier: Podest für die ersten drei, darunter der Endstand mit erreichter Runde */
export function TournamentStandings({ ev }: { ev: GameEvent }) {
  const { players } = useApp(); const history = useSeriesHistory();
  // Leistung über alle Turnierpartien (wie in der Serie); bei Ergebnissen von Hand bleibt sie leer
  const perf = Object.fromEntries(seriesTable(history.filter(h => h.eventId === ev.id), DEFAULT_POINTS, 'perf').map(r => [r.playerId, r]));
  const b = ev.bracket; if (!b || !finished(b)) return null;
  const total = b.rounds[0].matches.reduce((a, m) => a + m.players.length, 0);
  const st = standings(b), top = st.filter(x => x.place <= 3), rest = st.filter(x => x.place > 3);
  const champ = champion(b);
  const row = (x: (typeof st)[number]) => {
    const p = playerOf(players, x.playerId);
    return (
      <button key={x.playerId} className={'prow' + (x.place === 1 ? ' win' : '')} onClick={() => act().openProfile(x.playerId)}>
        <span className="place">{x.place}</span><Avatar p={p} />
        <span className="nm">{p.name}<small>{roundName(b, x.reach, total)}</small></span>
        {perf[x.playerId]?.played > 0 && <span className="pts">{fmtPerf(perf[x.playerId].perf)}</span>}
      </button>
    );
  };
  return (
    <div className="group" id="tn-standings">
      <div className="tn-podium" id="tn-champ" aria-label={champ ? tr(`${playerOf(players, champ).name} gewinnt das Turnier`, `${playerOf(players, champ).name} wins the tournament`) : undefined}>
        {top.map(x => {
          const p = playerOf(players, x.playerId);
          return (
            <button key={x.playerId} className={`prow tn-step s${x.place}`} onClick={() => act().openProfile(x.playerId)}>
              <span className="tn-step-av">{x.place === 1 && <Crown />}<Avatar p={p} big /></span>
              <span className="nm">{p.name}</span>
              <span className="tn-block"><span className="place">{x.place}</span></span>
            </button>
          );
        })}
      </div>
      {rest.length > 0 && <div className="podium ser-table">{rest.map(row)}</div>}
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
