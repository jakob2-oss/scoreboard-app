import { tr } from '../i18n';
import { act, useApp } from '../store';
import type { HistGame } from '../game/stats';
import { fmt } from '../lib/color';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown } from './icons';
import { TabBar } from './TabBar';
import { useState } from 'react';
import { dateLong, dateShort, iconFor, monthOf, playerOf } from './lookup';
import { SeriesPicker } from './SeriesPicker';
import { FrontStrip } from './FrontPage';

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
  return (
    <section className="screen" id="s-history">
      <div className="scroll">
        <div className="gutter page-body">
          <h1 className="page-title">{tr('Verlauf', 'History')}</h1>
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
  return (
        <>
        <div className="scrim" onClick={() => (onClose ? onClose() : act().openDetail(null))} />
        <div className="bsheet" role="dialog" aria-label={tr('Partie', 'Game')}>
          <div className="grab" />
          <div className="sheet-body">
            <div className="eyebrow">{dateLong(open.finishedAt)}</div>
            <h3>{open.name}</h3>
            <div className="field"><label>{tr('Serie', 'Series')}</label>
              <SeriesPicker value={open.eventId ?? null} onChange={id => act().setGameEvent(open.id, id)} />
            </div>
            <DeleteGame id={open.id} />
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
      </>
  );
}

function DeleteGame({ id }: { id: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="menu-list hist-del">
      {!confirm
        ? <button className="warn" id="hist-delete" onClick={() => setConfirm(true)}>{tr('Partie löschen', 'Delete game')}</button>
        : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-delete-yes" onClick={() => act().deleteHistoryGame(id)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
    </div>
  );
}
