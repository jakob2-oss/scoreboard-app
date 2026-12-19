import { describe, expect, it } from 'vitest';
import { syncWhen } from './AccountUi';

describe('Zeitpunkt des letzten Abgleichs', () => {
  const now = new Date(2026, 11, 19, 18, 0);
  it('heute, gestern, sonst Datum', () => {
    expect(syncWhen(new Date(2026, 11, 19, 9, 5).toISOString(), now)).toBe('heute um 09:05');
    expect(syncWhen(new Date(2026, 11, 18, 23, 30).toISOString(), now)).toBe('gestern um 23:30');
    expect(syncWhen(new Date(2026, 11, 10, 12, 0).toISOString(), now)).toMatch(/^10\. Dez\.? um 12:00$/);
  });
});
