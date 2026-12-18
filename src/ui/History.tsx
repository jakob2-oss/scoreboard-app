import { tr } from '../i18n';
import { act, useApp } from '../store';
import { eventsOf, type HistGame } from '../game/stats';
import { fmt } from '../lib/color';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown, IconPlus, IconShare } from './icons';
import { sendPacket } from './send';
import { TabBar } from './TabBar';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dateLong, dateShort, iconFor, monthOf, playerOf } from './lookup';
import { SeriesPicker } from './SeriesPicker';
import { FrontStrip } from './FrontPage';
import { BracketLoss } from './BracketLoss';
import { matchOfGame, resetLoses, type Bracket, type Match } from '../game/bracket';

/** Turnier, Tisch und spätere Tische, die an einer Partie hängen */
function useBracketOf(h: HistGame): { b: Bracket; matches: Match[]; games: number } | null {
  const { events } = useApp();
  const e = h.eventId ? events.find(x => x.id === h.eventId) : undefined, m = e?.bracket ? matchOfGame(e.bracket, h.id) : undefined;
  if (!e?.bracket || !m) return null;
  const later = resetLoses(e.bracket, m.id);
  // In der Gruppe mit Duellen fällt nur diese Paarung weg
  const pair = m.pairs?.find(p => p.game === h.id), own = pair ? { ...m, players: [pair.a, pair.b] } : m;
  return { b: e.bracket, matches: [own, ...later], games: later.reduce((a, x) => a + x.games.length, 0) };
}

/** Verlauf: alle abgeschlossenen Partien, nach Monat gruppiert */
export function History() {
  const { history, players, detail } = useApp();
  const groups: { month: string; items: typeof history }[] = [];
  for (const h of history) {
    const m = monthOf(h.finishedAt);
    const last = groups[groups.length - 1];
    if (last && last.month === m) last.items.push(h); else groups.push({ month: m, items: [h] });
  }
  const open = history.find(h => h.id === detail);
  const file = useRef<HTMLInputElement>(null);
  // Geteilte Partien und Serien (oder eine Sicherung) einlesen
  const load = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    let text = '';
    try { text = await f.text(); } catch { /* nicht lesbar, gilt als leer */ }
    e.target.value = '';
    await act().importData(text);
  };
  return (
    <section className="screen" id="s-history">
      <div className="scroll">
        <div className="gutter page-body">
          <div className="page-head">
            <h1 className="page-title">{tr('Verlauf', 'History')}</h1>
            <button className="page-add" id="hist-import" aria-label={tr('Partien einlesen', 'Import games')} onClick={() => file.current?.click()}><IconPlus /></button>
            <input ref={file} id="hist-file" type="file" accept="application/json,.json,.oinano" hidden onChange={load} />
          </div>
          {!history.length && <div className="card empty"><p>{tr('Noch keine Partien', 'No games yet')}</p></div>}
          <FrontStrip />
          {groups.map(gr => (
            <div className="group" key={gr.month}>
              <div className="eyebrow">{gr.month}</div>
              <div className="list">
                {gr.items.map(h => {
                  const ic = iconFor(h.key, h.name), winners = h.results.filter(r => r.place === 1);
                  return (
                    <button key={h.id} className="row hist-row" onClick={() => act().openDetail(h.id)}>
                      <GameIcon icon={ic.icon} tint={ic.tint} />
                      <span className="t"><b>{h.name}</b><small>{dateShort(h.finishedAt)}{h.occasion ? `, ${h.occasion}` : ''}</small></span>
                      <span className="win-stack">{winners.slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <TabBar active="history" />
      {open && <GameDetail h={open} />}
    </section>
  );
}

/** Eine abgeschlossene Partie: Datum, Serie, Löschen, Plätze (aus dem Verlauf und aus einer Serie) */
export function GameDetail({ h: open, onClose }: { h: HistGame; onClose?: () => void }) {
  const { players } = useApp();
  // Partie aus einem Turnier: vor dem Verschieben erinnern, was dort wegfällt
  const tn = useBracketOf(open), [move, setMove] = useState<string[] | undefined>(undefined);
  // Über allem anderen (auch über der Leiste unten auf Spielseiten), daher direkt am Dokument
  return createPortal(
        <>
        <div className="scrim" onClick={() => (onClose ? onClose() : act().openDetail(null))} />
        <div className="bsheet" role="dialog" aria-label={tr('Partie', 'Game')}>
          <div className="grab" />
          <div className="sheet-body">
            <div className="eyebrow">{dateLong(open.finishedAt)}</div>
            <h3>{open.name}</h3>
            <button id="hist-send" className="hist-send" aria-label={tr('Partie senden', 'Send game')} onClick={() => sendPacket({ gameId: open.id })}><IconShare /></button>
            <div className="field"><label>{tr('Serie', 'Series')}</label>
              <SeriesPicker value={move ?? eventsOf(open)} onChange={ids => (tn && ids[0] !== open.eventId ? setMove(ids) : (setMove(undefined), act().setGameEvent(open.id, ids[0] ?? null, ids.slice(1))))} />
            </div>
            {move !== undefined && tn && <div className="menu-list hist-del">
              <BracketLoss b={tn.b} matches={tn.matches} games={tn.games} />
              <div className="confirm-row"><button className="no" onClick={() => setMove(undefined)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-move-yes" onClick={() => { act().setGameEvent(open.id, move[0] ?? null, move.slice(1)); setMove(undefined); }}>{tr('Verschieben', 'Move')}</button></div>
            </div>}
            {move === undefined && <DeleteGame id={open.id} tn={tn} />}
            <div className="podium">
              {open.results.map(r => {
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
        </div>
      </>, document.body
  );
}

function DeleteGame({ id, tn }: { id: string; tn: ReturnType<typeof useBracketOf> }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="menu-list hist-del">
      {confirm && tn && <BracketLoss b={tn.b} matches={tn.matches} games={tn.games} />}
      {!confirm
        ? <button className="warn" id="hist-delete" onClick={() => setConfirm(true)}>{tr('Partie löschen', 'Delete game')}</button>
        : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-delete-yes" onClick={() => act().deleteHistoryGame(id)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
    </div>
  );
}
