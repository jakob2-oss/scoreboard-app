import type { Outbox, OutboxItem, SyncTable } from './outbox';
import { isNewer } from './outbox';

/** Server-Zugang, austauschbar für Tests. */
export interface Remote {
  upsert(table: SyncTable, rows: Record<string, unknown>[]): Promise<void>;
  remove(table: SyncTable, ids: string[]): Promise<void>;
  /** Datensätze mit updated_at nach `since`, aufsteigend, höchstens `limit`. */
  pull(table: SyncTable, since: string | undefined, limit: number): Promise<Record<string, unknown>[]>;
}

/** Lokale Seite: schreibt geholte Datensätze ein und liest den lokalen Stand für den Vergleich. */
export interface LocalSink {
  localUpdatedAt(table: SyncTable, id: string): Promise<string | undefined>;
  apply(table: SyncTable, row: Record<string, unknown>): Promise<void>;
}

const PK: Partial<Record<SyncTable, string>> = { profile_stats: 'user_id', series_members: 'series_id' };
const idOf = (t: SyncTable, row: Record<string, unknown>) =>
  t === 'series_members' ? `${row.series_id}:${row.user_id}` : String(row[PK[t] ?? 'id']);

export interface SyncReport { sent: number; failed: number; received: number; offline: boolean }

/** Ein Abgleich: erst senden, dann holen. Bricht er ab (kein Netz), bleibt alles in der Warteschlange. */
export async function syncOnce(outbox: Outbox, remote: Remote, local: LocalSink, tables: SyncTable[]): Promise<SyncReport> {
  const report: SyncReport = { sent: 0, failed: 0, received: 0, offline: false };
  // Senden, gruppiert nach Tabelle und Art, in der Reihenfolge der Warteschlange
  const items = await outbox.pending();
  const groups: OutboxItem[][] = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    if (g && g[0].table === it.table && g[0].op === it.op) g.push(it); else groups.push([it]);
  }
  for (const g of groups) {
    try {
      if (g[0].op === 'upsert') await remote.upsert(g[0].table, g.map(i => i.row));
      else await remote.remove(g[0].table, g.map(i => i.rowId));
      await outbox.done(g);
      report.sent += g.length;
    } catch (e) {
      await outbox.failed(g);
      report.failed += g.length;
      if (isOffline(e)) { report.offline = true; return report; }
    }
  }
  // Holen: je Tabelle ab dem Merker, die neuere Änderung gewinnt
  for (const t of tables) {
    try {
      let since = await outbox.getCursor(t);
      for (;;) {
        const rows = await remote.pull(t, since, 500);
        for (const row of rows) {
          const at = String(row.updated_at ?? '');
          if (isNewer(at, await local.localUpdatedAt(t, idOf(t, row)))) { await local.apply(t, row); report.received++; }
          if (!since || at > since) since = at;
        }
        if (since) await outbox.setCursor(t, since);
        if (rows.length < 500) break;
      }
    } catch (e) {
      if (isOffline(e)) { report.offline = true; return report; }
      throw e;
    }
  }
  return report;
}

export function isOffline(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const m = String((e as Error)?.message ?? e);
  return /Failed to fetch|NetworkError|Load failed|network/i.test(m);
}

/** Supabase als Server. */
export function supabaseRemote(getClient: () => Promise<import('@supabase/supabase-js').SupabaseClient>): Remote {
  const fail = (error: { message: string } | null) => { if (error) throw new Error(error.message); };
  return {
    async upsert(table, rows) {
      const c = await getClient();
      // Mitglieder ändern sich nie, nur hinzufügen: vorhandene überspringen (keine Änderungsregel nötig)
      const opts = table === 'series_members' ? { onConflict: 'series_id,user_id', ignoreDuplicates: true } : undefined;
      const r = await c.from(table).upsert(rows, opts);
      if (!r.error) return;
      if (isOffline(new Error(r.error.message))) fail(r.error);
      // Ein abgelehnter Datensatz soll die anderen nicht mitreißen: einzeln noch einmal.
      // Feld schon unter anderer ID belegt (zwei Geräte, dasselbe Feld): die alte Zeile weicht der neueren Eingabe.
      let first: { message: string } | null = null;
      for (const row of rows.length > 1 || table === 'entries' ? rows : []) {
        let one = await c.from(table).upsert([row], opts);
        if (one.error?.code === '23505' && table === 'entries') {
          await c.from('entries').delete().eq('seat_id', row.seat_id as string).eq('round', row.round as number).eq('field', row.field as string).neq('id', row.id as string);
          one = await c.from(table).upsert([row], opts);
        }
        if (one.error && !first) first = one.error;
      }
      fail(rows.length > 1 || table === 'entries' ? first : r.error);
    },
    async remove(table, ids) { const c = await getClient(); fail((await c.from(table).delete().in(PK[table] ?? 'id', ids)).error); },
    async pull(table, since, limit) {
      const c = await getClient();
      let q = c.from(table).select('*').order('updated_at', { ascending: true }).limit(limit);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q; fail(error);
      return (data ?? []) as Record<string, unknown>[];
    }
  };
}
