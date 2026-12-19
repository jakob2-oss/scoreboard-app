import { useState } from 'react';
import { tr } from '../i18n';
import type { GameEvent } from '../model/types';
import { useApp } from '../store';
import { communityEnabled } from './config';
import { toUuid } from './map';
import { isMemberOnly, isSharedEvent, sharedSeries } from './seriesSync';
import { isDemo } from './useCommunity';
import { useLiveMe } from './useLive';

/** Gemeinsame Serie: wer leitet, Leitung abgeben oder (wenn frei) übernehmen. Ohne Freunde in der Serie: nichts. */
export function SeriesLead({ ev }: { ev: GameEvent }) {
  if (!communityEnabled() && !isDemo()) return null;
  return <Lead ev={ev} />;
}

function Lead({ ev }: { ev: GameEvent }) {
  const { players, history } = useApp();
  const me = useLiveMe();
  const [, redraw] = useState(0);
  const [pick, setPick] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!me || !isSharedEvent(ev, players, history)) return null;
  const id = toUuid(ev.id);
  const lead = sharedSeries.has(id) ? sharedSeries.get(id)! : me;
  const json = JSON.stringify(ev);
  const members = players.filter(p => p.linkedUserId && !p.self && json.includes(`"${p.id}"`));
  const leadName = lead === me ? tr('Du', 'You') : lead ? members.find(p => p.linkedUserId === lead)?.name ?? '?' : tr('Niemand', 'Nobody');
  const run = async (f: (api: import('./account').AccountApi) => Promise<void>, next: string) => {
    setMsg(null);
    try {
      if (!isDemo()) { const [{ getClient }, { accountApi }] = await Promise.all([import('./client'), import('./account')]); await f(accountApi(await getClient())); }
      sharedSeries.set(id, next); setPick(false); redraw(x => x + 1);
    } catch { setMsg(tr('Gerade keine Verbindung', 'No connection right now')); }
  };
  return (
    <div className="group series-lead" id="series-lead">
      <div className="eyebrow">{tr('Leitung', 'Organiser')}</div>
      <div className="menu-list">
        <div className="lead-row"><span id="lead-name">{leadName}</span>
          {lead === me && members.length > 0 && <button className="lead-act" id="lead-hand" aria-expanded={pick} onClick={() => setPick(!pick)}>{tr('Abgeben', 'Hand over')}</button>}
          {lead === null && <button className="lead-act" id="lead-take" onClick={() => run(api => api.takeOverSeries(id), me)}>{tr('Übernehmen', 'Take over')}</button>}
        </div>
        {pick && members.map(p => (
          <button key={p.id} className="lead-pick" onClick={() => run(api => api.handOverSeries(id, p.linkedUserId!), p.linkedUserId!)}>{p.name}</button>
        ))}
      </div>
      {msg && <p className="invite-msg" role="status">{msg}</p>}
    </div>
  );
}

/** true, wenn ich in dieser gemeinsamen Serie nur Mitglied bin (dann kein Aufbau, keine Einstellungen) */
export function useMemberOnly(ev: GameEvent | undefined) {
  const me = useLiveMe();
  return !!ev && (communityEnabled() || isDemo()) && isMemberOnly(ev, me);
}
