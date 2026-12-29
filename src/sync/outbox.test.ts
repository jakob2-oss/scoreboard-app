import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { SyncDb, createOutbox, isNewer } from './outbox';

let n = 0;
const fresh = () => createOutbox(new SyncDb('sync-test-' + (++n)));

describe('Warteschlange für den Abgleich', () => {
  it('neuere Änderung gewinnt', () => {
    expect(isNewer('2026-01-02', '2026-01-01')).toBe(true);
    expect(isNewer('2026-01-01', '2026-01-02')).toBe(false);
    expect(isNewer('2026-01-01', undefined)).toBe(true);
    expect(isNewer(undefined, '2026-01-01')).toBe(false);
  });

  it('behält je Datensatz nur die neueste Änderung', async () => {
    const o = fresh();
    await o.put('entries', 'e1', { value: 3 }, '2026-01-01T10:00:00Z');
    await o.put('entries', 'e1', { value: 5 }, '2026-01-01T10:01:00Z');
    await o.put('entries', 'e1', { value: 1 }, '2026-01-01T09:00:00Z'); // verspätet, älter
    const p = await o.pending();
    expect(p).toHaveLength(1);
    expect(p[0].row).toEqual({ value: 5 });
  });

  it('sendet Partie vor Plätzen und Feldern', async () => {
    const o = fresh();
    await o.put('entries', 'e1', {}, '2026-01-01T10:00:00Z');
    await o.put('seats', 's1', {}, '2026-01-01T10:00:00Z');
    await o.put('games', 'g1', {}, '2026-01-01T10:05:00Z');
    expect((await o.pending()).map(i => i.table)).toEqual(['games', 'seats', 'entries']);
  });

  it('entfernt nach dem Senden nur, was sich nicht inzwischen geändert hat', async () => {
    const o = fresh();
    await o.put('entries', 'e1', { value: 3 }, '2026-01-01T10:00:00Z');
    const sent = await o.pending();
    await o.put('entries', 'e1', { value: 4 }, '2026-01-01T10:02:00Z'); // während des Sendens offline weiter eingetragen
    await o.done(sent);
    const left = await o.pending();
    expect(left).toHaveLength(1);
    expect(left[0].row).toEqual({ value: 4 });
    await o.done(left);
    expect(await o.count()).toBe(0);
  });

  it('zählt Fehlversuche und merkt sich den Stand je Tabelle', async () => {
    const o = fresh();
    await o.put('games', 'g1', {}, '2026-01-01T10:00:00Z');
    await o.failed(await o.pending());
    expect((await o.pending())[0].tries).toBe(1);
    expect(await o.getCursor('entries')).toBeUndefined();
    await o.setCursor('entries', '2026-01-01T10:00:00Z');
    expect(await o.getCursor('entries')).toBe('2026-01-01T10:00:00Z');
  });
});

describe('Verworfene Partie', () => {
  it('nimmt Partie, Plätze und Felder aus der Warteschlange, anderes bleibt', async () => {
    const box = createOutbox(new SyncDb('outbox-verworfen'));
    await box.put('games', 'g1', { id: 'g1' }, '2026-01-01T00:00:00.000Z');
    await box.put('seats', 's1', { id: 's1', game_id: 'g1' }, '2026-01-01T00:00:00.000Z');
    await box.put('entries', 'e1', { id: 'e1', game_id: 'g1' }, '2026-01-01T00:00:00.000Z');
    await box.put('entries', 'e2', { id: 'e2', game_id: 'g2' }, '2026-01-01T00:00:00.000Z');
    await box.dropGame('g1');
    expect((await box.pending()).map(x => x.key)).toEqual(['entries:e2']);
  });
});
