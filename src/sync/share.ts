import { PzDb } from '../db';
import type { Game, Player } from '../model/types';
import { gameToRemote, toUuid } from './map';
import { sharedSeries } from './seriesSync';
import type { Outbox } from './outbox';

/** Legt alle Partien eines Spielers in die Warteschlange (z. B. nach „An Freund übertragen“).
 *  Liest nur aus der Spieldatenbank, schreibt nichts hinein. */
export const queueGamesOf = (playerId: string, players: Player[], userOf: (p: Player) => string | null, outbox: Outbox, db?: PzDb) =>
  queueGames(g => g.seats.some(s => s.playerId === playerId), players, userOf, outbox, db);

/** Partien in die Warteschlange, mit ihrer Serie, falls die schon auf dem Server steht */
export async function queueGames(which: (g: Game) => boolean, players: Player[], userOf: (p: Player) => string | null,
  outbox: Outbox, db: PzDb = new PzDb()): Promise<number> {
  // Laufende Partien gehen nur über die Live-Partie raus (mit Zettel, nur wer einträgt), sonst fehlte ihr Zettel auf dem Server
  const games = (await db.games.toArray()).filter(g => !g.deletedAt && g.status === 'finished' && which(g));
  for (const g of games) {
    const [rounds, entries] = await Promise.all([
      db.rounds.where('gameId').equals(g.id).toArray(),
      db.entries.where('gameId').equals(g.id).toArray()
    ]);
    const ev = g.eventId ? toUuid(g.eventId) : null;
    const r = gameToRemote(g, rounds.filter(x => !x.deletedAt), entries, players, userOf, ev && sharedSeries.has(ev) ? ev : null);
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
  // Überholte Zettel nicht hochschicken (sonst überschriebe ein wieder verbundenes Gerät, was inzwischen eingetragen wurde)
  await (await import('./live')).guardSheets(outbox).catch(() => []);
  return syncOnce(outbox, supabaseRemote(getClient), none, []);
}
