import Dexie, { type Table } from 'dexie';

/** Eigene Datenbank für den Abgleich, getrennt von der Spieldatenbank (src/db.ts bleibt unberührt).
 *  Löscht man sie, gehen keine Partien verloren, nur noch nicht gesendete Änderungen. */

export type SyncTable = 'profiles' | 'profile_stats' | 'series' | 'series_members' | 'games' | 'seats' | 'entries';

/** Eine noch nicht gesendete Änderung. Je Datensatz bleibt nur die neueste stehen. */
export interface OutboxItem {
  key: string;            // `${table}:${rowId}`
  table: SyncTable;
  rowId: string;
  /** touch: Partie auf dem Server als geändert markieren, nachdem ihre Einträge angekommen sind */
  op: 'upsert' | 'delete' | 'touch';
  row: Record<string, unknown>;
  updatedAt: string;      // ISO, entscheidet bei Konflikten
  tries: number;
}

/** Merker je Tabelle: bis wann Änderungen vom Server schon geholt sind. */
export interface SyncMeta { key: string; value: string }

export class SyncDb extends Dexie {
  outbox!: Table<OutboxItem, string>;
  meta!: Table<SyncMeta, string>;
  constructor(name = 'oinano-sync') {
    super(name);
    this.version(1).stores({ outbox: 'key, table, updatedAt', meta: 'key' });
  }
}

/** Neuere Änderung gewinnt; bei Gleichstand bleibt der vorhandene Stand. */
export function isNewer(candidate?: string, current?: string): boolean {
  if (!candidate) return false;
  if (!current) return true;
  return candidate > current;
}

export function createOutbox(db = new SyncDb()) {
  return {
    db,
    /** Änderung vormerken. Eine ältere Änderung desselben Datensatzes wird ersetzt, eine neuere bleibt. */
    async put(table: SyncTable, rowId: string, row: Record<string, unknown>, updatedAt: string, op: OutboxItem['op'] = 'upsert') {
      const key = op === 'touch' ? `touch:${rowId}` : `${table}:${rowId}`;
      await db.transaction('rw', db.outbox, async () => {
        const old = await db.outbox.get(key);
        if (old && !isNewer(updatedAt, old.updatedAt) && updatedAt !== old.updatedAt) return;
        await db.outbox.put({ key, table, rowId, op, row, updatedAt, tries: 0 });
      });
    },
    /** Älteste zuerst, damit Partie vor Plätzen und Feldern ankommt. */
    async pending(limit = 200): Promise<OutboxItem[]> {
      const order: SyncTable[] = ['profiles', 'profile_stats', 'series', 'series_members', 'games', 'seats', 'entries'];
      const all = await db.outbox.toArray();
      const rank = (i: OutboxItem) => (i.op === 'touch' ? order.length : order.indexOf(i.table));
      return all.sort((a, b) => rank(a) - rank(b) || a.updatedAt.localeCompare(b.updatedAt)).slice(0, limit);
    },
    /** Nach erfolgreichem Senden entfernen, aber nur, wenn inzwischen nichts Neueres vorgemerkt wurde. */
    async done(items: OutboxItem[]) {
      await db.transaction('rw', db.outbox, async () => {
        for (const it of items) {
          const cur = await db.outbox.get(it.key);
          if (cur && cur.updatedAt === it.updatedAt) await db.outbox.delete(it.key);
        }
      });
    },
    async failed(items: OutboxItem[]) {
      await db.transaction('rw', db.outbox, async () => {
        for (const it of items) {
          const cur = await db.outbox.get(it.key);
          if (!cur || cur.updatedAt !== it.updatedAt) continue;
          // Abgelehnt (z. B. jemand anderes trägt ein): nach 5 Versuchen verwerfen, der Server-Stand gilt
          if (cur.tries + 1 >= 5) await db.outbox.delete(it.key); else await db.outbox.update(it.key, { tries: cur.tries + 1 });
        }
      });
    },
    /** Alles zu einer Partie aus der Warteschlange nehmen (verworfen: nichts davon darf sie wieder anlegen) */
    async dropGame(gameId: string) {
      await db.transaction('rw', db.outbox, async () => {
        const all = await db.outbox.toArray();
        await db.outbox.bulkDelete(all.filter(it => it.key === `games:${gameId}` || it.row?.game_id === gameId).map(it => it.key));
      });
    },
    async count() { return db.outbox.count(); },
    async getCursor(table: SyncTable) { return (await db.meta.get('cursor:' + table))?.value; },
    async setCursor(table: SyncTable, value: string) { await db.meta.put({ key: 'cursor:' + table, value }); }
  };
}
export type Outbox = ReturnType<typeof createOutbox>;
