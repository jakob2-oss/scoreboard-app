import { PzDb } from '../db';
import type { GameState } from '../game/engine';
import type { Entry, Player, Round } from '../model/types';
import { uid as newId } from '../lib/id';
import { PLAYER_COLORS } from '../lib/color';
import { gameToRemote, isSheet, remoteToGame, roundIdOf, seatIdOf, sheetOf, uuidFrom, type LocalGame, type RemoteGame, type Sheet } from './map';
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
/** Dieses Gerät (für den Zettel: das eigene Echo nicht noch einmal spiegeln). */
const DEVICE_KEY = 'oinano.device';
export const deviceId = (() => {
  try { const d = localStorage.getItem(DEVICE_KEY); if (d) return d; const n = newId(); localStorage.setItem(DEVICE_KEY, n); return n; }
  catch { return newId(); }
})();
/** Höchste bekannte Fassung des Zettels je Partie (gesendet oder gespiegelt), im Gerät gemerkt. */
const REVS_KEY = 'oinano.revs';
const revs = (() => { try { return new Map<string, number>(Object.entries(JSON.parse(localStorage.getItem(REVS_KEY) || '{}'))); } catch { return new Map<string, number>(); } })();
const knowRev = (gid: string, rev: number) => {
  if ((revs.get(gid) ?? 0) >= rev) return;
  revs.set(gid, rev);
  try { localStorage.setItem(REVS_KEY, JSON.stringify(Object.fromEntries([...revs].slice(-200)))); } catch { /* privater Modus */ }
};
/** Serverzeit (games.updated_at) des zuletzt gespiegelten Zettels je Partie: eine spätere Antwort mit älterem Stand
 *  (zwei Abholungen überholen sich) spiegelt nie zurück. Der Server stempelt jede Änderung, die Zeit steigt nur. */
const mirroredAt = new Map<string, string>();
/** Inhalt eines Zettels als kurzer Schlüssel (ohne IDs, Fassung, Gerät): gleicher Stand, gleicher Schlüssel */
export const sheetKey = (sh: Sheet) => uuidFrom(JSON.stringify([
  sh.rounds.map(x => [x.i, x.cat ?? null]),
  sh.cells.map(([, seat, r, cat, v]) => [seat, r, cat, v]).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
]));
/** Kleine gemerkte Tabelle im Gerät */
function stored<T>(key: string) {
  const m = (() => { try { return new Map<string, T>(Object.entries(JSON.parse(localStorage.getItem(key) || '{}'))); } catch { return new Map<string, T>(); } })();
  const save = () => { try { localStorage.setItem(key, JSON.stringify(Object.fromEntries([...m].slice(-200)))); } catch { /* privater Modus */ } };
  return { get: (k: string) => m.get(k), set: (k: string, v: T) => { m.set(k, v); save(); }, clear: () => { m.clear(); save(); } };
}
/** Stand, der zuletzt sicher auf dem Server war (gespiegelt oder als Echo der eigenen Sendung zurück), je Partie */
const synced = stored<string>('oinano.synced');
/** Zuletzt gesendete Fassung samt Schlüssel: kommt sie als Echo zurück, ist sie sicher oben */
const sent = stored<{ rev: number; key: string }>('oinano.sent');

/** Zwei Stände: hier ging es weiter (offline oder nicht angekommen), auf dem Server auch, anders.
 *  Nicht still überschreiben, sondern fragen (ConflictSheet in useLive.tsx). */
export interface Conflict { gameId: string; localId: string; remote: RemoteGame; who: string | null; sameAccount: boolean; mine: string; theirs: string; from: number | null }
const conflicts = new Map<string, Conflict>();
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const onConflicts = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const conflictOf = (gameId: string) => conflicts.get(toUuid(gameId)) ?? null;
/** Kurz, was auf einem Zettel steht: höchste Runde, sonst Zahl der Felder */
const extent = (sh: Sheet) => {
  const used = new Set(sh.cells.map(c => c[2]).filter(r => r >= 0));
  return used.size ? `r${Math.max(...used) + 1}` : `f${sh.cells.length}`;
};
/** Erste Runde (ab 1), in der sich zwei Zettel unterscheiden; null bei Spielen ohne Runden */
const firstDiff = (a: Sheet, b: Sheet): number | null => {
  const by = (sh: Sheet) => { const m = new Map<number, string[]>(); for (const [, seat, r, cat, v] of sh.cells) if (r >= 0) { const l = m.get(r) ?? []; l.push(JSON.stringify([seat, cat, v])); m.set(r, l); } return m; };
  const x = by(a), y = by(b); const rs = [...new Set([...x.keys(), ...y.keys()])].sort((p, q) => p - q);
  for (const r of rs) if ((x.get(r) ?? []).sort().join() !== (y.get(r) ?? []).sort().join()) return r + 1;
  return null;
};

/** Nach einer Übernahme einmal ganz spiegeln, was der Server hat, bevor ich weiter eintrage */
const mustMirror = new Set<string>();
/** Nur für Tests: gemerkte Fassungen vergessen */
export function forgetSheets() { revs.clear(); mustMirror.clear(); mirroredAt.clear(); synced.clear(); sent.clear(); conflicts.clear(); try { localStorage.removeItem(REVS_KEY); } catch { /* egal */ } }

/** Übernahmen auf diesem Gerät, durchgezählt: Ein Abholen, das vor einer Übernahme begann, kennt den alten Stand
 *  und darf weder bestimmen, wer einträgt, noch eigene Eingaben überschreiben. */
let claims = 0;
const claimedAt = new Map<string, number>();
export const claimCount = () => claims;
/** Nach erfolgreichem „Weiter eintragen“ */
export function claim(gameId: string, me: string) { claimedAt.set(gameId, ++claims); scorers.set(gameId, me); mustMirror.add(gameId); }
export const isScorer = (gameId: string, me: string) => { const s = scorers.get(gameId); return s === undefined || s === me; };

/** Partie ist gemeinsam, sobald ein Platz einem Konto gehört, das nicht meins ist, oder sie zu einer gemeinsamen Serie gehört. */
export const isShared = (gs: GameState, me: string) => gs.players.some(p => !!p.linkedUserId && p.linkedUserId !== me)
  || (!!gs.game.eventId && sharedSeries.has(toUuid(gs.game.eventId)));

/** Eigenen Stand einer Partie vormerken (nur als Eintragende). */
export async function queueGameState(gs: GameState, me: string, outbox: Outbox, db: PzDb = new PzDb()) {
  const ev = gs.game.eventId ? toUuid(gs.game.eventId) : null;
  // Die Spieler einer Partie tragen das Merkmal „ich“ nicht mit, darum hier nachschlagen: der eigene Platz gehört zum eigenen Konto
  const selfId = (await db.players.toArray()).find(p => p.self && !p.deletedAt)?.id;
  const gid = toUuid(gs.game.id);
  if (gone.has(gid)) return;
  const rev = (revs.get(gid) ?? 0) + 1;
  knowRev(gid, rev);
  const sheet = sheetOf(gs.game, gs.rounds, gs.entries, rev, deviceId);
  const key = sheetKey(sheet);
  // Nach einer Übernahme schon selbst eingetragen: dann gilt mein Stand, das einmalige Spiegeln entfällt
  if (mustMirror.has(gid) && synced.get(gid) !== undefined && key !== synced.get(gid)) mustMirror.delete(gid);
  sent.set(gid, { rev, key });
  const r = gameToRemote(gs.game, gs.rounds.filter(x => !x.deletedAt), gs.entries, gs.players,
    p => (p.self || p.id === selfId ? me : p.linkedUserId ?? null), ev && sharedSeries.has(ev) ? ev : null, sheet);
  await outbox.put('games', String(r.game.id), r.game, gs.game.updatedAt);
  for (const s of r.seats) await outbox.put('seats', String(s.id), s, gs.game.updatedAt);
  for (const e of r.entries) await outbox.put('entries', String(e.id), e, String(e.updated_at));
  // gelöschte Einträge auch auf dem Server löschen
  for (const e of gs.entries.filter(x => x.deletedAt)) await outbox.put('entries', e.id, {}, String(e.deletedAt), 'delete');
}

/** Partie vom Server in die Spieldatenbank schreiben. Spieler werden zugeordnet oder angelegt.
 *  Liefert true, wenn sich etwas geändert hat. */
export async function applyRemoteGame(r: RemoteGame, me: string, db: PzDb = new PzDb(), fetchedAt = claims, force = false): Promise<boolean> {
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
  // Zettel: Trägt jemand anderes ein, spiegle ich ihn genau. Trage ich ein, nur eine neuere Fassung von meinem anderen
  // Gerät (gleiches Konto) oder einmal direkt nach der Übernahme. Mein eigenes Echo und veraltete Antworten nie.
  const sheet0 = (r.game.settings as { sheet?: unknown } | null)?.sheet;
  const sheet = isSheet(sheet0) ? sheet0 : null;
  const serverAt = String(r.game.updated_at ?? '');
  const older = !!serverAt && (mirroredAt.get(gid) ?? '') > serverAt;
  let mirror = !!sheet && (force || (!stale && !older && sheet.by !== deviceId
    && (authoritative || sheet.rev > (revs.get(gid) ?? 0) || mustMirror.has(gid))));
  // Zwei Stände? Hier wurde seit dem letzten sicheren Stand etwas geändert, das nie oben ankam, und oben steht etwas anderes
  // (nur bei einer echten neuen Fassung von anderswo; das einmalige Spiegeln nach meiner Übernahme fragt nie)
  if (sheet && mirror && !force && r.game.status !== 'finished' && (authoritative || sheet.rev > (revs.get(gid) ?? 0))) {
    const old = await db.games.get(local.game.id), base = synced.get(gid);
    if (old && old.status === 'running' && !old.deletedAt && base !== undefined) {
      const [rs, es] = await Promise.all([db.rounds.where('gameId').equals(old.id).toArray(), db.entries.where('gameId').equals(old.id).toArray()]);
      const here = sheetOf(old, rs, es, 0, ''), mineKey = sheetKey(here), theirKey = sheetKey(sheet);
      if (mineKey !== base && mineKey !== theirKey) {
        conflicts.set(gid, { gameId: gid, localId: old.id, remote: r, who: authoritative ? scorer : null, sameAccount: !authoritative,
          mine: extent(here), theirs: extent(sheet), from: firstDiff(here, sheet) });
        emit(); mirror = false;
      } else if (mineKey === theirKey) synced.set(gid, theirKey);
    }
  }
  if (mirror && conflicts.delete(gid)) emit();
  // Mein eigenes Echo, während ich eintrage: nichts davon zurückschreiben (hier ist der Stand ohnehin neuer)
  const echo = !!sheet && sheet.by === deviceId && !authoritative;
  let changed = created.length > 0 || linked.length > 0;
  // Serie: der Server kennt sie unter der umgerechneten ID (toUuid), hier zählt die eigene (ältere IDs sind keine UUID)
  const sid = (r.game.series_id as string | null) ?? null;
  const series = sid ? ((await db.events.toArray()).find(e => toUuid(e.id) === sid)?.id ?? sid) : null;
  await db.transaction('rw', db.games, db.rounds, db.entries, db.players, async () => {
    if (created.length) await db.players.bulkPut(created);
    if (linked.length) await db.players.bulkPut(linked);
    const old = await db.games.get(local.game.id);
    if (!echo && (!old || isNewer(local.game.updatedAt, old.updatedAt))) {
      await db.games.put(old ? { ...old, ...local.game, eventId: old.eventId ?? series, alsoIn: old.alsoIn }
        : { ...local.game, eventId: series }); changed = true;
    } else if (old && series && !old.eventId) {
      // Partie kam früher ohne Serie an, die Serie wurde erst später geteilt
      await db.games.put({ ...old, eventId: series }); changed = true;
    }
    if (sheet) {
      if (mirror && await mirrorSheet(db, local, sheet)) changed = true;
      return;
    }
    // Ohne Zettel (ältere App-Version sendet): Feld für Feld abgleichen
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
  if (sheet) {
    if (!stale && !older) { knowRev(gid, sheet.rev); if (mirror || sheet.by === deviceId) mustMirror.delete(gid); }
    if (mirror && serverAt) mirroredAt.set(gid, serverAt);
    if (mirror) synced.set(gid, sheetKey(sheet));
    // Echo meiner letzten Sendung: dieser Stand ist sicher oben
    const s0 = sent.get(gid);
    if (sheet.by === deviceId && s0 && s0.rev === sheet.rev) synced.set(gid, s0.key);
  } else if (authoritative) {
    // Was es auf dem Server nicht (mehr) gibt, verschwindet auch hier
    const keep = new Set(local.entries.map(e => e.id));
    const gone = (await db.entries.where('gameId').equals(local.game.id).toArray()).filter(x => !x.deletedAt && !keep.has(x.id));
    if (gone.length) { await db.entries.bulkDelete(gone.map(x => x.id)); changed = true; }
  }
  scorers.set(local.game.id, scorer);
  return changed;
}

type Client = Awaited<ReturnType<typeof import('./client').getClient>>;
/** Eine Partie holen und übernehmen. Liefert true, wenn sich hier etwas geändert hat. */
async function fetchGame(c: Client, id: string, me: string): Promise<boolean> {
  const at = claims;
  const [g, s, e] = await Promise.all([
    c.from('games').select('*').eq('id', id).maybeSingle(),
    c.from('seats').select('*').eq('game_id', id),
    c.from('entries').select('*').eq('game_id', id)
  ]);
  if (g.error) throw new Error(g.error.message);
  if (!g.data) return false;
  return applyRemoteGame({ game: g.data, seats: s.data ?? [], entries: e.data ?? [] }, me, undefined, at);
}
/** Zwei Stände: den vom Server übernehmen (meine abweichenden Eingaben fallen weg) */
export async function takeTheirs(gameId: string, me: string, db: PzDb = new PzDb()): Promise<void> {
  const c = conflictOf(gameId); if (!c) return;
  conflicts.delete(c.gameId); emit();
  await applyRemoteGame(c.remote, me, db, claims, true);
}
/** Zwei Stände: meinen behalten. Ich übernehme das Eintragen und sende meinen Stand, die anderen spiegeln ihn. */
export async function keepMine(gameId: string, me: string, players: Player[], outbox: Outbox, db: PzDb = new PzDb()): Promise<void> {
  const c = conflictOf(gameId); if (!c) return;
  const remoteScorer = (c.remote.game.scorer_id as string | null) ?? null;
  if (remoteScorer && remoteScorer !== me) {
    const cl = await (await import('./client')).getClient();
    const { error } = await cl.rpc('take_over', { p_game: c.gameId });
    if (error) throw new Error(error.message);
  }
  conflicts.delete(c.gameId); emit();
  claimedAt.set(c.localId, ++claims); scorers.set(c.localId, me);
  const sh = c.remote.game.settings as { sheet?: unknown } | null;
  if (isSheet(sh?.sheet)) knowRev(c.gameId, sh.sheet.rev);
  const game = await db.games.get(c.localId); if (!game) return;
  const [rounds, entries] = await Promise.all([db.rounds.where('gameId').equals(game.id).toArray(), db.entries.where('gameId').equals(game.id).toArray()]);
  await queueGameState({ game, rounds, entries, players }, me, outbox, db);
}

/** Gleich nach „Weiter eintragen“: den letzten Stand holen und spiegeln, bevor ich eintrage */
export async function refreshGame(gameId: string, me: string): Promise<boolean> {
  const c = await (await import('./client')).getClient();
  return fetchGame(c, toUuid(gameId), me);
}

/** Zettel genau übernehmen: Runden nach Nummer, Felder nach Platz, Runde und Kategorie, mit den IDs des Senders.
 *  Was der Zettel nicht hat, wird hier gelöscht (markiert). Liefert true, wenn sich etwas geändert hat. */
async function mirrorSheet(db: PzDb, local: LocalGame, sheet: Sheet): Promise<boolean> {
  const gid = local.game.id, t = new Date().toISOString();
  let changed = false;
  const playerOfSeat = new Map(Object.entries(local.game.seatIds ?? {}).map(([pid, sid]) => [sid, pid]));
  // Runden
  const have = (await db.rounds.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt);
  const byIndex = new Map(have.map(x => [x.index, x]));
  const want = new Set(sheet.rounds.map(x => x.i));
  for (const x of have) if (!want.has(x.index)) { await db.rounds.put({ ...x, deletedAt: t, updatedAt: t }); byIndex.delete(x.index); changed = true; }
  for (const x of sheet.rounds) {
    const cur = byIndex.get(x.i);
    if (cur) {
      if (JSON.stringify(cur.cat ?? null) !== JSON.stringify(x.cat ?? null)) { await db.rounds.put({ ...cur, cat: x.cat, updatedAt: t }); changed = true; }
      continue;
    }
    const rd: Round = { id: roundIdOf(gid, x.i), gameId: gid, index: x.i, ...(x.cat ? { cat: x.cat } : {}), createdAt: t, updatedAt: t };
    await db.rounds.put(rd); byIndex.set(x.i, rd); changed = true;
  }
  // Felder
  const here = (await db.entries.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt);
  const indexOf = new Map([...byIndex.values()].map(x => [x.id, x.index]));
  const slot = (pid: string, ri: number, cat: string) => `${pid}|${ri}|${cat}`;
  const bySlot = new Map<string, Entry>();
  for (const e of here) {
    const ri = e.roundId ? indexOf.get(e.roundId) : -1;
    if (ri === undefined) continue; // in einer Runde, die es nicht mehr gibt: fällt unten weg
    bySlot.set(slot(e.playerId, ri, e.categoryKey ?? ''), e);
  }
  const keep = new Set<string>();
  for (const [id, seatId, ri, cat, values] of sheet.cells) {
    const pid = playerOfSeat.get(seatId); if (!pid) continue;
    const roundId = ri < 0 ? null : byIndex.get(ri)?.id ?? null;
    if (ri >= 0 && !roundId) continue;
    const cur = bySlot.get(slot(pid, ri, cat));
    if (cur && cur.id === id) {
      keep.add(id);
      if (JSON.stringify(cur.values) !== JSON.stringify(values)) { await db.entries.put({ ...cur, values, updatedAt: t }); changed = true; }
      continue;
    }
    if (cur) { await db.entries.put({ ...cur, deletedAt: t, updatedAt: t }); changed = true; }
    await db.entries.put({ id, gameId: gid, roundId, categoryKey: cat || null, playerId: pid, values, createdAt: t, updatedAt: t });
    keep.add(id); changed = true;
  }
  for (const e of here) if (!keep.has(e.id)) { await db.entries.put({ ...e, deletedAt: t, updatedAt: t }); changed = true; }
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
export async function deleteRemoteGame(gameId: string, outbox?: Outbox): Promise<void> {
  const gid = toUuid(gameId);
  // Zuerst merken und aus der Warteschlange nehmen: eine liegengebliebene Sendung legte sie sonst wieder an
  markGone(gid);
  await (outbox ?? (await import('./outbox')).createOutbox()).dropGame(gid);
  const c = await (await import('./client')).getClient();
  const del = async () => { const { error } = await c.from('games').delete().eq('id', gid); if (error) throw new Error(error.message); };
  await del();
  scorers.delete(gameId);
  // Nachfassen: eine Sendung, die gerade unterwegs war, kann sie noch einmal angelegt haben
  setTimeout(() => { void del().catch(() => undefined); }, 4000);
}
/** Verworfene Partien (Server-ID), im Gerät gemerkt: werden nie wieder gesendet */
const GONE_KEY = 'oinano.gone';
const gone = (() => { try { return new Set<string>(JSON.parse(localStorage.getItem(GONE_KEY) || '[]')); } catch { return new Set<string>(); } })();
function markGone(gid: string) {
  gone.add(gid);
  try { localStorage.setItem(GONE_KEY, JSON.stringify([...gone].slice(-200))); } catch { /* privater Modus */ }
}
export const isGone = (gameId: string) => gone.has(toUuid(gameId));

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
  for (const id of ids) if (await fetchGame(c, id, me)) changed.push(id);
  await outbox.setCursor('games', newest);
  return changed;
}
