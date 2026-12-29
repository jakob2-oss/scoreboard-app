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
  outbox: Outbox, db: PzDb = new PzDb(), withDeleted = false): Promise<number> {
  // Laufende Partien gehen nur über die Live-Partie raus (mit Zettel, nur wer einträgt), sonst fehlte ihr Zettel auf dem Server.
  // withDeleted: auch lokal gelöschte (Vermerk „aus der Serie genommen“ an einer Partie, die in der Serie blieb)
  const games = (await db.games.toArray()).filter(g => (withDeleted || !g.deletedAt) && g.status === 'finished' && which(g));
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
    // Einträge tragen ihr altes Datum: danach die Partie anstoßen, damit andere Geräte sie ganz neu holen
    await outbox.put('games', String(r.game.id), {}, new Date().toISOString(), 'touch');
  }
  return games.length;
}

/** Eigene Partien auf dem Server neu aufsetzen: alle Einträge noch einmal senden und solche löschen, die es auf dem
 *  Gerät nicht (mehr) gibt. Repariert Partien, bei denen früher ein abgelehnter Eintrag ganze Pakete verwarf. */
export async function repushOwn(me: string, players: Player[], outbox: Outbox, db: PzDb = new PzDb()): Promise<number> {
  const c = await (await import('./client')).getClient();
  const own = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await c.from('games').select('id').eq('owner_id', me).order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    (data ?? []).forEach((r: { id: string }) => own.add(r.id));
    if ((data ?? []).length < 1000) break;
  }
  // Gemeinsame Serien (auch solche, die Partien noch ohne Serie auf dem Server hatten oder deren Partien fehlen)
  const { data: ser, error: se } = await c.from('series').select('id, owner_id');
  if (se) throw new Error(se.message);
  for (const r of (ser ?? []) as { id: string; owner_id: string | null }[]) if (!sharedSeries.has(r.id)) sharedSeries.set(r.id, r.owner_id);
  const mineSeries = new Set(((ser ?? []) as { id: string; owner_id: string | null }[]).filter(r => r.owner_id === me).map(r => r.id));
  const inMine = (g: Game) => [g.eventId, ...(g.alsoIn ?? [])].some(e => !!e && mineSeries.has(toUuid(e)));
  if (!own.size && !mineSeries.size) return 0;
  const n = await queueGames(g => own.has(toUuid(g.id)) || inMine(g), players, p => (p.self ? me : p.linkedUserId ?? null), outbox, db);
  // Auf dem Server, auf dem Gerät aber gelöscht, und zwar nach dem letzten Stand oben: weg damit. Unbekannte bleiben
  // (anderes Gerät), ebenso Einträge ohne Runde hier: die zählen hier nur nicht, oben stehen sie richtig
  const dead = new Map((await db.entries.toArray()).filter(e => e.deletedAt).map(e => [toUuid(e.id), String(e.deletedAt)]));
  const ids = [...own];
  for (let i = 0; i < ids.length; i += 50) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await c.from('entries').select('id, updated_at').in('game_id', ids.slice(i, i + 50)).order('id').range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of (data ?? []) as { id: string; updated_at: string }[]) {
        const at = dead.get(r.id);
        if (at && Date.parse(at) > Date.parse(r.updated_at)) await outbox.put('entries', r.id, {}, new Date().toISOString(), 'delete');
      }
      if ((data ?? []).length < 1000) break;
    }
  }
  return n;
}

/** Gleich senden, falls Netz da ist; sonst bleibt alles in der Warteschlange. */
export async function pushNow(outbox: Outbox) {
  const [{ getClient }, { syncOnce, supabaseRemote }] = await Promise.all([import('./client'), import('./engine')]);
  const none = { localUpdatedAt: async () => undefined, apply: async () => {} };
  // Überholte Zettel nicht hochschicken (sonst überschriebe ein wieder verbundenes Gerät, was inzwischen eingetragen wurde)
  await (await import('./live')).guardSheets(outbox).catch(() => []);
  return syncOnce(outbox, supabaseRemote(getClient), none, []);
}
