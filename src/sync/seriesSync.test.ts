import { describe, expect, it, vi } from 'vitest';
import type { GameEvent, Player } from '../model/types';
import type { Outbox } from './outbox';
import { eventToRemote, type RemoteSeries } from './series';

// Server im Kleinen: Serien mit Leitung, Abfragen wie supabase-js
let rows: (RemoteSeries & { owner_id: string | null })[] = [];
function query() {
  let out = rows.slice();
  const q = {
    select: () => q,
    gt: (k: string, v: string) => { out = out.filter(r => String((r as unknown as Record<string, unknown>)[k]) > v); return q; },
    order: () => q, limit: () => q,
    then: (ok: (v: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: out, error: null }).then(ok)
  };
  return q;
}
vi.mock('./client', () => ({ getClient: async () => ({ from: query }) }));

const t = '2026-12-18T10:00:00.000Z';
const P = (id: string, name: string, extra: Partial<Player> = {}): Player => ({ id, name, color: '#123456', createdAt: t, updatedAt: t, ...extra });
const players = [P('p-ich', 'Gaven', { self: true }), P('p-jakob', 'Jakob', { linkedUserId: 'u-jakob' })];
const ev = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', name: '1 vs. 1', createdAt: t, updatedAt: t, members: ['p-ich', 'p-jakob'] } as unknown as GameEvent;
function memOutbox() {
  const m = new Map<string, string>(); const put: string[] = [];
  return { getCursor: async (k: string) => m.get(k), setCursor: async (k: string, v: string) => { m.set(k, v); }, put: async (table: string, id: string) => { put.push(`${table}:${id}`); }, m, puts: put } as unknown as Outbox & { puts: string[] };
}

describe('Serien eines Mitglieds', () => {
  it('sendet keine Serie, bevor die Leitung bekannt ist, und als Mitglied nie', async () => {
    const ss = await import('./seriesSync');
    ss.sharedSeries.clear(); ss.setOwnersLoaded(false);
    const box = memOutbox();
    expect(await ss.queueSeries([ev], players, 'u-ich', box)).toBe(0);
    rows = [{ ...eventToRemote(ev, players, p => (p.self ? 'u-jakob' : null)), owner_id: 'u-jakob' }];
    await ss.loadOwners();
    expect(ss.sharedSeries.get(ev.id)).toBe('u-jakob');
    expect(await ss.queueSeries([ev], players, 'u-ich', box)).toBe(0);
    expect(box.puts).toEqual([]);
    expect(ss.isMemberOnly(ev, 'u-ich')).toBe(true);
  });

  it('übernimmt den Stand der Leitung, auch wenn hier inzwischen etwas geändert wurde', async () => {
    const ss = await import('./seriesSync');
    const remote = { ...eventToRemote({ ...ev, name: 'Stand der Leitung' }, players, p => (p.self ? 'u-ich' : p.linkedUserId ?? null)), owner_id: 'u-jakob', updated_at: '2026-12-19T10:00:00.000Z' };
    rows = [remote];
    const local = { ...ev, updatedAt: '2026-12-20T10:00:00.000Z' }; // hier später geändert (kam nie bei der Leitung an)
    const out = await ss.pullSeries('u-ich', memOutbox(), [local], players);
    expect(out).toHaveLength(1);
    expect(out[0].ev.name).toBe('Stand der Leitung');
    // derselbe Stand noch einmal: nichts zu tun
    expect(await ss.pullSeries('u-ich', memOutbox(), [out[0].ev], players)).toHaveLength(0);
  });

  it('wer was aus der Serie nehmen darf', async () => {
    const ss = await import('./seriesSync'), { removeWay } = await import('./seriesRemove');
    ss.sharedSeries.clear();
    expect(removeWay(ev, {}, 'u-ich')).toBe('local');
    ss.sharedSeries.set(ev.id, 'u-ich');
    expect(removeWay(ev, { scorer: 'u-jakob' }, 'u-ich')).toBe('lead');
    ss.sharedSeries.set(ev.id, 'u-jakob');
    expect(removeWay(ev, {}, 'u-ich')).toBe('scorer');
    expect(removeWay(ev, { scorer: 'u-ich' }, 'u-ich')).toBe('scorer');
    expect(removeWay(ev, { scorer: 'u-jakob' }, 'u-ich')).toBe('ask');
    ss.sharedSeries.clear();
  });
});
