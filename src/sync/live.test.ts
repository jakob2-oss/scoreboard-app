import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PzDb } from '../db';
import { applyRemoteGame, isScorer, scorers } from './live';
import { seatIdOf } from './map';
import { TPL } from '../test/fixtures';

const t1 = '2026-01-01T10:00:00.000Z', t2 = '2026-01-01T10:05:00.000Z';
const rules = Object.values(TPL)[0];
const gid = '11111111-2222-4333-8444-555555555555';
const remote = (value: number, at: string) => ({
  game: { id: gid, game_key: 'x', settings: { rules }, status: 'running', started_at: t1, updated_at: at, scorer_id: 'u-lena' },
  seats: [
    { id: seatIdOf(gid, 'a'), game_id: gid, position: 0, name: 'Jakob', user_id: 'u-me' },
    { id: seatIdOf(gid, 'b'), game_id: gid, position: 1, name: 'Lena', user_id: 'u-lena' },
    { id: seatIdOf(gid, 'c'), game_id: gid, position: 2, name: 'Opa Karl', user_id: null }
  ],
  entries: [{ id: 'e1', game_id: gid, seat_id: seatIdOf(gid, 'b'), round: 1, field: '', value: { score: value }, updated_at: at }]
});

describe('Live-Partie empfangen', () => {
  it('ordnet Plätze zu, legt Fehlende an und übernimmt nur Neueres', async () => {
    const db = new PzDb('live-1');
    await db.players.bulkPut([
      { id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 },
      { id: 'karl', name: 'Opa Karl', color: '#111', createdAt: t1, updatedAt: t1 }
    ]);
    expect(await applyRemoteGame(remote(12, t2), 'u-me', db)).toBe(true);
    const g = (await db.games.get(gid))!;
    const ps = await db.players.toArray();
    const lena = ps.find(p => p.linkedUserId === 'u-lena')!;
    expect(g.seats.map(s => s.playerId)).toEqual(['ich', lena.id, 'karl']);
    expect((await db.entries.get('e1'))!.values).toEqual({ score: 12 });
    expect(await applyRemoteGame(remote(99, t1), 'u-me', db)).toBe(false); // älter: nichts
    expect((await db.entries.get('e1'))!.values).toEqual({ score: 12 });
    expect(isScorer(gid, 'u-me')).toBe(false);
    expect(isScorer(gid, 'u-lena')).toBe(true);
    scorers.clear();
    expect(isScorer(gid, 'u-me')).toBe(true);
  });

  it('verknüpft den eigenen Platz, den jemand per QR-Code übernommen hat', async () => {
    const db = new PzDb('live-2');
    await db.players.bulkPut([
      { id: 'a', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 },
      { id: 'b', name: 'Lena', color: '#222', linkedUserId: 'u-lena', createdAt: t1, updatedAt: t1 },
      { id: 'c', name: 'Opa Karl', color: '#111', createdAt: t1, updatedAt: t1 }
    ]);
    const r = remote(5, t2); r.seats[2] = { ...r.seats[2], user_id: 'u-karl' as unknown as null };
    expect(await applyRemoteGame(r, 'u-me', db)).toBe(true);
    const ps = await db.players.toArray();
    expect(ps.length).toBe(3); // kein neuer Spieler
    expect(ps.find(p => p.id === 'c')!.linkedUserId).toBe('u-karl');
    expect((await db.games.get(gid))!.seats.map(s => s.playerId)).toEqual(['a', 'b', 'c']);
  });

  it('trägt die Serie nach, wenn die Partie früher ohne Serie ankam', async () => {
    const db = new PzDb('live-3');
    await db.players.put({ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 });
    await applyRemoteGame(remote(5, t2), 'u-me', db);
    expect((await db.games.get(gid))!.eventId).toBeNull();
    const r = remote(5, t2); r.game = { ...r.game, series_id: 'ser-1' } as typeof r.game;
    expect(await applyRemoteGame(r, 'u-me', db)).toBe(true);
    expect((await db.games.get(gid))!.eventId).toBe('ser-1');
  });

  it('nimmt die vorhandene Runde mit gleicher Nummer, statt sie doppelt anzulegen', async () => {
    const db = new PzDb('live-runde');
    await db.rounds.put({ id: 'meine-r1', gameId: gid, index: 1, createdAt: t1, updatedAt: t1 });
    await applyRemoteGame(remote(12, t2), 'u-me', db);
    expect((await db.rounds.where('gameId').equals(gid).toArray()).map(r => r.id)).toEqual(['meine-r1']);
    expect((await db.entries.get('e1'))!.roundId).toBe('meine-r1');
  });
});
