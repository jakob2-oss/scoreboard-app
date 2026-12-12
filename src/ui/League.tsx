import { shown, tr, plural } from '../i18n';
import { useState } from 'react';
import { act, useApp } from '../store';
import { currentDay, leagueMoves, leaguePlaces, leagueTable, moveTargets, restDay, roundRobin, scheduleDays, type Fixture, type League, type LeagueRow } from '../game/league';
import { DEFAULT_POINTS, matchdays } from '../game/stats';
import type { GameEvent, Template } from '../model/types';
import { Avatar } from './Avatar';
import { Crown } from './icons';
import { GameIcon } from './GamePage';
import { iconFor, nameList, playerOf } from './lookup';
import { gamesFor } from './Tournament';

const stepper = (label: string, v: number, shownV: string, set: (n: number) => void, min: number, max: number, id: string) => (
  <div className="pt-row"><span className="pt-place">{label}</span>
    <button className="pt-btn" aria-label={tr(`${label} weniger`, `${label} fewer`)} disabled={v <= min} onClick={() => set(Math.max(min, v - 1))}>−</button>
    <b className="pt-val" id={id}>{shownV}</b>
    <button className="pt-btn" aria-label={tr(`${label} mehr`, `${label} more`)} disabled={v >= max} onClick={() => set(Math.min(max, v + 1))}>+</button></div>
);
const daysLabel = (n: number) => (n ? String(n) : tr('Offen', 'Open'));

/** Teilnehmer wählen; neue Namen werden gleich angelegt */
function PlayerPick({ sel, setSel }: { sel: string[]; setSel: (f: (s: string[]) => string[]) => void }) {
  const { players } = useApp();
  const [name, setName] = useState('');
  const tap = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    const known = players.find(p => p.name.toLowerCase() === n.toLowerCase());
    const id = known?.id ?? await act().addPlayer(n, false);
    if (id) setSel(s => (s.includes(id) ? s : [...s, id]));
    setName('');
  };
  return <>
    {players.length > 0 && <div className="chips">{players.map(p => <button key={p.id} className="chip" aria-pressed={sel.includes(p.id)} onClick={() => tap(p.id)}>{p.name}</button>)}</div>}
    <form className="add-row" onSubmit={add}>
      <input id="lg-add-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
      <button type="submit" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
    </form>
  </>;
}

/** Regel in einem Satz: wie die Punkte entstehen */
function Rule({ rr, n, drop }: { rr: boolean; n: number; drop: number }) {
  if (rr) return <p className="lg-rule"><b>{tr('Sieg 3 Punkte', 'Win 3 points')}</b>{tr(', Unentschieden 1, Niederlage 0.', ', draw 1, loss 0.')}</p>;
  return <p className="lg-rule">{tr('Am Spieltag gibt es ', 'Each matchday gives ')}<b>{tr('Ligapunkte nach Platz', 'league points by place')}</b>{tr(`: der Erste bekommt ${Math.max(2, n)}, jeder Platz einen weniger. Wer fehlt, bekommt 0.`, `: first gets ${Math.max(2, n)}, each place one less. Absent players get 0.`)}{drop === 1 && tr(' Der schlechteste Spieltag zählt nicht.', ' The worst matchday doesn’t count.')}{drop > 1 && tr(` Die ${drop} schlechtesten Spieltage zählen nicht.`, ` The worst ${drop} matchdays don’t count.`)}</p>;
}

/** Liga einrichten: Teilnehmer, freie Spieltage oder jeder gegen jeden, Saisonlänge, Streichergebnisse */
export function LeagueSetup({ ev }: { ev: GameEvent }) {
  const [sel, setSel] = useState<string[]>([]);
  const [rr, setRr] = useState(false), [twice, setTwice] = useState(false);
  const [days, setDays] = useState(0), [drop, setDrop] = useState(0);
  const rrDays = sel.length < 2 ? 0 : (sel.length % 2 ? sel.length : sel.length - 1) * (twice ? 2 : 1);
  const start = () => {
    let n = 0; const uid = () => ev.id + '-f' + (++n) + '-' + Date.now().toString(36);
    const l: League = { players: sel, season: 1, ...(rr ? { schedule: roundRobin(sel, twice, uid), twice } : { days: days || null, drop: drop || null }) };
    act().leagueCreate(ev.id, l);
  };
  return (
    <div className="lg-setup" id="lg-setup">
      <div className="group"><div className="eyebrow">{tr('Teilnehmer', 'Players')}</div><PlayerPick sel={sel} setSel={setSel} /></div>
      <div className="seg" role="group" aria-label={tr('Format', 'Format')}>
        <button id="lg-free" aria-pressed={!rr} onClick={() => setRr(false)}>{tr('Spieltage', 'Matchdays')}</button>
        <button id="lg-rr" aria-pressed={rr} onClick={() => setRr(true)}>{tr('Jeder gegen jeden', 'Round robin')}</button>
      </div>
      {rr
        ? <>
          <div className="seg" role="group" aria-label={tr('Runden', 'Rounds')}>
            <button id="lg-once" aria-pressed={!twice} onClick={() => setTwice(false)}>{tr('Hinrunde', 'Single')}</button>
            <button id="lg-twice" aria-pressed={twice} onClick={() => setTwice(true)}>{tr('Hin- und Rückrunde', 'Home and away')}</button>
          </div>
          {rrDays > 0 && <div className="eyebrow lg-plan" id="lg-plan">{plural(rrDays, 'Spieltag', 'Spieltage', 'matchday', 'matchdays')}{tr(` mit je ${Math.floor(sel.length / 2)} ${Math.floor(sel.length / 2) === 1 ? 'Duell' : 'Duellen'}`, ` with ${Math.floor(sel.length / 2)} ${Math.floor(sel.length / 2) === 1 ? 'duel' : 'duels'} each`)}</div>}
        </>
        : <div className="card ser-points">
          {stepper(tr('Spieltage', 'Matchdays'), days, daysLabel(days), setDays, 0, 40, 'lg-days')}
          {stepper(tr('Streichergebnisse', 'Dropped matchdays'), drop, String(drop), setDrop, 0, 5, 'lg-drop')}
        </div>}
      <Rule rr={rr} n={sel.length} drop={rr ? 0 : drop} />
      <button className="primary" id="lg-start" disabled={sel.length < 2} onClick={start}>{tr('Liga starten', 'Start league')}</button>
    </div>
  );
}

/** Kopfzeile unter dem Namen: Saison und Spieltag */
export function leagueStatus(ev: GameEvent, games: { finishedAt: string; id: string }[]): string {
  const l = ev.league!; const parts: string[] = [];
  if ((l.season ?? 1) > 1) parts.push(tr(`Saison ${l.season}`, `Season ${l.season}`));
  if (l.schedule) { const d = currentDay(l.schedule); parts.push(tr(`Spieltag ${d} von ${scheduleDays(l.schedule)}`, `Matchday ${d} of ${scheduleDays(l.schedule)}`)); }
  else {
    const days = matchdays(games as never, ev.cuts), d = Math.max(1, days.filter(x => !x.open).length + (ev.active ? 1 : 0));
    const now = ev.active ? d : days.length;
    parts.push(l.days ? tr(`Spieltag ${Math.min(now, l.days)} von ${l.days}`, `Matchday ${Math.min(now, l.days)} of ${l.days}`) : tr(`Spieltag ${now}`, `Matchday ${now}`));
  }
  return parts.join(', ');
}

/** Bewegung seit dem letzten Spieltag */
function Move({ m }: { m: number | undefined }) {
  if (m === undefined) return null;
  if (m === 0) return <span className="mv same" aria-label="unverändert" />;
  return <span className={'mv ' + (m > 0 ? 'up' : 'down')} aria-label={m > 0 ? tr(`${m} hoch`, `up ${m}`) : tr(`${-m} runter`, `down ${-m}`)}><i />{Math.abs(m)}</span>;
}
function Lantern() {
  return <svg className="lantern-ic" viewBox="0 0 16 22" aria-hidden="true"><rect x="6.5" y="0" width="3" height="3" rx="1" fill="#7e5136" /><path d="M3 5h10l-1 2v9l1 2H3l1-2V7z" fill="#d9463a" /><rect x="5.5" y="8" width="5" height="7" rx="2" fill="#ffd27a" /><rect x="2" y="18" width="12" height="3" rx="1.5" fill="#7e5136" /></svg>;
}

/** Meister und Rote Laterne einer Liga */
export function leagueEnds(ev: GameEvent, games: Parameters<typeof leagueTable>[1]) {
  const rows = leagueTable(ev.league!, games, ev.points ?? DEFAULT_POINTS, ev.cuts), pl = leaguePlaces(rows);
  const champ = rows.some(r => r.points > 0) ? rows.filter((_, i) => pl[i] === 1).map(r => r.playerId) : [];
  const last = Math.max(...pl), lows = rows.filter((_, i) => pl[i] === last);
  const lantern = rows.length >= 3 && lows.length === 1 && last > 1 ? lows[0].playerId : null;
  return { rows, places: pl, champ, lantern };
}

/** Liga im Lauf: Partie starten oder Spielplan, Tabelle mit allen Teilnehmern */
export function LeagueView({ ev, games, close }: { ev: GameEvent; games: Parameters<typeof leagueTable>[1]; close?: React.ReactNode }) {
  const { players } = useApp();
  const l = ev.league!, pts = ev.points ?? DEFAULT_POINTS;
  const [play, setPlay] = useState(false), [fix, setFix] = useState<string | null>(null), [all, setAll] = useState(false);
  const { rows, places, lantern } = leagueEnds(ev, games), started = rows.some(r => r.points > 0 || r.present > 0 || r.played > 0);
  const moves = leagueMoves(l, games, pts, ev.cuts);
  const closed = matchdays(games, ev.cuts).filter(d => !d.open).length;
  const sub = (r: LeagueRow) => l.schedule
    ? [...(r.played ? [plural(r.played, 'Spiel', 'Spiele', 'game', 'games')] : []), ...(r.wins ? [plural(r.wins, 'Sieg', 'Siege', 'win', 'wins')] : []), ...(r.draws ? [plural(r.draws, 'Unentschieden', 'Unentschieden', 'draw', 'draws')] : [])].join(', ')
    : [...(r.present ? [plural(r.present, 'Spieltag', 'Spieltage', 'matchday', 'matchdays')] : []), ...(r.dayWins ? [plural(r.dayWins, 'Tagessieg', 'Tagessiege', 'day win', 'day wins')] : [])].join(', ');
  const day = l.schedule ? currentDay(l.schedule) : 0;
  const shownDays = l.schedule ? [...new Set(l.schedule.map(f => f.day))].filter(d => all || d === day) : [];
  const f = fix ? l.schedule?.find(x => x.id === fix) : undefined;
  return (
    <>
      {ev.active && !l.schedule && <button className="primary ser-end" id="lg-play" onClick={() => setPlay(true)}>{tr('Partie starten', 'Start a game')}</button>}
      {close}
      {l.schedule && <div className="group" id="lg-schedule">
        {shownDays.map(d => {
          const rest = restDay(l, d);
          return (
            <div key={d} className="lg-day">
              <div className="eyebrow">{tr(`Spieltag ${d}`, `Matchday ${d}`)}</div>
              <div className="list">
                {l.schedule!.filter(x => x.day === d).map(x => <FixtureRow key={x.id} f={x} onOpen={() => setFix(x.id)} />)}
              </div>
              {rest.length > 0 && <small className="lg-rest">{tr(`Spielfrei: ${nameList(rest.map(id => playerOf(players, id).name))}`, `Bye: ${nameList(rest.map(id => playerOf(players, id).name))}`)}</small>}
            </div>
          );
        })}
        <button className="text-btn" id="lg-all" onClick={() => setAll(!all)}>{all ? tr('Nur aktueller Spieltag', 'Current matchday only') : tr('Ganzer Spielplan', 'Full schedule')}</button>
      </div>}
      <div className="eyebrow ser-table-h">{!l.schedule && closed ? tr(`Tabelle nach Spieltag ${closed}`, `Table after matchday ${closed}`) : tr('Tabelle', 'Table')}</div>
      <div className="podium ser-table" id="lg-table">
        {rows.map((r, i) => {
          const p = playerOf(players, r.playerId);
          return (
            <button key={r.playerId} className={'prow' + (places[i] === 1 && r.points > 0 ? ' win' : '') + (lantern === r.playerId ? ' lantern' : '')} onClick={() => act().openProfile(r.playerId)}>
              <span className="place">{started ? places[i] : ''}</span><Move m={moves[r.playerId]} /><Avatar p={p} />
              <span className="nm">{p.name}<small>{lantern === r.playerId ? tr('Rote Laterne', 'Lanterne rouge') : l.holder === r.playerId ? tr('Titelverteidiger', 'Defending champion') : started ? sub(r) : ''}</small></span>
              {places[i] === 1 && r.points > 0 && <Crown />}{lantern === r.playerId && <Lantern />}<span className="pts">{r.points}</span>
            </button>
          );
        })}
      </div>
      {play && <PlaySheet ev={ev} onClose={() => setPlay(false)} />}
      {f && <FixtureSheet ev={ev} f={f} onClose={() => setFix(null)} />}
    </>
  );
}

function FixtureRow({ f, onOpen }: { f: Fixture; onOpen: () => void }) {
  const { players } = useApp();
  const pa = playerOf(players, f.a), pb = playerOf(players, f.b);
  return (
    <button className={'row lg-fix' + (f.result ? ' done' : '')} onClick={onOpen}>
      <span className={'lg-side' + (f.result === 'a' ? ' won' : f.result === 'b' ? ' out' : '')}><Avatar p={pa} /><b>{pa.name}</b></span>
      <small className="lg-vs">{f.result === 'draw' ? tr('Remis', 'Draw') : f.result ? '' : tr('gegen', 'vs.')}</small>
      <span className={'lg-side r' + (f.result === 'b' ? ' won' : f.result === 'a' ? ' out' : '')}><b>{pb.name}</b><Avatar p={pb} /></span>
    </button>
  );
}

/** Spiel wählen: alle Spiele, die zur Spielerzahl passen */
function GameGrid({ n, onPick }: { n: number; onPick: (t: Template) => void }) {
  const { templates } = useApp();
  return (
    <div className="tn-games">
      {gamesFor(templates).filter(t => t.players.min <= n && t.players.max >= n).map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
        <button key={t.key} className="tn-game" onClick={() => onPick(t)}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
      ); })}
    </div>
  );
}

/** Partie am Spieltag: wer heute mitspielt (alle vorausgewählt), dann das Spiel */
function PlaySheet({ ev, onClose }: { ev: GameEvent; onClose: () => void }) {
  const { players } = useApp();
  const [sel, setSel] = useState<string[]>(ev.league!.players);
  const tap = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="lg-play-sheet" role="dialog" aria-label={tr('Partie starten', 'Start a game')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Partie starten', 'Start a game')}</h3>
          <div className="eyebrow">{tr('Wer spielt mit', 'Who plays')}</div>
          <div className="chips" id="lg-who">{ev.league!.players.map(id => <button key={id} className="chip" aria-pressed={sel.includes(id)} onClick={() => tap(id)}>{playerOf(players, id).name}</button>)}</div>
          <div className="eyebrow">{tr('Spiel', 'Game')}</div>
          {sel.length > 0 ? <GameGrid n={sel.length} onPick={t => { onClose(); act().leaguePlay(ev.id, sel, t); }} /> : <p className="lg-rule">{tr('Noch niemand ausgewählt', 'Nobody selected yet')}</p>}
        </div>
      </div>
    </>
  );
}

/** Duell im Spielplan: spielen, Ergebnis von Hand, Ergebnis zurücknehmen */
function FixtureSheet({ ev, f, onClose }: { ev: GameEvent; f: Fixture; onClose: () => void }) {
  const { players } = useApp();
  const na = playerOf(players, f.a).name, nb = playerOf(players, f.b).name;
  const set = (r: Fixture['result']) => { act().leagueFixture(ev.id, f.id, r ?? null); onClose(); };
  const targets = moveTargets(ev.league!, f.id), last = scheduleDays(ev.league!.schedule ?? []);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="lg-fixture" role="dialog" aria-label={tr(`Spieltag ${f.day}`, `Matchday ${f.day}`)}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr(`${na} gegen ${nb}`, `${na} vs. ${nb}`)}</h3>
          <div className="eyebrow">{tr(`Spieltag ${f.day}`, `Matchday ${f.day}`)}</div>
          {!f.result && <>
            <GameGrid n={2} onPick={t => { onClose(); act().leaguePlay(ev.id, [f.a, f.b], t, f.id); }} />
            <div className="eyebrow">{tr('Ergebnis von Hand', 'Result by hand')}</div>
            <div className="chips" id="lg-result">
              <button className="chip" onClick={() => set('a')}>{tr(`${na} gewinnt`, `${na} wins`)}</button>
              <button className="chip" onClick={() => set('b')}>{tr(`${nb} gewinnt`, `${nb} wins`)}</button>
              <button className="chip" onClick={() => set('draw')}>{tr('Unentschieden', 'Draw')}</button>
            </div>
            {ev.active && targets.length > 0 && <>
              <div className="eyebrow">{tr('Verlegen auf', 'Move to')}</div>
              <div className="chips" id="lg-move">
                {targets.map(d => <button key={d} className="chip" onClick={() => { act().leagueMove(ev.id, f.id, d); onClose(); }}>{d > last ? tr('Neuer Spieltag', 'New matchday') : tr(`Spieltag ${d}`, `Matchday ${d}`)}</button>)}
              </div>
            </>}
          </>}
          {f.result && <>
            <p className="lg-result">{f.result === 'draw' ? tr('Unentschieden', 'Draw') : tr(`${f.result === 'a' ? na : nb} gewinnt`, `${f.result === 'a' ? na : nb} wins`)}</p>
            {ev.active && <div className="menu-list hist-del"><button className="warn" id="lg-reset" onClick={() => set(null)}>{tr('Ergebnis zurücknehmen', 'Undo result')}</button></div>}
          </>}
        </div>
      </div>
    </>
  );
}

/** Einstellungen einer Liga: Saisonlänge, Streichergebnisse, Rückrunde, Teilnehmer */
export function LeagueSettings({ ev, closed }: { ev: GameEvent; closed: number }) {
  const l = ev.league; if (!l) return null;
  const a = act();
  return (
    <div className="group"><div className="eyebrow">{tr('Saison', 'Season')}</div>
      {l.schedule
        ? <div className="seg" role="group" aria-label={tr('Runden', 'Rounds')}>
          <button id="lgs-once" aria-pressed={!l.twice} onClick={() => a.leagueTwice(ev.id, false)}>{tr('Hinrunde', 'Single')}</button>
          <button id="lgs-twice" aria-pressed={!!l.twice} onClick={() => a.leagueTwice(ev.id, true)}>{tr('Hin- und Rückrunde', 'Home and away')}</button>
        </div>
        : <>
          <div className="card ser-points">
            {stepper(tr('Spieltage', 'Matchdays'), l.days ?? 0, daysLabel(l.days ?? 0), n => a.leagueUpdate(ev.id, { days: n && Math.max(n, closed + 1) }), 0, 40, 'lgs-days')}
            {stepper(tr('Streichergebnisse', 'Dropped matchdays'), l.drop ?? 0, String(l.drop ?? 0), n => a.leagueUpdate(ev.id, { drop: n }), 0, 5, 'lgs-drop')}
          </div>
          <LeaguePlayers ev={ev} />
        </>}
    </div>
  );
}
function LeaguePlayers({ ev }: { ev: GameEvent }) {
  const sel = ev.league!.players;
  return (
    <div className="group"><div className="eyebrow">{tr('Teilnehmer', 'Players')}</div>
      <PlayerPick sel={sel} setSel={f => act().leagueUpdate(ev.id, { players: f(sel) })} />
    </div>
  );
}
