import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PzDb } from '../db';
import { applyRemoteGame, claim, claimCount, isScorer, queueGameState, scorers } from './live';
import { createOutbox, SyncDb } from './outbox';
import { createGame } from '../game/engine';
import { seatIdOf, toUuid } from './map';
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

describe('Live-Partie senden', () => {
  it('der eigene Platz geht mit dem eigenen Konto raus, auch wenn die Partie das Merkmal „ich“ nicht trägt', async () => {
    const db = new PzDb('live-senden');
    const ich = { id: 'ich', name: 'Ben', color: '#000', self: true, createdAt: t1, updatedAt: t1 };
    const anna = { id: 'anna', name: 'Anna', color: '#111', linkedUserId: 'u-anna', createdAt: t1, updatedAt: t1 };
    const oma = { id: 'oma', name: 'Oma', color: '#222', createdAt: t1, updatedAt: t1 };
    await db.players.bulkPut([ich, anna, oma]);
    let n = 0;
    const gs = createGame(rules, [{ ...ich, self: undefined }, anna, oma], { now: () => t1, uid: () => 'id' + n++ });
    const outbox = createOutbox(new SyncDb('live-senden-box'));
    await queueGameState(gs, 'u-ben', outbox, db);
    const seats = (await outbox.db.outbox.toArray()).filter(x => x.table === 'seats').map(x => [x.row.name, x.row.user_id]);
    expect(seats).toEqual([['Ben', 'u-ben'], ['Anna', 'u-anna'], ['Oma', null]]);
  });
});

describe('Live-Partie empfangen', () => {
  it('Gastgeber: Runde gleicher Nummer bleibt eine Zeile, dasselbe Feld unter anderer ID wird ersetzt', async () => {
    const db = new PzDb('live-runden');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    // Eigene Runde 1 mit eigener ID und eigenem Eintrag für Lena (Platz b)
    await applyRemoteGame(remote(12, t1), 'u-me', db);
    const lena = (await db.players.toArray()).find(p => p.linkedUserId === 'u-lena')!.id;
    await db.rounds.clear(); await db.entries.clear();
    await db.rounds.put({ id: 'eigene-r1', gameId: gid, index: 1, createdAt: t1, updatedAt: t1 });
    await db.entries.put({ id: 'eigen', gameId: gid, roundId: 'eigene-r1', categoryKey: null, playerId: lena, values: { score: 3 }, createdAt: t1, updatedAt: t1 });
    // Vom Server: dasselbe Feld, neuer, andere ID
    await applyRemoteGame(remote(12, t2), 'u-me', db);
    expect((await db.rounds.where('gameId').equals(gid).toArray()).map(r => r.id)).toEqual(['eigene-r1']);
    const es = await db.entries.where('gameId').equals(gid).toArray();
    expect(es.map(e => [e.id, e.roundId, e.values])).toEqual([['e1', 'eigene-r1', { score: 12 }]]);
  });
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
    // Ich trage ein: Älteres vom Server ändert nichts
    const mineScoring = { ...remote(99, t1), game: { ...remote(99, t1).game, scorer_id: 'u-me' } };
    expect(await applyRemoteGame(mineScoring, 'u-me', db)).toBe(false);
    expect((await db.entries.get('e1'))!.values).toEqual({ score: 12 });
    // Lena trägt ein: ihr Stand gilt, auch wenn er älter aussieht (etwa offline Eingetragenes hier fällt weg)
    await db.entries.put({ ...(await db.entries.get('e1'))!, id: 'offline', values: { score: 5 } });
    expect(await applyRemoteGame(remote(99, t1), 'u-me', db)).toBe(true);
    expect((await db.entries.get('e1'))!.values).toEqual({ score: 99 });
    expect(await db.entries.get('offline')).toBeUndefined();
    scorers.set(gid, 'u-lena');
    expect(isScorer(gid, 'u-me')).toBe(false);
    expect(isScorer(gid, 'u-lena')).toBe(true);
    scorers.clear();
    expect(isScorer(gid, 'u-me')).toBe(true);
  });

  it('ein Abholen von vor meiner Übernahme ändert nicht, wer einträgt, und löscht nichts', async () => {
    const db = new PzDb('live-uebernahme');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(remote(12, t1), 'u-me', db);
    expect(isScorer(gid, 'u-me')).toBe(false); // Lena trägt ein
    const before = claimCount();
    claim(gid, 'u-me');
    const g = (await db.games.get(gid))!;
    await db.entries.put({ id: 'frisch', gameId: gid, roundId: (await db.rounds.toArray())[0].id, categoryKey: null, playerId: 'ich', values: { score: 4 }, createdAt: t2, updatedAt: t2 });
    // Antwort eines Abholens, das vor der Übernahme begann: Lena trägt noch ein
    await applyRemoteGame(remote(12, t1), 'u-me', db, before);
    expect(isScorer(gid, 'u-me')).toBe(true);
    expect(await db.entries.get('frisch')).toBeDefined();
    expect((await db.games.get(gid))!.id).toBe(g.id);
    // Ein späteres Abholen gilt wieder
    await applyRemoteGame(remote(12, t1), 'u-me', db);
    expect(isScorer(gid, 'u-me')).toBe(false);
    scorers.clear();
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

  it('ordnet die Serie der eigenen zu, auch wenn ihre ID keine UUID ist', async () => {
    const db = new PzDb('live-4');
    await db.players.put({ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 });
    await db.events.put({ id: 'mj3k2abc', name: 'Hütte', createdAt: t1, updatedAt: t1 });
    const r = remote(5, t2); r.game = { ...r.game, series_id: toUuid('mj3k2abc') } as typeof r.game;
    await applyRemoteGame(r, 'u-me', db);
    expect((await db.games.get(gid))!.eventId).toBe('mj3k2abc');
  });
});
