import type { GameEvent, Player } from '../model/types';
import type { HistGame } from '../game/stats';
import { uid as newId } from '../lib/id';
import { PLAYER_COLORS } from '../lib/color';
import { toUuid, uuidFrom } from './map';
import { recall, remember } from './offline';
import type { Outbox } from './outbox';
import { eventToRemote, membersOf, peopleOf, remoteToEvent, type RemoteSeries, type SeriesPerson } from './series';

/** Serien auf dem Server: ID → Leitung (owner_id). Erst wenn eine Serie dort steht, bekommen Partien ihre series_id. */
export const sharedSeries = new Map<string, string | null>();
const sent = new Map<string, string>();
const OWNERS = 'seriesOwners';
// Stand der letzten Sitzung, bis der Server antwortet (offline gestartet: Mitglied bleibt Mitglied)
for (const [id, owner] of Object.entries(recall<Record<string, string | null>>(OWNERS) ?? {})) sharedSeries.set(id, owner);
let ownersLoaded = false;
/** Nur für Tests: Leitung als bekannt markieren oder vergessen */
export function setOwnersLoaded(v: boolean) { ownersLoaded = v; }

/** Alle Serien, die ich sehen darf, samt Leitung. Erst danach ist klar, ob eine Serie auf dem Server steht und wem
 *  sie gehört; vorher sendet das Gerät keine Serie (sonst hielte sich ein Mitglied nach einem Neustart für die Leitung). */
export async function loadOwners(): Promise<void> {
  const c = await (await import('./client')).getClient();
  const { data, error } = await c.from('series').select('id, owner_id');
  if (error) throw new Error(error.message);
  for (const r of (data ?? []) as { id: string; owner_id: string | null }[]) sharedSeries.set(r.id, r.owner_id ?? null);
  ownersLoaded = true;
  remember(OWNERS, Object.fromEntries(sharedSeries));
}

/** Gemeinsam ist eine Serie, sobald ein Freund mitspielt. */
/** Gemeinsam ist eine Serie, sobald ein Freund mit Konto dazugehört, in der Serie selbst oder in einer ihrer Partien */
export const isSharedEvent = (ev: GameEvent, players: Player[], history: HistGame[] = []) =>
  peopleOf(ev, players, history).some(p => !!p.linkedUserId && !p.self);

/** Gemeinsame Serien vormerken, die ich leite (oder die noch nicht auf dem Server stehen). Liefert die Anzahl. */
export async function queueSeries(events: GameEvent[], players: Player[], me: string, outbox: Outbox, history: HistGame[] = []): Promise<number> {
  let n = 0;
  if (!ownersLoaded) return 0;
  for (const ev of events) {
    if (ev.deletedAt || !isSharedEvent(ev, players, history)) continue;
    const id = toUuid(ev.id), owner = sharedSeries.get(id);
    if (owner !== undefined && owner !== me) continue; // jemand anderes leitet
    // Neu senden, wenn sich die Serie ändert oder ein Teilnehmer ein Konto bekommt (Übertragen)
    // Titelbild verkleinert mit; ein Zeichen dafür im Merker, damit ein neues Bild die Serie neu sendet
    const banner = ev.bannerPhoto ? await smallBanner(ev.bannerPhoto) : null;
    const sig = ev.updatedAt + '|' + peopleOf(ev, players, history).map(p => (p.self ? 'ich' : p.linkedUserId ?? '')).join()
      + '|' + (ev.bannerPhoto ? uuidFrom('banner', ev.bannerPhoto) : '') + '|b1';
    // Schon gesendet (auch in einer früheren Sitzung): nicht jedes Mal samt Bild neu
    if (sent.get(id) === sig || (owner === me && recall<string>('seriesSent:' + id) === sig)) { sent.set(id, sig); continue; }
    const r = eventToRemote(ev, players, p => (p.self ? me : p.linkedUserId ?? null), history, banner);
    const { updated_at: _u, ...row } = r; void _u;
    await outbox.put('series', id, row, ev.updatedAt);
    for (const u of [me, ...membersOf(r, me)]) await outbox.put('series_members', `${id}:${u}`, { series_id: id, user_id: u }, ev.updatedAt);
    sent.set(id, sig); remember('seriesSent:' + id, sig); n++;
  }
  return n;
}

const shrunk = new Map<string, string | null>();
async function smallBanner(photo: string): Promise<string | null> {
  const k = uuidFrom('banner', photo);
  if (!shrunk.has(k)) shrunk.set(k, await (await import('../lib/photo')).shrinkPhoto(photo).catch(() => null));
  return shrunk.get(k)!;
}

/** Nach erfolgreichem Senden: Serien gelten als geteilt, ich leite sie. */
export function markSent(events: GameEvent[], me: string) {
  for (const ev of events) { const id = toUuid(ev.id); if (sent.has(id) && !sharedSeries.has(id)) sharedSeries.set(id, me); }
  remember(OWNERS, Object.fromEntries(sharedSeries));
}

/** Geänderte Serien holen. Liefert die neue Fassung und neu angelegte Spieler für den Store. */
export async function pullSeries(me: string, outbox: Outbox, events: GameEvent[], players: Player[]) {
  const c = await (await import('./client')).getClient();
  const since = (await outbox.getCursor('series')) ?? '1970-01-01T00:00:00Z';
  const { data, error } = await c.from('series').select('*').gt('updated_at', since).order('updated_at').limit(200);
  if (error) throw new Error(error.message);
  const out: { ev: GameEvent; created: Player[]; fresh?: boolean }[] = [];
  let newest = since;
  for (const r of (data ?? []) as RemoteSeries[]) {
    if (r.updated_at > newest) newest = r.updated_at;
    sharedSeries.set(r.id, r.owner_id ?? null);
    const old = events.find(e => toUuid(e.id) === r.id);
    if (r.owner_id === me && old) continue; // meine eigene Serie: das Gerät ist die Quelle
    // Als Mitglied gilt immer der Stand der Leitung, auch wenn hier inzwischen etwas geändert wurde (das kam nie an)
    if (old && old.updatedAt === r.updated_at) continue;
    const res = applyRemoteSeries(r, me, players, old);
    out.push(old ? res : { ...res, fresh: true });
    players = [...players, ...res.created];
  }
  await outbox.setCursor('series', newest);
  return out;
}

export function applyRemoteSeries(r: RemoteSeries, me: string, players: Player[], old?: GameEvent) {
  const created: Player[] = [];
  const now = new Date().toISOString();
  const playerFor = (s: SeriesPerson) => {
    const all = [...players.filter(p => !p.deletedAt), ...created];
    const hit = s.user_id === me ? all.find(p => p.self)
      : s.user_id ? all.find(p => p.linkedUserId === s.user_id)
      : all.find(p => !p.linkedUserId && !p.self && p.name.toLowerCase() === s.name.toLowerCase());
    if (hit) return hit.id;
    const p: Player = { id: newId(), name: s.name.slice(0, 18), color: s.color ?? PLAYER_COLORS[all.length % PLAYER_COLORS.length],
      linkedUserId: s.user_id, self: s.user_id === me ? true : undefined, createdAt: now, updatedAt: now };
    created.push(p); return p.id;
  };
  return { ev: remoteToEvent(r, playerFor, old), created };
}

/** Nach dem Senden als Leitung: Mitglieder, die nicht mehr in der Serie vorkommen, austragen. */
export async function syncMembers(events: GameEvent[], players: Player[], me: string, history: HistGame[] = []) {
  const c = await (await import('./client')).getClient();
  for (const ev of events) {
    const id = toUuid(ev.id);
    if (ev.deletedAt || sharedSeries.get(id) !== me) continue;
    const want = new Set([me, ...membersOf(eventToRemote(ev, players, p => (p.self ? me : p.linkedUserId ?? null), history), me)]);
    const { data } = await c.from('series_members').select('user_id').eq('series_id', id);
    const gone = ((data ?? []) as { user_id: string }[]).map(r => r.user_id).filter(u => !want.has(u));
    if (gone.length) await c.from('series_members').delete().eq('series_id', id).in('user_id', gone);
  }
}

/** Serie auf dem Gerät gelöscht: als Leitung auf dem Server löschen, als Mitglied austreten. */
export async function dropSeries(id: string, me: string) {
  if (!sharedSeries.has(id)) return;
  const c = await (await import('./client')).getClient();
  const res = sharedSeries.get(id) === me
    ? await c.from('series').delete().eq('id', id)
    : await c.from('series_members').delete().eq('series_id', id).eq('user_id', me);
  if (!res.error) { sharedSeries.delete(id); sent.delete(id); }
}

/** Mitglied, aber nicht Leitung: Aufbau und Einstellungen gehören der Leitung. */
export const isMemberOnly = (ev: GameEvent, me: string | null) => {
  if (!me) return false;
  const owner = sharedSeries.get(toUuid(ev.id));
  return owner !== undefined && owner !== me;
};
