import { PzDb } from '../db';
import type { GameState } from '../game/engine';
import type { Player } from '../model/types';
import { uid as newId } from '../lib/id';
import { PLAYER_COLORS } from '../lib/color';
import { gameToRemote, remoteToGame, seatIdOf, type RemoteGame } from './map';
import type { Outbox } from './outbox';
import { isNewer } from './outbox';
import { sharedSeries } from './seriesSync';
import { toUuid } from './map';

/** Live-Partie (docs/KONTO.md, Schritt 5). Eine Person trägt ein (scorer_id), alle anderen sehen zu. */

/** Wer trägt in welcher Partie gerade ein (vom Server, sonst unbekannt = ich als Gastgeber).
 *  Gemerkt im Gerät: nach dem Neuladen hält sich sonst jeder bis zum ersten Abholen für die Eintragende. */
const SCORERS_KEY = 'oinano.scorers';
const loadScorers = () => { try { return new Map<string, string | null>(Object.entries(JSON.parse(localStorage.getItem(SCORERS_KEY) || '{}'))); } catch { return new Map<string, string | null>(); } };
class Scorers extends Map<string, string | null> {
  set(k: string, v: string | null) { super.set(k, v); this.save(); return this; }
  delete(k: string) { const r = super.delete(k); this.save(); return r; }
  clear() { super.clear(); this.save(); }
  private save() { try { if (typeof localStorage !== 'undefined') localStorage.setItem(SCORERS_KEY, JSON.stringify(Object.fromEntries([...this].slice(-200)))); } catch { /* privater Modus */ } }
}
export const scorers: Map<string, string | null> = new Scorers(typeof localStorage !== 'undefined' ? loadScorers() : []);
/** Übernahmen auf diesem Gerät, durchgezählt: Ein Abholen, das vor einer Übernahme begann, kennt den alten Stand
 *  und darf weder bestimmen, wer einträgt, noch eigene Eingaben überschreiben. */
let claims = 0;
const claimedAt = new Map<string, number>();
export const claimCount = () => claims;
/** Nach erfolgreichem „Weiter eintragen“ */
export function claim(gameId: string, me: string) { claimedAt.set(gameId, ++claims); scorers.set(gameId, me); }
export const isScorer = (gameId: string, me: string) => { const s = scorers.get(gameId); return s === undefined || s === me; };

/** Partie ist gemeinsam, sobald ein Platz einem Konto gehört, das nicht meins ist, oder sie zu einer gemeinsamen Serie gehört. */
export const isShared = (gs: GameState, me: string) => gs.players.some(p => !!p.linkedUserId && p.linkedUserId !== me)
  || (!!gs.game.eventId && sharedSeries.has(toUuid(gs.game.eventId)));

/** Eigenen Stand einer Partie vormerken (nur als Eintragende). */
export async function queueGameState(gs: GameState, me: string, outbox: Outbox, db: PzDb = new PzDb()) {
  const ev = gs.game.eventId ? toUuid(gs.game.eventId) : null;
  // Die Spieler einer Partie tragen das Merkmal „ich“ nicht mit, darum hier nachschlagen: der eigene Platz gehört zum eigenen Konto
  const selfId = (await db.players.toArray()).find(p => p.self && !p.deletedAt)?.id;
  const r = gameToRemote(gs.game, gs.rounds.filter(x => !x.deletedAt), gs.entries, gs.players,
    p => (p.self || p.id === selfId ? me : p.linkedUserId ?? null), ev && sharedSeries.has(ev) ? ev : null);
  await outbox.put('games', String(r.game.id), r.game, gs.game.updatedAt);
  for (const s of r.seats) await outbox.put('seats', String(s.id), s, gs.game.updatedAt);
  for (const e of r.entries) await outbox.put('entries', String(e.id), e, String(e.updated_at));
  // gelöschte Einträge auch auf dem Server löschen
  for (const e of gs.entries.filter(x => x.deletedAt)) await outbox.put('entries', e.id, {}, String(e.deletedAt), 'delete');
}

/** Partie vom Server in die Spieldatenbank schreiben. Spieler werden zugeordnet oder angelegt.
 *  Liefert true, wenn sich etwas geändert hat. */
export async function applyRemoteGame(r: RemoteGame, me: string, db: PzDb = new PzDb(), fetchedAt = claims): Promise<boolean> {
  const players = (await db.players.toArray()).filter(p => !p.deletedAt);
  const created: Player[] = [];
  const linked: Player[] = [];
  const now = new Date().toISOString();
  const gid = String(r.game.id);
  const playerFor = (seat: Record<string, unknown>): string => {
    const user = (seat.user_id as string | null) ?? null, name = String(seat.name);
    const all = [...players, ...created];
    // Eigener Platz auf diesem Gerät (gleiche Platz-ID). Hat ihn jemand per QR-Code übernommen, wird der lokale Spieler verknüpft.
    const own = all.find(p => seatIdOf(gid, p.id) === seat.id);
    if (own) {
      if (user && user !== me && !own.self && !own.linkedUserId) linked.push({ ...own, linkedUserId: user, updatedAt: now });
      return own.id;
    }
    const hit = user === me ? all.find(p => p.self)
      : user ? all.find(p => p.linkedUserId === user)
      : all.find(p => !p.linkedUserId && !p.self && p.name.toLowerCase() === name.toLowerCase());
    if (hit) return hit.id;
    const p: Player = { id: newId(), name: name.slice(0, 18), color: (seat.color as string) ?? PLAYER_COLORS[all.length % PLAYER_COLORS.length],
      linkedUserId: user, self: user === me ? true : undefined, createdAt: now, updatedAt: now };
    created.push(p); return p.id;
  };
  const local = remoteToGame(r, playerFor);
  // Trägt jemand anderes ein, gilt der Serverstand ganz: eigene Werte von vorher (etwa offline eingetragen,
  // während jemand übernommen hat) fallen weg, sonst rechnete dieses Gerät ein anderes Ergebnis
  const stale = (claimedAt.get(String(r.game.id)) ?? 0) > fetchedAt;
  const scorer = stale ? me : (r.game.scorer_id as string | null) ?? null;
  const authoritative = !!scorer && scorer !== me;
  let changed = created.length > 0 || linked.length > 0;
  // Serie: der Server kennt sie unter der umgerechneten ID (toUuid), hier zählt die eigene (ältere IDs sind keine UUID)
  const sid = (r.game.series_id as string | null) ?? null;
  const series = sid ? ((await db.events.toArray()).find(e => toUuid(e.id) === sid)?.id ?? sid) : null;
  await db.transaction('rw', db.games, db.rounds, db.entries, db.players, async () => {
    if (created.length) await db.players.bulkPut(created);
    if (linked.length) await db.players.bulkPut(linked);
    const old = await db.games.get(local.game.id);
    if (!old || isNewer(local.game.updatedAt, old.updatedAt)) {
      await db.games.put(old ? { ...old, ...local.game, eventId: old.eventId ?? series, alsoIn: old.alsoIn }
        : { ...local.game, eventId: series }); changed = true;
    } else if (series && !old.eventId) {
      // Partie kam früher ohne Serie an, die Serie wurde erst später geteilt
      await db.games.put({ ...old, eventId: series }); changed = true;
    }
    // Runden gleicher Nummer sind dieselbe Runde, auch wenn sie hier eine andere ID hat (Gastgeber legt eigene IDs an).
    // Sonst entstünde eine zweite Zeile, und eine Eingabe dort hätte auf dem Server keinen Platz.
    const mine = (await db.rounds.where('gameId').equals(local.game.id).toArray()).filter(x => !x.deletedAt);
    const atIndex = new Map(mine.map(x => [x.index, x.id]));
    const roundOf = new Map<string, string>();
    for (const rd of local.rounds) {
      const have = atIndex.get(rd.index);
      if (have) { roundOf.set(rd.id, have); continue; }
      if (!(await db.rounds.get(rd.id))) { await db.rounds.put(rd); changed = true; }
    }
    const here = (await db.entries.where('gameId').equals(local.game.id).toArray()).filter(x => !x.deletedAt);
    for (const e0 of local.entries) {
      const e = { ...e0, roundId: roundOf.get(e0.roundId ?? '') ?? e0.roundId };
      const cur = await db.entries.get(e.id);
      // Dasselbe Feld unter anderer ID (zwei Geräte haben es angelegt): der neuere Wert gilt, das Feld bleibt einmal
      const slot = cur ? null : here.find(x => x.id !== e.id && x.roundId === e.roundId && x.playerId === e.playerId && (x.categoryKey ?? null) === (e.categoryKey ?? null));
      if (slot) {
        if (!authoritative && isNewer(slot.updatedAt, e.updatedAt)) continue;
        await db.entries.delete(slot.id); changed = true;
      }
      const differs = !!cur && (JSON.stringify(cur.values) !== JSON.stringify(e.values) || cur.playerId !== e.playerId || !!cur.deletedAt);
      if (!cur || isNewer(e.updatedAt, cur.updatedAt) || (authoritative && differs)) {
        // Runde der eigenen Eingabe behalten (andere Runden-ID auf dem Gerät des Gastgebers)
        await db.entries.put(cur ? { ...e, roundId: cur.roundId } : e); changed = true;
      } else if (cur.playerId !== e.playerId) {
        // Platz gehört inzwischen einem anderen Spieler dieses Geräts: Eintrag mitnehmen, sonst zählt er für niemanden
        await db.entries.put({ ...cur, playerId: e.playerId }); changed = true;
      }
    }
  });
  if (authoritative) {
    // Was es auf dem Server nicht (mehr) gibt, verschwindet auch hier
    const keep = new Set(local.entries.map(e => e.id));
    const gone = (await db.entries.where('gameId').equals(local.game.id).toArray()).filter(x => !x.deletedAt && !keep.has(x.id));
    if (gone.length) { await db.entries.bulkDelete(gone.map(x => x.id)); changed = true; }
  }
  scorers.set(local.game.id, scorer);
  return changed;
}

/** Laufende Partien, bei denen ich zuschaue und die es auf dem Server nicht mehr gibt (verworfen):
 *  hier ebenfalls verwerfen. Liefert ihre IDs. */
export async function dropGone(me: string, db: PzDb = new PzDb()): Promise<string[]> {
  const running = (await db.games.where('status').equals('running').toArray()).filter(g => !g.deletedAt);
  const watching = running.filter(g => { const s = scorers.get(g.id); return s !== undefined && s !== null && s !== me; });
  if (!watching.length) return [];
  const c = await (await import('./client')).getClient();
  const { data, error } = await c.from('games').select('id').in('id', watching.map(g => toUuid(g.id)));
  if (error) throw new Error(error.message);
  const there = new Set(((data ?? []) as { id: string }[]).map(x => x.id));
  const gone = watching.filter(g => !there.has(toUuid(g.id)));
  const t = new Date().toISOString();
  for (const g of gone) { await db.games.put({ ...g, status: 'abandoned', updatedAt: t, deletedAt: t }); scorers.delete(g.id); }
  return gone.map(g => g.id);
}

/** Verworfene gemeinsame Partie auf dem Server löschen (darf nur, wer sie angelegt hat) */
export async function deleteRemoteGame(gameId: string): Promise<void> {
  const c = await (await import('./client')).getClient();
  const { error } = await c.from('games').delete().eq('id', toUuid(gameId));
  if (error) throw new Error(error.message);
  scorers.delete(gameId);
}

/** Alles holen, was sich seit dem letzten Mal geändert hat, und eintragen. Liefert geänderte Partie-IDs.
 *  `series`: Serien, die neu auf diesem Gerät sind. Ihre Partien kommen ganz, egal wie alt sie sind.
 *  `all`: einmal alles neu holen (Partien, die frühere Fassungen übergangen haben). */
export async function pullShared(me: string, outbox: Outbox, opts: { series?: string[]; all?: boolean } = {}): Promise<string[]> {
  const c = await (await import('./client')).getClient();
  const since = (!opts.all && (await outbox.getCursor('games'))) || '1970-01-01T00:00:00Z';
  const ids = new Set<string>();
  const LIMIT = 1000;
  let newest = since, cap: string | null = null;
  // Beim Neu-Holen reicht die Partie selbst, Plätze und Einträge kommen mit ihr
  for (const t of opts.all ? ['games'] as const : ['games', 'seats', 'entries'] as const) {
    const { data, error } = await c.from(t).select(t === 'games' ? 'id, updated_at' : 'game_id, updated_at').gt('updated_at', since)
      .order('updated_at').limit(LIMIT);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as unknown as { id?: string; game_id?: string; updated_at: string }[];
    for (const row of rows) { ids.add(String(row.game_id ?? row.id)); if (row.updated_at > newest) newest = row.updated_at; }
    // Mehr als eine Seite: nur bis hierher weiterrücken, der Rest kommt beim nächsten Mal
    if (rows.length === LIMIT) { const last = rows[rows.length - 1].updated_at; if (!cap || last < cap) cap = last; }
  }
  for (const sid of opts.series ?? []) {
    const { data, error } = await c.from('games').select('id').eq('series_id', sid);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { id: string }[]) ids.add(String(row.id));
  }
  if (cap && cap < newest) newest = cap;
  const changed: string[] = [];
  for (const id of ids) {
    const at = claims;
    const [g, s, e] = await Promise.all([
      c.from('games').select('*').eq('id', id).maybeSingle(),
      c.from('seats').select('*').eq('game_id', id),
      c.from('entries').select('*').eq('game_id', id)
    ]);
    if (!g.data) continue;
    if (await applyRemoteGame({ game: g.data, seats: s.data ?? [], entries: e.data ?? [] }, me, undefined, at)) changed.push(id);
  }
  await outbox.setCursor('games', newest);
  return changed;
}
