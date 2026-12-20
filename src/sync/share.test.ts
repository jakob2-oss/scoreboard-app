import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PzDb } from '../db';
import { SyncDb, createOutbox } from './outbox';
import { queueGamesOf } from './share';
import type { Game, Player } from '../model/types';
import { TPL } from '../test/fixtures';

const t = '2026-01-01T10:00:00.000Z';
const tpl = Object.values(TPL)[0] as Game['rules'];
const game = (id: string, ids: string[], extra: Partial<Game> = {}): Game => ({ id, rules: tpl, status: 'finished', startedAt: t,
  seats: ids.map((playerId, seat) => ({ playerId, seat })), createdAt: t, updatedAt: t, ...extra });

describe('Partien eines Spielers teilen', () => {
  it('legt nur seine Partien in die Warteschlange, mit Konto am Platz', async () => {
    const db = new PzDb('share-test');
    const players: Player[] = [
      { id: 'anna', name: 'Anna', color: '#f00', createdAt: t, updatedAt: t, linkedUserId: 'u-anna' },
      { id: 'ben', name: 'Ben', color: '#0f0', createdAt: t, updatedAt: t }
    ];
    await db.games.bulkPut([game('g1', ['anna', 'ben']), game('g2', ['ben']), game('g3', ['anna'], { deletedAt: t })]);
    await db.rounds.put({ id: 'r1', gameId: 'g1', index: 1, createdAt: t, updatedAt: t });
    await db.entries.put({ id: 'e1', gameId: 'g1', roundId: 'r1', playerId: 'anna', values: { score: 5 }, createdAt: t, updatedAt: t });
    const o = createOutbox(new SyncDb('share-sync'));
    expect(await queueGamesOf('anna', players, p => p.linkedUserId ?? null, o, db)).toBe(1);
    const p = await o.pending();
    // Zuletzt die Partie anstoßen, damit andere Geräte sie mit allen Einträgen neu holen
    expect(p.map(i => i.op === 'touch' ? 'touch' : i.table)).toEqual(['games', 'seats', 'seats', 'entries', 'touch']);
    expect(p.filter(i => i.table === 'seats').map(i => i.row.user_id ?? '').sort()).toEqual(['', 'u-anna']);
  });
});
