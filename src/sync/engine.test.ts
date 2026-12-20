import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { SyncDb, createOutbox, type SyncTable } from './outbox';
import { syncOnce, type LocalSink, type Remote } from './engine';

let n = 0;
const t0 = '2026-01-01T10:00:00Z';
type Row = Record<string, unknown>;
function fakeServer() {
  const data = new Map<string, Row>(); let down = false; const touched: string[] = [];
  const remote: Remote = {
    async upsert(t, rows) {
      if (down) throw new Error('Failed to fetch');
      if (rows.some(r => r.bad)) throw new Error('duplicate key value violates unique constraint');
      rows.forEach(r => data.set(t + ':' + r.id, r));
    },
    async touch(ids) { touched.push(...ids); },
    async remove(t, ids) { if (down) throw new Error('Failed to fetch'); ids.forEach(id => data.delete(t + ':' + id)); },
    async pull(t, since, limit) {
      if (down) throw new Error('Failed to fetch');
      return [...data.entries()].filter(([k, r]) => k.startsWith(t + ':') && (!since || String(r.updated_at) > since))
        .map(([, r]) => r).sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at))).slice(0, limit);
    }
  };
  return { remote, data, touched, setDown: (v: boolean) => { down = v; } };
}
function fakeLocal() {
  const rows = new Map<string, Row>();
  const sink: LocalSink = {
    async localUpdatedAt(t: SyncTable, id: string) { return rows.get(t + ':' + id)?.updated_at as string | undefined; },
    async apply(t: SyncTable, row: Row) { rows.set(t + ':' + row.id, row); }
  };
  return { sink, rows };
}

describe('Abgleich', () => {
  it('sendet offline Gesammeltes, sobald Netz da ist', async () => {
    const o = createOutbox(new SyncDb('eng-' + (++n))); const s = fakeServer(); const l = fakeLocal();
    s.setDown(true);
    await o.put('entries', 'e1', { id: 'e1', value: 3, updated_at: '2026-01-01T10:00:00Z' }, '2026-01-01T10:00:00Z');
    const r1 = await syncOnce(o, s.remote, l.sink, ['entries']);
    expect(r1.offline).toBe(true);
    expect(await o.count()).toBe(1);
    s.setDown(false);
    const r2 = await syncOnce(o, s.remote, l.sink, ['entries']);
    expect(r2.sent).toBe(1);
    expect(await o.count()).toBe(0);
    expect(s.data.get('entries:e1')?.value).toBe(3);
  });

  it('übernimmt nur neuere Stände vom Server und merkt sich, bis wann geholt wurde', async () => {
    const o = createOutbox(new SyncDb('eng-' + (++n))); const s = fakeServer(); const l = fakeLocal();
    s.data.set('entries:e1', { id: 'e1', value: 7, updated_at: '2026-01-01T10:05:00Z' });
    s.data.set('entries:e2', { id: 'e2', value: 1, updated_at: '2026-01-01T09:00:00Z' });
    l.rows.set('entries:e2', { id: 'e2', value: 2, updated_at: '2026-01-01T09:30:00Z' }); // lokal neuer
    const r = await syncOnce(o, s.remote, l.sink, ['entries']);
    expect(r.received).toBe(1);
    expect(l.rows.get('entries:e1')?.value).toBe(7);
    expect(l.rows.get('entries:e2')?.value).toBe(2);
    expect(await o.getCursor('entries')).toBe('2026-01-01T10:05:00Z');
    expect((await syncOnce(o, s.remote, l.sink, ['entries'])).received).toBe(0);
  });

  it('Löschen geht als eigene Anfrage', async () => {
    const o = createOutbox(new SyncDb('eng-' + (++n))); const s = fakeServer(); const l = fakeLocal();
    s.data.set('seats:s1', { id: 's1', updated_at: '2026-01-01T10:00:00Z' });
    await o.put('seats', 's1', {}, '2026-01-01T11:00:00Z', 'delete');
    await syncOnce(o, s.remote, l.sink, []);
    expect(s.data.has('seats:s1')).toBe(false);
  });

  it('ein abgelehnter Eintrag reißt das Paket nicht mit', async () => {
    const o = createOutbox(new SyncDb('eng-' + (++n))); const s = fakeServer(); const l = fakeLocal();
    for (const id of ['e1', 'e2', 'e3']) await o.put('entries', id, { id, bad: id === 'e2', updated_at: t0 }, t0);
    const r = await syncOnce(o, s.remote, l.sink, []);
    expect(r).toMatchObject({ sent: 2, failed: 1 });
    expect([...s.data.keys()].sort()).toEqual(['entries:e1', 'entries:e3']);
    expect(await o.count()).toBe(1);
  });

  it('stößt Partien erst nach ihren Einträgen an', async () => {
    const o = createOutbox(new SyncDb('eng-' + (++n))); const s = fakeServer(); const l = fakeLocal();
    await o.put('games', 'g1', {}, '2026-01-01T09:00:00Z', 'touch');
    await o.put('entries', 'e1', { id: 'e1', game_id: 'g1', updated_at: t0 }, t0);
    await o.put('games', 'g1', { id: 'g1', updated_at: t0 }, t0);
    const p = await o.pending();
    expect(p.map(i => i.op + ':' + i.table)).toEqual(['upsert:games', 'upsert:entries', 'touch:games']);
    await syncOnce(o, s.remote, l.sink, []);
    expect(s.touched).toEqual(['g1']);
    expect(await o.count()).toBe(0);
  });
});
