import { Qr } from './Qr';
import { useEffect, useState } from 'react';
import { tr } from '../i18n';
import type { Community, Friend } from './useCommunity';
import { normalizeCode } from './account';
import { useApp } from '../store';
import { Avatar } from '../ui/Avatar';
import { FriendProfile } from './FriendProfile';

const initial = (n: string) => n.trim().charAt(0).toUpperCase() || '?';
function FriendAvatar({ f }: { f: Friend }) {
  return <span className="av big" style={{ background: f.color ?? 'var(--fill-2)' }} aria-hidden="true">{initial(f.name)}</span>;
}

/** Liste der Freunde im Spieler-Tab */
export function FriendsList({ c, onAdd }: { c: Community; onAdd: () => void }) {
  if (!c.friends.length) return (
    <div className="card empty" id="friends-empty"><p>{tr('Noch keine Freunde', 'No friends yet')}</p>
      <button className="primary" id="friends-add-empty" onClick={onAdd}>{tr('Freund hinzufügen', 'Add friend')}</button></div>
  );
  return (
    <div className="list" id="friends-list">
      {c.friends.map(f => <FriendRow key={f.id} f={f} />)}
    </div>
  );
}

/** Blatt „Freund hinzufügen“: eigener Code, Link teilen, Code eines Freundes eingeben */
export function AddFriendSheet({ c, close }: { c: Community; close: () => void }) {
  const [inv, setInv] = useState<{ code: string; link: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { c.api?.createFriendInvite().then(setInv).catch(() => setMsg(tr('Gerade keine Verbindung', 'No connection right now'))); }, [c.api]);
  const share = async () => {
    if (!inv) return;
    const text = tr(`Spiel mit mir bei Oina no? Code ${inv.code}`, `Play with me on Oina no? Code ${inv.code}`);
    try {
      const { Share } = await import('@capacitor/share');
      if ((await Share.canShare()).value) { await Share.share({ text, url: inv.link }); return; }
    } catch { /* Web */ }
    if (navigator.share) await navigator.share({ text, url: inv.link }).catch(() => {});
    else await navigator.clipboard?.writeText(`${text}\n${inv.link}`);
  };
  const accept = async () => {
    const n = normalizeCode(code); if (!n || !c.api) return;
    try { await c.api.acceptInvite(n); setCode(''); c.refresh(); close(); }
    catch { setMsg(tr('Code ungültig', 'Invalid code')); }
  };
  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="bsheet" role="dialog" aria-label={tr('Freund hinzufügen', 'Add friend')} id="add-friend"><div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Freund hinzufügen', 'Add friend')}</h3>
          {inv ? <Qr text={inv.link} id="invite-qr" label={tr('QR-Code der Einladung', 'Invite QR code')} /> : <div className="qr" />}
          <div className="invite-code" id="invite-code">{inv?.code ?? '… …'}</div>
          <button className="primary" id="invite-share" disabled={!inv} onClick={share}>{tr('Link teilen', 'Share link')}</button>
          <div className="eyebrow">{tr('Code von einem Freund', 'Code from a friend')}</div>
          <form className="add-row" onSubmit={e => { e.preventDefault(); accept(); }}>
            <input id="friend-code" value={code} onChange={e => { setCode(e.target.value); setMsg(null); }} placeholder="ABC 1234"
              autoComplete="off" autoCapitalize="characters" maxLength={9} aria-label={tr('Code', 'Code')} />
            <button type="submit" id="friend-code-add" disabled={!normalizeCode(code)}>{tr('Hinzufügen', 'Add')}</button>
          </form>
          {msg && <p className="invite-msg" role="status">{msg}</p>}
        </div>
      </div>
    </>
  );
}

/** Freund mit übertragenem lokalen Spieler: Profil mit allen bisherigen Partien */
function FriendRow({ f }: { f: Friend }) {
  const { players } = useApp();
  const [open, setOpen] = useState(false);
  const local = players.find(p => p.linkedUserId === f.id && !p.self);
  return (<>
    <button className="row person-row" onClick={() => setOpen(true)}>
      {local?.photo ? <Avatar p={local} big /> : <FriendAvatar f={f} />}<span className="t"><b>{f.name}</b></span>
    </button>
    {open && <FriendProfile f={f} close={() => setOpen(false)} />}
  </>);
}
