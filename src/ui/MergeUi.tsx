import { useState } from 'react';
import { plural, tr } from '../i18n';
import { act, isFriendP, useApp } from '../store';
import type { Player } from '../model/types';
import { Avatar } from './Avatar';

/** „Zusammenführen“ auf der Bearbeiten-Seite: ein doppelt angelegter Spieler geht in einem anderen auf */
export function MergeRow({ p }: { p: Player }) {
  const { players, history } = useApp();
  const [open, setOpen] = useState(false);
  if (p.self || isFriendP(p)) return null;
  // Wer schon mit p in einer Partie saß, ist sicher jemand anderes
  const together = new Set(history.filter(g => g.results.some(r => r.playerId === p.id)).flatMap(g => g.results.map(r => r.playerId)));
  const others = players.filter(x => x.id !== p.id && !isFriendP(x) && !together.has(x.id))
    .sort((a, b) => Number(!!b.self) - Number(!!a.self) || a.name.localeCompare(b.name));
  if (!others.length) return null;
  return (
    <>
      <div className="menu-list">
        <button className="row" id="pe-merge" onClick={() => setOpen(true)}>
          <span className="t"><b>{tr('Mit anderem Spieler zusammenführen', 'Merge with another player')}</b></span>
        </button>
      </div>
      {open && <MergeSheet p={p} others={others} n={history.filter(g => g.results.some(r => r.playerId === p.id)).length} close={() => setOpen(false)} />}
    </>
  );
}

function MergeSheet({ p, others, n, close }: { p: Player; others: Player[]; n: number; close: () => void }) {
  const [pick, setPick] = useState<string | null>(null);
  const keep = others.find(x => x.id === pick);
  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="bsheet" role="dialog" aria-label={tr(`${p.name} zusammenführen mit`, `Merge ${p.name} with`)} id="merge"><div className="grab" />
        <div className="sheet-body">
          <h3>{tr(`${p.name} zusammenführen mit`, `Merge ${p.name} with`)}</h3>
          <div className="list merge-list">{others.map(x => (
            <button key={x.id} className="row person-row" data-pid={x.id} aria-pressed={pick === x.id} onClick={() => setPick(x.id)}>
              <Avatar p={x} big />
              <span className="t"><b>{x.name}</b></span><span className={'pick-dot' + (pick === x.id ? ' on' : '')} />
            </button>))}</div>
          {keep && <p className="transfer-note"><b>{plural(n, 'Partie', 'Partien', 'game', 'games')}</b> {tr(`von ${p.name} zählen dann für ${keep.name}, ${p.name} verschwindet aus der Liste.`, `of ${p.name} then count for ${keep.name}, and ${p.name} leaves the list.`)}</p>}
          <button className="primary" id="merge-go" disabled={!keep} onClick={() => { if (keep) { close(); void act().mergePlayer(p.id, keep.id); } }}>{tr('Zusammenführen', 'Merge')}</button>
        </div>
      </div>
    </>
  );
}
