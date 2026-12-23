import { shown, tr, plural } from '../i18n';
import { useState } from 'react';
import { act, useApp, useSeriesHistory } from '../store';
import { currentDay, leagueMoves, leaguePlaces, leagueTable, moveTargets, restDay, scheduleDays, swapTargets, type Fixture, type LeagueRow } from '../game/league';
import type { GameEvent, Template } from '../model/types';
import { Avatar } from './Avatar';
import { Crown } from './icons';
import { GameIcon } from './GamePage';
import { dateShort, iconFor, nameList, playerOf } from './lookup';
import { useMemberOnly } from '../sync/SeriesLead';
import { useLiveMe } from '../sync/useLive';
import { takeOut } from '../sync/seriesRemove';
import { gamesFor, lastGameOf } from './Tournament';
import { GameDetail } from './History';
import { PickCards } from './PlayerSelect';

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
    <PickCards selected={sel} onToggle={tap} />
    <form className="add-row" onSubmit={add}>
      <input id="lg-add-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
      <button type="submit" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
    </form>
  </>;
}

/** Spielplan anlegen: Teilnehmer, Hinrunde oder Hin- und Rückrunde */
export function PlanSetup({ ev, start = [] }: { ev: GameEvent; start?: string[] }) {
  const [sel, setSel] = useState<string[]>(start);
  const [twice, setTwice] = useState(false);
  const days = sel.length < 2 ? 0 : (sel.length % 2 ? sel.length : sel.length - 1) * (twice ? 2 : 1), per = Math.floor(sel.length / 2);
  return (
    <div className="lg-setup" id="lg-setup">
      <div className="group"><div className="eyebrow">{tr('Teilnehmer', 'Players')}</div><PlayerPick sel={sel} setSel={setSel} /></div>
      <div className="seg" role="group" aria-label={tr('Runden', 'Rounds')}>
        <button id="lg-once" aria-pressed={!twice} onClick={() => setTwice(false)}>{tr('Hinrunde', 'Single')}</button>
        <button id="lg-twice" aria-pressed={twice} onClick={() => setTwice(true)}>{tr('Hin- und Rückrunde', 'Home and away')}</button>
      </div>
      {days > 0 && <div className="eyebrow lg-plan" id="lg-plan">{plural(days, 'Spieltag', 'Spieltage', 'matchday', 'matchdays')}{tr(` mit je ${per} ${per === 1 ? 'Duell' : 'Duellen'}`, ` with ${per} ${per === 1 ? 'duel' : 'duels'} each`)}</div>}
      <p className="lg-rule"><b>{tr('Sieg 3 Punkte', 'Win 3 points')}</b>{tr(', Unentschieden 1, Niederlage 0.', ', draw 1, loss 0.')}</p>
      <button className="primary" id="lg-start" disabled={sel.length < 2} onClick={() => act().leagueCreate(ev.id, sel, twice)}>{tr('Spielplan erstellen', 'Create schedule')}</button>
    </div>
  );
}

/** Kopfzeile unter dem Namen: Spieltag im Spielplan */
export function leagueStatus(ev: GameEvent): string {
  const s = ev.league?.schedule ?? []; if (!s.length) return '';
  return tr(`Spieltag ${currentDay(s)} von ${scheduleDays(s)}`, `Matchday ${currentDay(s)} of ${scheduleDays(s)}`);
}

/** Tabelle, Sieger und Rote Laterne eines Spielplans */
export function leagueEnds(ev: GameEvent) {
  const rows = leagueTable(ev.league!), pl = leaguePlaces(rows);
  const champ = rows.some(r => r.points > 0) ? rows.filter((_, i) => pl[i] === 1).map(r => r.playerId) : [];
  const last = Math.max(...pl), lows = rows.filter((_, i) => pl[i] === last);
  const lantern = rows.length >= 3 && lows.length === 1 && last > 1 ? lows[0].playerId : null;
  return { rows, places: pl, champ, lantern };
}

/** Bewegung seit dem letzten Spieltag */
function Move({ m }: { m: number | undefined }) {
  if (m === undefined) return null;
  if (m === 0) return <span className="mv same" aria-label="unverändert" />;
  return <span className={'mv ' + (m > 0 ? 'up' : 'down')} aria-label={m > 0 ? tr(`${m} hoch`, `up ${m}`) : tr(`${-m} runter`, `down ${-m}`)}><i />{Math.abs(m)}</span>;
}

/** Spielplan in der Serie: aktueller Spieltag (oder alle), Tabelle mit allen Teilnehmern */
export function LeagueView({ ev }: { ev: GameEvent }) {
  const { players } = useApp(); const history = useSeriesHistory();
  const l = ev.league!;
  const [fix, setFix] = useState<string | null>(null), [all, setAll] = useState(false), [game, setGame] = useState<string | null>(null);
  const shownGame = game ? history.find(h => h.id === game) : undefined;
  const { rows, places } = leagueEnds(ev), started = rows.some(r => r.played > 0);
  const moves = leagueMoves(l);
  const sub = (r: LeagueRow) => [...(r.played ? [plural(r.played, 'Spiel', 'Spiele', 'game', 'games')] : []), ...(r.wins ? [plural(r.wins, 'Sieg', 'Siege', 'win', 'wins')] : []), ...(r.draws ? [plural(r.draws, 'Unentschieden', 'Unentschieden', 'draw', 'draws')] : [])].join(', ');
  const s = l.schedule ?? [], day = currentDay(s);
  const shownDays = [...new Set(s.map(f => f.day))].sort((x, y) => x - y).filter(d => all || d === day);
  const f = fix ? s.find(x => x.id === fix) : undefined;
  return (
    <>
      <div className="group" id="lg-schedule">
        {shownDays.map(d => {
          const rest = restDay(l, d);
          return (
            <div key={d} className="lg-day">
              <div className="eyebrow">{tr(`Spieltag ${d}`, `Matchday ${d}`)}</div>
              <div className="list">
                {s.filter(x => x.day === d).map(x => <FixtureRow key={x.id} f={x} onOpen={() => setFix(x.id)} />)}
              </div>
              {rest.length > 0 && <small className="lg-rest">{tr(`Spielfrei: ${nameList(rest.map(id => playerOf(players, id).name))}`, `Bye: ${nameList(rest.map(id => playerOf(players, id).name))}`)}</small>}
            </div>
          );
        })}
        {scheduleDays(s) > 1 && <button className="text-btn" id="lg-all" onClick={() => setAll(!all)}>{all ? tr('Nur aktueller Spieltag', 'Current matchday only') : tr('Ganzer Spielplan', 'Full schedule')}</button>}
      </div>
      <div className="group">
        <div className="eyebrow ser-table-h">{tr('Tabelle der Duelle', 'Duel table')}</div>
        <div className="podium ser-table" id="lg-table">
          {rows.map((r, i) => {
            const p = playerOf(players, r.playerId);
            return (
              <button key={r.playerId} className={'prow' + (places[i] === 1 && r.points > 0 ? ' win' : '')} onClick={() => act().openProfile(r.playerId)}>
                <span className="place">{started ? places[i] : ''}</span><Move m={moves[r.playerId]} /><Avatar p={p} />
                <span className="nm">{p.name}<small>{sub(r)}</small></span>
                {places[i] === 1 && r.points > 0 && <Crown />}<span className="pts">{r.points}</span>
              </button>
            );
          })}
        </div>
      </div>
      {f && <FixtureSheet ev={ev} f={f} onClose={() => setFix(null)} onGame={id => { setFix(null); setGame(id); }} />}
      {shownGame && <GameDetail h={shownGame} onClose={() => setGame(null)} />}
    </>
  );
}

function FixtureRow({ f, onOpen }: { f: Fixture; onOpen: () => void }) {
  const { players, game, parked } = useApp();
  const pa = playerOf(players, f.a), pb = playerOf(players, f.b);
  // Läuft für das Duell eine Partie, führt es direkt dorthin zurück
  const running = !f.result ? [game, ...parked].find(x => x?.game.matchId === f.id) : undefined;
  return (
    <button className={'row lg-fix' + (f.result ? ' done' : '')} onClick={() => (running ? act().resume(running.game.id) : onOpen())}>
      <span className={'lg-side' + (f.result === 'a' ? ' won' : f.result === 'b' ? ' out' : '')}><Avatar p={pa} /><b>{pa.name}</b></span>
      <small className={'lg-vs' + (running ? ' tn-live' : '') + (f.result && f.result !== 'draw' ? ' score' : '')}>{f.result === 'draw' ? tr('Remis', 'Draw') : f.result === 'a' ? '1:0' : f.result === 'b' ? '0:1' : running ? tr('Weiter', 'Resume') : tr('gegen', 'vs.')}</small>
      <span className={'lg-side r' + (f.result === 'b' ? ' won' : f.result === 'a' ? ' out' : '')}><b>{pb.name}</b><Avatar p={pb} /></span>
    </button>
  );
}

/** Spiel wählen: das zuletzt in der Liga gespielte gleich als Knopf, die übrigen passenden dahinter */
function GameGrid({ ev, n, onPick }: { ev: GameEvent; n: number; onPick: (t: Template) => void }) {
  const { templates, history } = useApp();
  const fits = (t: Template) => t.players.min <= n && t.players.max >= n;
  const last = lastGameOf(history, ev.id, gamesFor(templates), fits);
  const [more, setMore] = useState(!last);
  return <>
    {last && <button className="primary tn-play" id="lg-play-last" onClick={() => onPick(last)}>{tr(`${shown(last.name)} spielen`, `Play ${shown(last.name)}`)}</button>}
    {last && !more && <button className="text-btn" id="lg-other-game" onClick={() => setMore(true)}>{tr('Anderes Spiel', 'Other game')}</button>}
    {more && <div className="tn-games">
      {gamesFor(templates).filter(t => fits(t) && t.key !== last?.key).map(t => { const ic = iconFor(t.params?.base ?? t.key, t.name); return (
        <button key={t.key} className="tn-game" onClick={() => onPick(t)}><GameIcon icon={ic.icon} tint={ic.tint} /><span>{shown(t.name)}</span></button>
      ); })}
    </div>}
  </>;
}

/** Duell im Spielplan: spielen, Ergebnis von Hand, Gegner tauschen, verlegen, löschen; gespielt: zurücknehmen */
function FixtureSheet({ ev, f, onClose, onGame }: { ev: GameEvent; f: Fixture; onClose: () => void; onGame: (id: string) => void }) {
  const { players } = useApp(); const history = useSeriesHistory();
  const memberOnly = useMemberOnly(ev), me = useLiveMe();
  const byId = (id: string) => history.find(h => h.id === id);
  const played = (f.games ?? []).map(byId).filter((h): h is NonNullable<typeof h> => !!h);
  // Mehrere Partien für dasselbe Duell: die Leitung wählt, welche zählt
  const choice = memberOnly ? [] : [...played, ...(f.alt ?? []).map(byId).filter((h): h is NonNullable<typeof h> => !!h)];
  // Zurücknehmen dürfen die Leitung und wer die Partie eingetragen hat
  const own = played.filter(h => !h.scorer || h.scorer === me);
  const na = playerOf(players, f.a).name, nb = playerOf(players, f.b).name;
  const set = (r: Fixture['result']) => { act().leagueFixture(ev.id, f.id, r ?? null); onClose(); };
  const l = ev.league!, targets = moveTargets(l, f.id), last = scheduleDays(l.schedule ?? []), swaps = swapTargets(l, f.id);
  const [who, setWho] = useState<string | null>(null), [sure, setSure] = useState(false);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="lg-fixture" role="dialog" aria-label={tr(`Spieltag ${f.day}`, `Matchday ${f.day}`)}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr(`${na} gegen ${nb}`, `${na} vs. ${nb}`)}</h3>
          <div className="eyebrow">{tr(`Spieltag ${f.day}`, `Matchday ${f.day}`)}</div>
          {!f.result && <>
            <GameGrid ev={ev} n={2} onPick={t => { onClose(); act().leaguePlay(ev.id, [f.a, f.b], t, f.id); }} />
            {!memberOnly && <>
            <div className="eyebrow">{tr('Ergebnis von Hand', 'Result by hand')}</div>
            <div className="chips" id="lg-result">
              <button className="chip" onClick={() => set('a')}>{tr(`${na} gewinnt`, `${na} wins`)}</button>
              <button className="chip" onClick={() => set('b')}>{tr(`${nb} gewinnt`, `${nb} wins`)}</button>
              <button className="chip" onClick={() => set('draw')}>{tr('Unentschieden', 'Draw')}</button>
            </div>
            {swaps.length > 0 && <>
              <div className="eyebrow">{tr('Gegner tauschen', 'Swap opponents')}</div>
              <div className="chips" id="lg-swap-from">{[f.a, f.b].map(id => <button key={id} className="chip" aria-pressed={who === id} onClick={() => setWho(who === id ? null : id)}>{playerOf(players, id).name}</button>)}</div>
              {who && <div className="chips" id="lg-swap-to">{swapTargets(l, f.id, who).map(id => <button key={id} className="chip" aria-label={tr(`${playerOf(players, who).name} tauscht mit ${playerOf(players, id).name}`, `${playerOf(players, who).name} swaps with ${playerOf(players, id).name}`)} onClick={() => { act().leagueSwap(ev.id, f.id, who, id); onClose(); }}>{playerOf(players, id).name}</button>)}</div>}
            </>}
            {targets.length > 0 && <>
              <div className="eyebrow">{tr('Verlegen auf', 'Move to')}</div>
              <div className="chips" id="lg-move">
                {targets.map(d => <button key={d} className="chip" onClick={() => { act().leagueMove(ev.id, f.id, d); onClose(); }}>{d > last ? tr('Neuer Spieltag', 'New matchday') : tr(`Spieltag ${d}`, `Matchday ${d}`)}</button>)}
              </div>
            </>}
            <div className="menu-list hist-del">
              {!sure
                ? <button className="warn" id="lg-drop" onClick={() => setSure(true)}>{tr('Duell löschen', 'Delete duel')}</button>
                : <div className="confirm-row"><button className="no" onClick={() => setSure(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="lg-drop-yes" onClick={() => { act().leagueDrop(ev.id, f.id); onClose(); }}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
            </div>
            </>}
          </>}
          {choice.length > played.length && <>
            <div className="eyebrow">{tr('Welche Partie zählt?', 'Which game counts?')}</div>
            <div className="list tn-played lg-pick" id="lg-pick">
              {choice.map(h => { const ic = iconFor(h.key, h.name), on = played.includes(h); return (
                <button key={h.id} className={'row ser-game' + (on ? ' on' : '')} aria-pressed={on} onClick={() => (on ? onGame(h.id) : act().leaguePick(ev.id, f.id, h.id))}>
                  <GameIcon icon={ic.icon} tint={ic.tint} /><span className="t"><b>{h.name}</b><small className={on ? 'on' : ''}>{on ? tr('Zählt', 'Counts') : dateShort(h.finishedAt)}</small></span>
                  <span className="win-stack">{h.results.filter(r => r.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
                </button>
              ); })}
            </div>
          </>}
          {f.result && <>
            <p className="lg-result">{f.result === 'draw' ? tr('Unentschieden', 'Draw') : tr(`${f.result === 'a' ? na : nb} gewinnt`, `${f.result === 'a' ? na : nb} wins`)}</p>
            {played.length > 0 && choice.length <= played.length && <div className="list tn-played" id="lg-played">
              {played.map(h => { const ic = iconFor(h.key, h.name); return (
                <button key={h.id} className="row ser-game" onClick={() => onGame(h.id)}>
                  <GameIcon icon={ic.icon} tint={ic.tint} /><span className="t"><b>{h.name}</b></span>
                  <span className="win-stack">{h.results.filter(r => r.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
                </button>
              ); })}
            </div>}
            {(!memberOnly || own.length > 0) && <div className="menu-list hist-del"><button className="warn" id="lg-reset" onClick={() => {
              if (!memberOnly) { set(null); return; }
              // Als Mitglied: die eigene Partie verlässt die Serie, die Leitung übernimmt das beim nächsten Abgleich
              for (const h of own) void takeOut(h, [ev], me);
              onClose();
            }}>{tr('Ergebnis zurücknehmen', 'Undo result')}</button></div>}
          </>}
        </div>
      </div>
    </>
  );
}

/** Spielplan im Einstellungsblatt: anlegen, Rückrunde, Duell dazunehmen, entfernen */
export function PlanSettings({ ev, start }: { ev: GameEvent; start: string[] }) {
  const { players } = useApp();
  const l = ev.league;
  const [a, setA] = useState<string | null>(null), [b, setB] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  if (!l?.players.length) return <div className="group"><div className="eyebrow">{tr('Spielplan jeder gegen jeden', 'Round-robin schedule')}</div><PlanSetup ev={ev} start={start} /></div>;
  const s = l.schedule ?? [], last = scheduleDays(s), day = currentDay(s);
  const add = (d: number) => { act().leagueAdd(ev.id, a!, b!, d); setA(null); setB(null); };
  return (
    <div className="group" id="plan-settings"><div className="eyebrow">{tr('Spielplan', 'Schedule')}</div>
      <div className="seg" role="group" aria-label={tr('Runden', 'Rounds')}>
        <button id="lgs-once" aria-pressed={!l.twice} onClick={() => act().leagueTwice(ev.id, false)}>{tr('Hinrunde', 'Single')}</button>
        <button id="lgs-twice" aria-pressed={!!l.twice} onClick={() => act().leagueTwice(ev.id, true)}>{tr('Hin- und Rückrunde', 'Home and away')}</button>
      </div>
      <div className="eyebrow">{tr('Duell dazunehmen', 'Add a duel')}</div>
      <div className="chips" id="lgs-add-a">{l.players.map(id => <button key={id} className="chip" aria-pressed={a === id} onClick={() => { setA(a === id ? null : id); if (b === id) setB(null); }}>{playerOf(players, id).name}</button>)}</div>
      {a && <div className="chips" id="lgs-add-b">{l.players.filter(id => id !== a).map(id => <button key={id} className="chip" aria-pressed={b === id} onClick={() => setB(b === id ? null : id)}>{tr(`gegen ${playerOf(players, id).name}`, `vs. ${playerOf(players, id).name}`)}</button>)}</div>}
      {a && b && <div className="chips" id="lgs-add-day">
        {last > 0 && <button className="chip" onClick={() => add(day)}>{tr(`Spieltag ${day}`, `Matchday ${day}`)}</button>}
        <button className="chip" onClick={() => add(last + 1)}>{tr('Neuer Spieltag', 'New matchday')}</button>
      </div>}
      <div className="menu-list hist-del">
        {!confirm
          ? <button className="warn" id="plan-remove" onClick={() => setConfirm(true)}>{tr('Spielplan entfernen', 'Remove schedule')}</button>
          : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="plan-remove-yes" onClick={() => { act().leagueRemove(ev.id); setConfirm(false); }}>{tr('Wirklich entfernen', 'Remove for good')}</button></div>}
      </div>
    </div>
  );
}
