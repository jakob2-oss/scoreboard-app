import { useEffect, useState, useSyncExternalStore } from 'react';
import { tr } from '../i18n';
import type { GameState } from '../game/engine';
import { act, useApp } from '../store';
import { communityEnabled } from './config';
import { seatIdOf } from './map';
import { Qr } from './Qr';
import { isDemo, useCommunity } from './useCommunity';

/** Eintrag „Mitspielen“ im Spielmenü: QR-Code für einen Platz ohne Konto. Wer ihn scannt, übernimmt den Platz
 *  und ist danach mit dem Gastgeber befreundet (accept_invite, Art „seat“). Ohne Konto: nichts. */
export function JoinItem({ g }: { g: GameState }) {
  if (!communityEnabled() && !isDemo()) return null;
  return <Join g={g} />;
}

// Das Blatt liegt nicht im Spielmenü, sondern ersetzt es (JoinHost auf dem Spielbildschirm)
let openFor: string | null = null; const subs = new Set<() => void>();
const setOpen = (v: string | null) => { openFor = v; subs.forEach(f => f()); };
const useOpen = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => openFor);
// Plätze lokaler Spieler, nach dem aktuellen Stand der Spielerliste (nicht der Kopie in der Partie): ich und Freunde nie
const localSeats = (g: GameState, players: GameState['players']) =>
  players.filter(p => !p.self && !p.linkedUserId && g.game.seats.some(s => s.playerId === p.id));

function Join({ g }: { g: GameState }) {
  const c = useCommunity();
  const { players } = useApp();
  if (!c.userId || !localSeats(g, players).length) return null;
  return <button id="open-join" onClick={() => { act().closeSheet(); setOpen(c.userId); }}>{tr('Mitspielen', 'Join in')}</button>;
}

export function JoinHost() {
  const me = useOpen();
  const { game, players } = useApp();
  if (!me || !game || !localSeats(game, players).length) return null;
  return <JoinSheet g={game} me={me} local={localSeats(game, players)} close={() => setOpen(null)} />;
}

function JoinSheet({ g, me, local, close }: { g: GameState; me: string; local: GameState['players']; close: () => void }) {
  const { players } = useApp();
  const [pick, setPick] = useState(local[0].id);
  const [link, setLink] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let live = true; setLink(null); setMsg(null);
    (async () => {
      const seat = seatIdOf(g.game.id, pick);
      if (isDemo()) return `https://jakob2-oss.github.io/scoreboard-app/einladung.html#${seat.replace(/-/g, '')}`;
      // Partie erst auf den Server bringen, damit es den Platz gibt
      const [{ createOutbox }, live2, { pushNow }, { getClient }, { accountApi }] = await Promise.all([
        import('./outbox'), import('./live'), import('./share'), import('./client'), import('./account')]);
      const outbox = createOutbox();
      await live2.queueGameState({ ...g, players }, me, outbox);
      await pushNow(outbox);
      return (await accountApi(await getClient()).createSeatInvite(seat)).link;
    })().then(l => { if (live) setLink(l); }).catch(() => { if (live) setMsg(tr('Gerade keine Verbindung', 'No connection right now')); });
    return () => { live = false; };
  }, [pick]);
  const name = local.find(p => p.id === pick)?.name ?? '';
  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="bsheet" role="dialog" aria-label={tr('Mitspielen', 'Join in')} id="join-sheet"><div className="grab" />
        <div className="sheet-body">
          <h3>{local.length > 1 ? tr('Mitspielen', 'Join in') : tr(`Platz für ${name}`, `Seat for ${name}`)}</h3>
          {local.length > 1 && <div className="chips join-pick">
            {local.map(p => <button key={p.id} className="chip" aria-pressed={p.id === pick} onClick={() => setPick(p.id)}>{p.name}</button>)}
          </div>}
          {link ? <Qr text={link} id="join-qr" label={tr(`QR-Code für den Platz von ${name}`, `QR code for ${name}'s seat`)} />
            : msg ? <p className="invite-msg" role="status">{msg}</p> : <div className="qr" />}
        </div>
      </div>
    </>
  );
}
