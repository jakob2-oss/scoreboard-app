import { useSyncExternalStore } from 'react';
import type { GameEvent } from '../model/types';
import type { HistGame } from '../game/stats';
import { toUuid } from './map';
import { recall, remember } from './offline';
import { sharedSeries } from './seriesSync';

/** Partie aus einer Serie nehmen (docs/ARCHITEKTUR.md, „Serien“). Wer darf was:
 *  - local: Serie nur auf diesem Gerät, ich entscheide allein
 *  - lead: ich leite die gemeinsame Serie, der Vermerk steht in der Serie (removed) und gilt überall
 *  - scorer: ich habe die Partie eingetragen, der Vermerk geht mit der Partie (leftFrom), die Leitung übernimmt ihn
 *  - ask: weder noch, die Leitung bekommt eine Anfrage (Tabelle series_requests) */
export type RemoveWay = 'local' | 'lead' | 'scorer' | 'ask';

export function removeWay(ev: GameEvent, h: Pick<HistGame, 'scorer'>, me: string | null): RemoveWay {
  const owner = sharedSeries.get(toUuid(ev.id));
  if (!me || owner === undefined) return 'local';
  if (owner === me) return 'lead';
  if (!h.scorer || h.scorer === me) return 'scorer';
  return 'ask';
}

export interface LeadRequest { id: string; series_id: string; game_id: string; user_id: string; created_at: string }
interface Ask { series_id: string; game_id: string }
const PENDING = 'askLead';

/** Anfrage vormerken und gleich senden; ohne Netz geht sie beim nächsten Abgleich raus */
export async function askLead(eventId: string, gameId: string): Promise<boolean> {
  const ask = { series_id: toUuid(eventId), game_id: toUuid(gameId) };
  const list = recall<Ask[]>(PENDING) ?? [];
  if (!list.some(a => a.series_id === ask.series_id && a.game_id === ask.game_id)) remember(PENDING, [...list, ask]);
  return flushAsks();
}

/** Vorgemerkte Anfragen senden. Liefert true, wenn nichts mehr offen ist. */
export async function flushAsks(): Promise<boolean> {
  const list = recall<Ask[]>(PENDING) ?? [];
  if (!list.length) return true;
  try {
    const c = await (await import('./client')).getClient();
    const { error } = await c.from('series_requests').upsert(list, { onConflict: 'series_id,game_id,user_id,kind', ignoreDuplicates: true });
    if (error) return false;
    // Nur die gesendeten austragen (inzwischen könnte eine neue dazugekommen sein)
    const now = recall<Ask[]>(PENDING) ?? [];
    remember(PENDING, now.filter(a => !list.some(x => x.series_id === a.series_id && x.game_id === a.game_id)));
    return true;
  } catch { return false; }
}

// Offene Anfragen an mich als Leitung, für die Serienseite
let open: LeadRequest[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const useLeadRequests = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => open);
/** Nur für Tests */
export function setRequests(l: LeadRequest[]) { open = l; emit(); }

/** Anfragen an Serien holen, die ich leite. Liefert die neu hinzugekommenen. */
export async function loadRequests(me: string): Promise<LeadRequest[]> {
  const c = await (await import('./client')).getClient();
  const { data, error } = await c.from('series_requests').select('*').order('created_at');
  if (error) return []; // Tabelle fehlt (ältere Datenbank) oder offline: nichts Neues
  const mine = ((data ?? []) as LeadRequest[]).filter(r => sharedSeries.get(r.series_id) === me && r.user_id !== me);
  const fresh = mine.filter(r => !open.some(o => o.id === r.id));
  const same = mine.length === open.length && !fresh.length;
  if (!same) { open = mine; emit(); }
  return fresh;
}

/** Anfrage erledigt (entfernt oder behalten) */
export async function settleRequest(id: string): Promise<void> {
  open = open.filter(r => r.id !== id); emit();
  const c = await (await import('./client')).getClient();
  await c.from('series_requests').delete().eq('id', id);
}

/** Partie mit ihrem Vermerk (leftFrom) gleich senden; ohne Netz bleibt sie in der Warteschlange */
export async function pushGame(gameId: string, me: string): Promise<void> {
  const [{ queueGames, pushNow }, { createOutbox }, { appState }] = await Promise.all([import('./share'), import('./outbox'), import('../store')]);
  const outbox = createOutbox();
  await queueGames(g => g.id === gameId, appState().players, p => (p.self ? me : p.linkedUserId ?? null), outbox, undefined, true);
  await pushNow(outbox).catch(() => undefined);
}

/** Partie aus ihren Serien nehmen, je Serie auf dem erlaubten Weg. Liefert die Namen der Leitungen, die gefragt wurden. */
export async function takeOut(h: HistGame, evs: GameEvent[], me: string | null): Promise<string[]> {
  const { act, appState } = await import('../store');
  const asked: string[] = [];
  let left = false;
  for (const ev of evs) {
    const way = removeWay(ev, h, me);
    if (way === 'ask') {
      await askLead(ev.id, h.id);
      const lead = sharedSeries.get(toUuid(ev.id));
      asked.push(appState().players.find(p => !!lead && p.linkedUserId === lead)?.name ?? '');
      continue;
    }
    await act().removeFromSeries(h.id, ev.id, way);
    if (way === 'scorer') left = true;
  }
  if (left && me) await pushGame(h.id, me);
  return asked;
}
