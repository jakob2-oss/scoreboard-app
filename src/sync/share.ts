import { PzDb } from '../db';
import type { Player } from '../model/types';
import { gameToRemote } from './map';
import type { Outbox } from './outbox';

/** Legt alle Partien eines Spielers in die Warteschlange (z. B. nach „An Freund übertragen“).
 *  Liest nur aus der Spieldatenbank, schreibt nichts hinein. */
export async function queueGamesOf(playerId: string, players: Player[], userOf: (p: Player) => string | null,
  outbox: Outbox, db: PzDb = new PzDb()): Promise<number> {
  const games = (await db.games.toArray()).filter(g => !g.deletedAt && g.status !== 'abandoned' && g.seats.some(s => s.playerId === playerId));
  for (const g of games) {
    const [rounds, entries] = await Promise.all([
      db.rounds.where('gameId').equals(g.id).toArray(),
      db.entries.where('gameId').equals(g.id).toArray()
    ]);
    const r = gameToRemote(g, rounds.filter(x => !x.deletedAt), entries, players, userOf);
    await outbox.put('games', String(r.game.id), r.game, g.updatedAt);
    for (const s of r.seats) await outbox.put('seats', String(s.id), s, g.updatedAt);
    for (const e of r.entries) await outbox.put('entries', String(e.id), e, String(e.updated_at));
  }
  return games.length;
}

/** Gleich senden, falls Netz da ist; sonst bleibt alles in der Warteschlange. */
export async function pushNow(outbox: Outbox) {
  const [{ getClient }, { syncOnce, supabaseRemote }] = await Promise.all([import('./client'), import('./engine')]);
  const none = { localUpdatedAt: async () => undefined, apply: async () => {} };
  return syncOnce(outbox, supabaseRemote(getClient), none, []);
}
