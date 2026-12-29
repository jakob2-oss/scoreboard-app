import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { isShared, pullShared } from './live';
import { sharedSeries } from './seriesSync';
import { toUuid } from './map';
import type { Outbox } from './outbox';

// Server im Kleinen: Zeilen je Tabelle, Abfragen wie supabase-js
type Row = Record<string, unknown> & { updated_at?: string };
const tables: Record<string, Row[]> = { games: [], seats: [], entries: [] };
const asked: string[] = [];
function query(t: string) {
  let rows = tables[t].slice();
  const q = {
    select: () => q,
    gt: (k: string, v: string) => { rows = rows.filter(r => String(r[k]) > v); return q; },
    eq: (k: string, v: unknown) => { rows = rows.filter(r => r[k] === v); if (k === 'series_id' || (k === 'id' && t === 'games')) asked.push(String(v)); return q; },
    order: (k: string) => { rows.sort((a, b) => String(a[k]).localeCompare(String(b[k]))); return q; },
    limit: (n: number) => { rows = rows.slice(0, n); return q; },
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok)
  };
  return q;
}
vi.mock('./client', () => ({ getClient: async () => ({ from: query }) }));

function memOutbox(cursor?: string) {
  const m = new Map<string, string>(); if (cursor) m.set('games', cursor);
  return { getCursor: async (t: string) => m.get(t), setCursor: async (t: string, v: string) => { m.set(t, v); }, m } as unknown as Outbox & { m: Map<string, string> };
}
const game = (id: string, at: string, series: string | null = null) => ({ id, updated_at: at, series_id: series, game_key: 'x', settings: {}, status: 'finished', started_at: at });

describe('Partien vom Server holen', () => {
  it('neu geholt: auch Partien vor dem Merker; neue Serie: alle ihre Partien', async () => {
    tables.games = [game('g-alt', '2026-01-01T00:00:00Z'), game('g-serie', '2026-01-02T00:00:00Z', 's1'), game('g-neu', '2026-03-01T00:00:00Z')];
    const box = memOutbox('2026-02-01T00:00:00Z');
    // Mit Merker nur das Neuere, mit neuer Serie zusätzlich deren alte Partie
    asked.length = 0;
    await pullShared('u-me', box, { series: ['s1'] }).catch(() => []);
    expect(asked.filter(x => x !== 's1').sort()).toEqual(['g-neu', 'g-serie']);
    expect(box.m.get('games')).toBe('2026-03-01T00:00:00Z');
    asked.length = 0;
    await pullShared('u-me', box, { all: true }).catch(() => []);
    expect(asked.sort()).toEqual(['g-alt', 'g-neu', 'g-serie']);
    expect(box.m.get('games')).toBe('2026-03-01T00:00:00Z');
  });
  it('mehr als eine Seite: Merker rückt nur bis zur letzten geholten Zeile', async () => {
    tables.games = Array.from({ length: 1001 }, (_, i) => game(`g${i}`, `2026-01-01T00:00:00.${String(i).padStart(4, '0')}Z`));
    tables.seats = []; tables.entries = [];
    const box = memOutbox();
    await pullShared('u-me', box).catch(() => []);
    expect(box.m.get('games')).toBe('2026-01-01T00:00:00.0999Z');
  }, 20000); // viele Seiten: auf langsamen Rechnern (Intel-Mac bei GitHub) dauert das über 5 Sekunden
  it('Partie einer gemeinsamen Serie gilt als gemeinsam, auch ohne Freund am Tisch', () => {
    const gs = { game: { eventId: 'ev-1' }, players: [{ id: 'a', self: true }] } as unknown as Parameters<typeof isShared>[0];
    expect(isShared(gs, 'u-me')).toBe(false);
    sharedSeries.set(toUuid('ev-1'), 'u-me');
    expect(isShared(gs, 'u-me')).toBe(true);
    sharedSeries.clear();
  });
});
