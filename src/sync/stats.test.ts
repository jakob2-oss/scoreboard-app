import { describe, expect, it } from 'vitest';
import { friendStats } from './stats';
import type { HistGame } from '../game/stats';

const g = (id: string, key: string, day: string, places: Record<string, number>): HistGame => ({
  id, key, name: key, finishedAt: `2026-12-${day}T20:00:00.000Z`,
  results: Object.entries(places).map(([playerId, place]) => ({ playerId, place, total: 0 })) as HistGame['results']
});

describe('Kennzahlen fürs Freundesprofil', () => {
  const list = [
    g('1', 'kniffel', '01', { me: 1, a: 2 }),
    g('2', 'kniffel', '05', { me: 2, a: 1 }),
    g('3', 'wizard', '10', { me: 1, a: 2, b: 3 }),
    g('4', 'romme', '12', { me: 3, a: 1, b: 2 }),
    g('5', 'uno', '15', { me: 1, b: 2 }),
    g('6', 'skat', '01', { a: 1, b: 2 }) // ohne mich
  ];
  const now = Date.parse('2026-12-18T12:00:00Z');

  it('rechnet Leistung, Platz, Anteile und Form ohne Anzahl', () => {
    const all = friendStats(list, 'me', now).find(r => r.period === 'all')!;
    expect(all.avg_place).toBe(1.6);
    expect(all.game_shares[0]).toMatchObject({ game: 'kniffel', share: 0.4 });
    expect(all.game_shares[all.game_shares.length - 1]).toMatchObject({ game: 'andere', share: 0.2 });
    expect(all.game_shares.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
    expect(all.form).toEqual([2, 0, 2, 0, 2]);
    expect(JSON.stringify(all)).not.toMatch(/"(a|b)"/); // keine Mitspieler
  });

  it('rechnet die Leistung je Spiel, nur für Spiele mit mir', () => {
    const all = friendStats(list, 'me', now).find(r => r.period === 'all')!;
    expect(Object.keys(all.game_perf).sort()).toEqual(['kniffel', 'romme', 'uno', 'wizard']);
    expect(all.game_perf.uno).toBe(2);
    expect(all.game_perf.romme).toBe(0);
  });

  it('alle Zeilen tragen dieselben Felder, Auszeichnungen nie leer (sonst lehnt der Server das Paket ab)', () => {
    for (const rows of [friendStats(list, 'me', now), friendStats([], 'me', now)]) {
      const keys = rows.map(r => Object.keys(r).sort().join());
      expect(new Set(keys).size).toBe(1);
      for (const r of rows) expect(Array.isArray(r.awards)).toBe(true);
    }
  });

  it('ohne Partien bleibt alles leer', () => {
    const r = friendStats([], 'me', now);
    expect(r.map(x => x.period)).toEqual(['all', '30d', 'year']);
    expect(r[0]).toMatchObject({ performance: null, avg_place: null, game_shares: [], form: [], game_perf: {} });
  });

  it('Siege und Partien gehen über die Spalte klass hin und zurück', async () => {
    const { toServerRow, fromServerRow } = await import('./stats');
    const row = { period: 'all' as const, performance: 1.2, avg_place: 1.8, game_shares: [], form: [], game_perf: {}, wins: 3, played: 10,
      klass: { level: 2, name: 'Kenner', points: 20, from: 10, next: 40 } };
    const srv = toServerRow(row);
    expect(srv).not.toHaveProperty('wins');
    expect(fromServerRow(srv as never)).toEqual(row);
    const short = fromServerRow(toServerRow({ ...row, period: '30d', klass: undefined }) as never);
    expect(short).toMatchObject({ wins: 3, played: 10, klass: null });
  });
});

