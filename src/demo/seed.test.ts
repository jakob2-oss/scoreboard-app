import { describe, expect, it } from 'vitest';
import { shiftDates } from './seed';
import b from './beispiel.json';

describe('Beispiel-Welt', () => {
  it('verschiebt nur Zeitpunkte, ganze Tage', () => {
    const v = shiftDates({ at: '2026-12-01T19:30:00.000Z', name: 'Lena', n: 3, l: ['2026-12-02T10:00:00Z', 'x'] }, 2 * 864e5);
    expect(v).toEqual({ at: '2026-12-03T19:30:00.000Z', name: 'Lena', n: 3, l: ['2026-12-04T10:00:00.000Z', 'x'] });
  });
  it('enthält mich, Freunde, Serien, ein fertiges Turnier und eine laufende Partie', () => {
    const t = (b as { tables: Record<string, Record<string, unknown>[]> }).tables;
    expect(t.players.some(p => p.self)).toBe(true);
    expect(t.players.filter(p => typeof p.linkedUserId === 'string' && String(p.linkedUserId).startsWith('demo-')).length).toBe(3);
    expect(t.events.map(e => e.name)).toEqual(expect.arrayContaining(['Spieleabend', 'Weihnachtsturnier', 'Hüttenwochenende']));
    expect(t.games.some(g => g.status === 'running')).toBe(true);
    expect(t.games.filter(g => g.status === 'finished').length).toBeGreaterThan(50);
    expect(JSON.stringify(t)).not.toContain('Yahtzee');
  });
});
