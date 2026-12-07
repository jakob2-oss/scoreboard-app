import { shown, tr } from '../i18n';
import { useMemo, useState } from 'react';
import { act, useApp } from '../store';
import { advanceOf, champion, createBracket, plannedRounds, roundName, winsNeeded, type Bracket, type Match } from '../game/bracket';
import { GAMES } from '../game/games';
import type { GameEvent, Template } from '../model/types';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { iconFor, nameList, playerOf } from './lookup';
import { seriesChampScene } from './banners';

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Spiele für Turniere: feste Spiele mit Spielart und eigene Spiele */
const gamesFor = (templates: Template[]): Template[] => [...GAMES.filter(d => d.family).map(d => d.template), ...templates];

/** Turnier anlegen: Teilnehmer, Format (Duelle oder Tische), Paarung (auslosen oder von Hand), Vorschau der ersten Runde */
export function TournamentSetup({ ev }: { ev: GameEvent }) {
  const { players } = useApp();
  const [sel, setSel] = useState<string[]>([]);
  const [tables, setTables] = useState(false);
  const [size, setSize] = useState(4), [adv, setAdv] = useState(2), [bestOf, setBestOf] = useState(1);
  const [manual, setManual] = useState(false);
  const [seed, setSeed] = useState(0);
  // Ein Spiel für das ganze Turnier oder freie Wahl je Tisch
  const { templates } = useApp();
  const [one, setOne] = useState(false), [game, setGame] = useState<string | null>(null);
  const allGames = gamesFor(templates);
  const order = useMemo(() => (manual ? sel : shuffle(sel)), [sel, manual, seed]);
  const opts = { size: tables ? size : 2, advance: tables ? adv : 1, bestOf: tables ? 1 : bestOf, game: one ? game : null };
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
        <button id="tn-duel" aria-pressed={!tables} onClick={() => setTables(false)}>{tr('Duelle', 'Duels')}</button>
        <button id="tn-tables" aria-pressed={tables} onClick={() => setTables(true)}>{tr('Tische', 'Tables')}</button>
      </div>
      {tables
        ? <div className="card ser-points">{stepper(tr('Am Tisch', 'Per table'), size, n => { setSize(n); setAdv(a => Math.min(a, n - 1)); }, 3, 8, 'tn-size')}{stepper(tr('Kommen weiter', 'Advance'), adv, setAdv, 1, size - 1, 'tn-adv')}</div>
        : <div className="seg" role="group" aria-label="Best of">
          {[1, 3, 5].map(n => <button key={n} id={`tn-bo-${n}`} aria-pressed={bestOf === n} onClick={() => setBestOf(n)}>{n === 1 ? tr('Eine Partie', 'One game') : `Best of ${n}`}</button>)}
        </div>}
      <div className="seg" role="group" aria-label={tr('Spiel', 'Game')}>
        <button id="tn-free" aria-pressed={!one} onClick={() => setOne(false)}>{tr('Spiel je Tisch', 'Game per table')}</button>
        <button id="tn-one" aria-pressed={one} onClick={() => setOne(true)}>{tr('Ein Spiel für alle', 'One game for all')}</button>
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
          {preview.rounds[0].matches.map((m, i) => <div key={i} className="tn-pre">{m.bye ? <>{playerOf(players, m.players[0]).name}<small>{tr('Freilos', 'Bye')}</small></> : nameList(m.players.map(id => playerOf(players, id).name))}</div>)}
        </div>
        {!manual && <button className="text-btn" id="tn-shuffle" onClick={() => setSeed(x => x + 1)}>{tr('Neu mischen', 'Shuffle again')}</button>}
      </div>}
      <button className="primary" id="tn-start" disabled={sel.length < 2 || (one && !game)} onClick={() => act().bracketCreate(ev.id, order, opts)}>{tr('Turnier starten', 'Start tournament')}</button>
    </div>
  );
}

/** Turnierbaum: Runden nebeneinander, Tische mit Spielern und Siegen; offene Tische lassen sich spielen oder von Hand entscheiden */
export function TournamentView({ ev, trophy = true }: { ev: GameEvent; trophy?: boolean }) {
  const { players } = useApp();
  const b = ev.bracket!;
  const [open, setOpen] = useState<string | null>(null);
  const total = b.rounds[0].matches.reduce((a, m) => a + m.players.length, 0);
  const champ = champion(b), m = open ? b.rounds.flatMap(r => r.matches).find(x => x.id === open) : undefined;
  return (
    <>
      {champ && <div className="ser-champ-card" id="tn-champ">
        {trophy && <div className="ser-trophy" dangerouslySetInnerHTML={{ __html: seriesChampScene() }} />}
        <div className="ser-champ">{playerOf(players, champ).name}{tr(' gewinnt das Turnier', ' wins the tournament')}</div>
      </div>}
      <div className="tn-tree" id="tn-tree">
        {b.rounds.map((r, ri) => (
          <div key={ri} className="tn-round">
            <div className="eyebrow">{roundName(b, ri, total)}</div>
            {r.matches.map(x => <MatchCard key={x.id} b={b} m={x} onOpen={() => setOpen(x.id)} />)}
          </div>
        ))}
        {plannedRounds(b, total).slice(b.rounds.length).map((n, k) => {
          const ri = b.rounds.length + k, tables = n <= b.size ? 1 : Math.ceil(n / b.size);
          return (
            <div key={'plan' + ri} className="tn-round plan">
              <div className="eyebrow">{roundName(b, ri, total)}</div>
              {Array.from({ length: tables }, (_, i) => <div key={i} className="tn-match tn-empty" aria-hidden="true"><span /><span /></div>)}
            </div>
          );
        })}
      </div>
      {m && <MatchSheet ev={ev} b={b} m={m} title={roundName(b, b.rounds.findIndex(r => r.matches.includes(m)), total)} onClose={() => setOpen(null)} />}
    </>
  );
}

function MatchCard({ b, m, onOpen }: { b: Bracket; m: Match; onOpen: () => void }) {
  const { players } = useApp();
  const playable = !m.winners && !m.bye;
  return (
    <button className={'tn-match' + (m.winners ? ' done' : '') + (m.bye ? ' bye' : '')} onClick={onOpen} disabled={m.bye} aria-label={m.players.map(id => playerOf(players, id).name).join(tr(' gegen ', ' vs. '))}>
      {m.players.map(id => {
        const p = playerOf(players, id), won = !!m.winners?.includes(id);
        return (
          <span key={id} className={'tn-p' + (won ? ' won' : m.winners ? ' out' : '')}>
            <Avatar p={p} /><span className="nm">{p.name}</span>
            {b.bestOf > 1 && m.players.length === 2 && <b className="num">{m.wins[id] ?? 0}</b>}
          </span>
        );
      })}
      {m.bye && <small className="tn-bye">{tr('Freilos', 'Bye')}</small>}
      {playable && <small className="tn-go">{tr('Spielen', 'Play')}</small>}
    </button>
  );
}

/** Ein Tisch: Spiel wählen und starten, oder Sieger von Hand eintragen */
function MatchSheet({ ev, b, m, title, onClose }: { ev: GameEvent; b: Bracket; m: Match; title: string; onClose: () => void }) {
  const { players, templates } = useApp();
  const need = advanceOf(b, m);
  const [win, setWin] = useState<string[]>(m.winners ?? []);
  const fixedGame = b.game ? gamesFor(templates).find(t => t.key === b.game) : undefined;
  const games: Template[] = fixedGame ? [fixedGame] : gamesFor(templates).filter(t => t.players.min <= m.players.length && t.players.max >= m.players.length);
  const tap = (id: string) => setWin(w => (w.includes(id) ? w.filter(x => x !== id) : [...w, id].slice(-need)));
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tn-match" role="dialog" aria-label={title}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{title}</h3>
          <div className="eyebrow">{nameList(m.players.map(id => playerOf(players, id).name))}{b.bestOf > 1 && m.players.length === 2 ? tr(`, Best of ${b.bestOf}, ${winsNeeded(b)} Siege nötig`, `, best of ${b.bestOf}, ${winsNeeded(b)} wins needed`) : ''}</div>
          {!m.winners && <div className="tn-games">
            {games.map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
              <button key={t.key} className="tn-game" onClick={() => { onClose(); act().bracketPlay(ev.id, m.id, t); }}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{t.name}</span></button>
            ); })}
          </div>}
          <div className="eyebrow">{need > 1 ? tr(`Die ${need} Besten von Hand`, `Pick the top ${need} by hand`) : tr('Sieger von Hand', 'Pick the winner by hand')}</div>
          <div className="chips">{m.players.map(id => <button key={id} className="chip" aria-pressed={win.includes(id)} onClick={() => tap(id)}>{playerOf(players, id).name}</button>)}</div>
          <div className="pad-actions"><button className="secondary" id="tn-set" disabled={win.length !== need} onClick={() => { act().bracketWinners(ev.id, m.id, win); onClose(); }}>{tr('Eintragen', 'Enter')}</button></div>
        </div>
      </div>
    </>
  );
}
