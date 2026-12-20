import { isLive } from './live';
import type { PzDb } from '../db';
import type { Game, Player } from '../model/types';
import { seatIdOf } from './map';

/** Kontosicherung: alle eigenen Daten des Geräts in public.user_backup (Migration 011), damit jedes Gerät
 *  mit demselben Konto denselben Stand hat. Je Datensatz gewinnt der neuere Stand, gelöscht wird nur markiert. */

export const KINDS = ['players', 'games', 'rounds', 'entries', 'templates', 'results', 'events', 'tallies'] as const;
export type Kind = typeof KINDS[number];
type Row = Record<string, unknown>;
export interface RemoteRow { kind: Kind; row_id: string; data: Row; client_updated_at: string; updated_at: string }

/** Schalter in den Kontoeinstellungen, ab Werk an. Gilt je Gerät. */
const KEY = 'oinano.backup';
export const backupOn = () => { try { return globalThis.localStorage?.getItem(KEY) !== '0'; } catch { return true; } };
export const setBackupOn = (on: boolean) => { try { globalThis.localStorage?.setItem(KEY, on ? '1' : '0'); } catch { /* privat */ } };

const pk = (k: Kind) => (k === 'templates' ? 'key' : 'id');
/** Stand eines Datensatzes; eigene Spiele kennen auch „zuletzt gespielt“ */
export const stampOf = (r: Row) => [r.updatedAt, r.lastUsedAt, r.createdAt].map(x => (typeof x === 'string' ? x : '')).reduce((a, b) => (b > a ? b : a), '');
/** Zu große Zeilen ohne Original-Fotos (der Ausschnitt bleibt) */
const MAX = 900_000;
export function slim(r: Row): Row | null {
  if (JSON.stringify(r).length <= MAX) return r;
  const { photoSrc: _a, bannerSrc: _b, ...rest } = r; void _a; void _b;
  return JSON.stringify(rest).length <= MAX ? rest : null;
}

interface Meta { get(k: string): Promise<string | undefined>; set(k: string, v: string): Promise<void> }
// Supabase-Client, nur was hier gebraucht wird
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = { from(t: string): any };

/** Vom Server holen: nur Neueres übernehmen. Liefert die übernommenen Schlüssel (kind:id → Stand). */
export async function pullBackup(c: Client, db: PzDb, uid: string, meta: Meta): Promise<Map<string, string>> {
  const got = new Map<string, string>();
  let since = (await meta.get(`backup:down:${uid}`)) ?? '1970-01-01T00:00:00Z';
  for (;;) {
    const { data, error } = await c.from('user_backup').select('kind,row_id,data,client_updated_at,updated_at')
      .eq('user_id', uid).gt('updated_at', since).order('updated_at').limit(500);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as RemoteRow[];
    if (!rows.length) break;
    await db.transaction('rw', KINDS.map(k => db.table(k)), async () => {
      for (const r of rows) {
        if (!KINDS.includes(r.kind) || !r.data || typeof r.data !== 'object') continue;
        // Live-Partien kommen über den Zettel (live.ts), nicht über die Sicherung
        const gameOf = r.kind === 'games' ? r.row_id : r.kind === 'rounds' || r.kind === 'entries' ? (r.data as Row).gameId : null;
        if (typeof gameOf === 'string' && isLive(gameOf)) continue;
        const old = await db.table(r.kind).get(r.row_id) as Row | undefined;
        const stamp = stampOf(r.data);
        if (old && stampOf(old) >= stamp) continue;
        // Original-Fotos, die nicht mitkamen, auf dem Gerät behalten
        await db.table(r.kind).put({ ...(old?.photoSrc ? { photoSrc: old.photoSrc } : {}), ...(old?.bannerSrc ? { bannerSrc: old.bannerSrc } : {}), ...r.data, [pk(r.kind)]: r.row_id });
        got.set(`${r.kind}:${r.row_id}`, stamp);
      }
    });
    since = rows[rows.length - 1].updated_at;
    await meta.set(`backup:down:${uid}`, since);
    if (rows.length < 500) break;
  }
  return got;
}

/** Geänderte Datensätze seit dem letzten Senden hochladen. `skip`: eben erst geholt, nicht zurückschicken. */
export async function pushBackup(c: Client, db: PzDb, uid: string, meta: Meta, skip = new Map<string, string>()): Promise<number> {
  const since = (await meta.get(`backup:up:${uid}`)) ?? '';
  let top = since, n = 0;
  const batch: Row[] = []; let size = 0;
  const flush = async () => {
    if (!batch.length) return;
    const { error } = await c.from('user_backup').upsert(batch.splice(0), { onConflict: 'user_id,kind,row_id' });
    if (error) throw new Error(error.message);
    size = 0;
  };
  for (const kind of KINDS) {
    const t = db.table(kind);
    // Mit Index nur das Neuere; eigene Spiele und Ergebnisse sind wenige, die ganz durchsehen
    const rows = (kind === 'templates' || kind === 'results' || !since ? await t.toArray() : await t.where('updatedAt').above(since).toArray()) as Row[];
    for (const r of rows) {
      const stamp = stampOf(r), id = r[pk(kind)];
      if (typeof id !== 'string' || !stamp || stamp <= since) continue;
      if (stamp > top) top = stamp;
      if (skip.get(`${kind}:${id}`) === stamp) continue;
      const data = slim(r); if (!data) continue;
      batch.push({ user_id: uid, kind, row_id: id, data, client_updated_at: stamp });
      size += JSON.stringify(data).length; n++;
      if (batch.length >= 400 || size > 1_500_000) await flush();
    }
  }
  await flush();
  if (top > since) await meta.set(`backup:up:${uid}`, top);
  return n;
}

/** Derselbe Mensch zweimal (von zwei Geräten): ich, ein Freund mit Konto, ein lokaler Spieler mit gleichem Namen */
const who = (p: Player, uid?: string) => (p.self || (!!uid && p.linkedUserId === uid) ? 'ich' : p.linkedUserId ? 'u:' + p.linkedUserId : 'n:' + p.name.trim().toLowerCase());

/** Doppelte Spieler zusammenführen: der ältere bleibt, Verweise in Partien, Ergebnissen, Serien und Strichlisten
 *  zeigen danach auf ihn, der andere ist gelöscht (mergedIntoId). Jedes Gerät kommt so zum selben Ergebnis.
 *  Liefert die Zahl geänderter Datensätze. */
export async function mergeDuplicates(db: PzDb, now = new Date().toISOString(), uid?: string): Promise<number> {
  const all = await db.players.toArray();
  const map = new Map<string, string>();
  const changed: Player[] = [];
  const groups = new Map<string, Player[]>();
  for (const p of all) if (!p.deletedAt) groups.set(who(p, uid), [...(groups.get(who(p, uid)) ?? []), p]);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const [keep, ...rest] = list;
    const aliases = new Set([...(keep.aliases ?? [])]);
    let photo = keep.photo ?? null;
    for (const d of rest) {
      map.set(d.id, keep.id); aliases.add(d.id); (d.aliases ?? []).forEach(a => aliases.add(a));
      if (!photo && d.photo) photo = d.photo;
      changed.push({ ...d, self: undefined, deletedAt: now, updatedAt: now, mergedIntoId: keep.id });
    }
    // Ich: der bleibende Spieler ist „Das bin ich“, auch wenn er bisher nur mit meinem Konto verknüpft war
    const self = list.some(p => p.self) ? true : keep.self;
    changed.push({ ...keep, aliases: [...aliases], photo, self, updatedAt: now });
  }
  // Schon früher zusammengeführte (auch von einem anderen Gerät): Verweise ebenso umschreiben
  for (const p of all) if (p.mergedIntoId && !map.has(p.id)) map.set(p.id, p.mergedIntoId);
  const to = (id: string) => { let x = id; for (let i = 0; i < 10 && map.has(x); i++) x = map.get(x)!; return x; };
  for (const id of [...map.keys()]) map.set(id, to(id));
  if (!map.size) return 0;
  const ids = [...map.keys()];
  // IDs sind UUIDs: im Text ersetzen trifft nur echte Verweise
  const swap = <T,>(r: T): T => {
    let s = JSON.stringify(r);
    for (const [a, b] of map) if (s.includes(a)) s = s.split(a).join(b);
    return JSON.parse(s) as T;
  };
  const hits = (r: unknown) => { const s = JSON.stringify(r); return ids.some(a => s.includes(a)); };
  let n = 0;
  await db.transaction('rw', [db.players, db.games, db.entries, db.results, db.events, db.tallies], async () => {
    if (changed.length) { await db.players.bulkPut(changed); n += changed.length; }
    // Partien: die Platz-ID auf dem Server bleibt, sonst entstünden beim nächsten Senden neue Plätze
    const keepSeats = (g: Game): Game => {
      const ids = { ...(g.seatIds ?? {}) };
      for (const s of g.seats) if (map.has(s.playerId)) ids[map.get(s.playerId)!] = g.seatIds?.[s.playerId] ?? seatIdOf(g.id, s.playerId);
      const out = swap({ ...g, seatIds: null });
      return { ...out, seatIds: Object.keys(ids).length ? Object.fromEntries(Object.entries(ids).map(([k, v]) => [map.get(k) ?? k, v])) : g.seatIds ?? null };
    };
    const gs = (await db.games.toArray()).filter(hits);
    if (gs.length) { await db.games.bulkPut(gs.map(keepSeats)); n += gs.length; }
    for (const t of [db.events, db.tallies] as const) {
      const rows = (await (t as typeof db.events).toArray()).filter(hits);
      if (rows.length) { await (t as typeof db.events).bulkPut(rows.map(swap)); n += rows.length; }
    }
    // Eingaben und Ergebnisse: nur der Spieler, über den Index
    const es = await db.entries.where('playerId').anyOf(ids).toArray();
    if (es.length) { await db.entries.bulkPut(es.map(e => ({ ...e, playerId: map.get(e.playerId)! }))); n += es.length; }
    const rs = await db.results.where('playerId').anyOf(ids).toArray();
    if (rs.length) { await db.results.bulkPut(rs.map(r => ({ ...r, playerId: map.get(r.playerId)! }))); n += rs.length; }
  });
  return n;
}

/** Ein Durchgang: holen, Doppelte zusammenführen, senden. Liefert, ob sich auf dem Gerät etwas geändert hat. */
export async function syncBackup(c: Client, db: PzDb, uid: string, meta: Meta): Promise<boolean> {
  const got = await pullBackup(c, db, uid, meta);
  const merged = await mergeDuplicates(db, undefined, uid);
  await pushBackup(c, db, uid, meta, got);
  return got.size > 0 || merged > 0;
}

/** Ausschalten: die Sicherung auf dem Server löschen und beim nächsten Einschalten alles neu senden */
export async function dropBackup(c: Client, uid: string, meta: Meta) {
  const { error } = await c.from('user_backup').delete().eq('user_id', uid);
  if (error) throw new Error(error.message);
  await meta.set(`backup:up:${uid}`, '');
  await meta.set(`backup:down:${uid}`, '1970-01-01T00:00:00Z');
}
