import { useState } from 'react';
import { plural, tr } from '../i18n';
import { act, useApp } from '../store';
import type { Player } from '../model/types';
import { friendFace, useCommunity, isDemo } from './useCommunity';
import { Avatar } from '../ui/Avatar';

/** „An Freund übertragen“ auf der Bearbeiten-Seite eines lokalen Spielers. Ohne Konto: nichts. */
export function TransferRow({ p }: { p: Player }) {
  const c = useCommunity();
  const [open, setOpen] = useState(false);
  // Schon übertragen: gehört dem Freund, nur er selbst ändert etwas
  if (!c.userId || p.self || p.linkedUserId) return null;
  return (
    <>
      <div className="menu-list">
        <button className="row" id="pe-transfer" onClick={() => setOpen(true)}>
          <span className="t"><b>{tr('An Freund übertragen', 'Transfer to friend')}</b></span>
        </button>
      </div>
      {open && <TransferSheet p={p} c={c} close={() => setOpen(false)} />}
    </>
  );
}

function TransferSheet({ p, c, close }: { p: Player; c: ReturnType<typeof useCommunity>; close: () => void }) {
  const { history, players } = useApp();
  const [pick, setPick] = useState<string | null>(p.linkedUserId ?? null);
  const n = history.filter(g => g.results.some(r => r.playerId === p.id)).length;
  const friend = c.friends.find(f => f.id === pick);
  const go = async () => {
    if (!friend) return;
    // Übertragen geht nur mit Verbindung: der Freund bekommt die Partien sofort
    if (!isDemo() && !navigator.onLine) { act().notify(tr('Gerade keine Verbindung', 'No connection right now')); return; }
    act().linkPlayer(p.id, friend.id);
    close();
    if (isDemo()) return;
    const [{ createOutbox }, { queueGamesOf, pushNow }] = await Promise.all([import('./outbox'), import('./share')]);
    const outbox = createOutbox();
    const me = c.userId;
    const linked = players.map(x => (x.id === p.id ? { ...x, linkedUserId: friend.id } : x));
    await queueGamesOf(p.id, linked, x => (x.self ? me : x.linkedUserId ?? null), outbox);
    await pushNow(outbox).catch(() => { /* offline: geht später raus */ });
  };
  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="bsheet" role="dialog" aria-label={tr(`${p.name} übertragen an`, `Transfer ${p.name} to`)} id="transfer"><div className="grab" />
        <div className="sheet-body">
          <h3>{tr(`${p.name} übertragen an`, `Transfer ${p.name} to`)}</h3>
          {c.friends.length
            ? <div className="list">{c.friends.map(f => (
                <button key={f.id} className="row person-row" aria-pressed={pick === f.id} onClick={() => setPick(f.id)}>
                  <Avatar p={friendFace(f)} big />
                  <span className="t"><b>{f.name}</b></span><span className={'pick-dot' + (pick === f.id ? ' on' : '')} />
                </button>))}</div>
            : <div className="card empty"><p>{tr('Noch keine Freunde', 'No friends yet')}</p></div>}
          {friend && <p className="transfer-note"><b>{plural(n, 'Partie', 'Partien', 'game', 'games')}</b> {tr(`mit ${p.name} zählen dann für ${friend.name}, und ${friend.name} sieht diese Partien.`, `with ${p.name} then count for ${friend.name}, who can see them.`)}</p>}
          <button className="primary" id="transfer-go" disabled={!friend || friend.id === p.linkedUserId} onClick={go}>{tr('Übertragen', 'Transfer')}</button>
        </div>
      </div>
    </>
  );
}
