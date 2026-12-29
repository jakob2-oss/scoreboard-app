import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PzDb, createRepo, parseBackup } from './db';
import { createGame, emptyExtras, finish, liveRounds, restore, setScore, totals } from './game/engine';
import { gameDef } from './game/games';
import { TPL } from './test/fixtures';
import type { Player } from './model/types';
import type { Clock } from './lib/id';

function testClock(): Clock {
  let n = 0; let t = Date.UTC(2026, 0, 1);
  return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() };
}
let dbNo = 0;
const freshRepo = () => createRepo(new PzDb('test-' + (++dbNo)));
const players: Player[] = [
  { id: 'a', name: 'Anna', color: '#ef7a5c', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
  { id: 'b', name: 'Ben', color: '#3fb39b', createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' }
];

describe('Lokale Datenbank', () => {
  it('frühere Kniffel-Partien: leere Kniffel-Bonus-Zeile verschwindet, eine mit Punkten bleibt', async () => {
    const repo = freshRepo(); const c = testClock();
    for (const p of players) await repo.savePlayer(p);
    const kn = gameDef('kniffel')!.template;
    const mk = (pts: number) => {
      let s = createGame({ ...kn, params: { ...kn.params, xk: true } }, players, c);
      const x = liveRounds(s).slice(-1)[0];
      if (pts) s = setScore(s, x.id, 'a', pts, c).state;
      return { ...s, game: { ...s.game, status: 'finished' as const } };
    };
    const leer = mk(0), voll = mk(100);
    await repo.saveGame(leer); await repo.saveGame(voll);
    expect(await repo.dropEmptyExtras!(emptyExtras)).toBe(1);
    const left = async (id: string) => (await new PzDb('test-' + dbNo).rounds.where('gameId').equals(id).toArray()).filter(r => !r.deletedAt).length;
    expect(await left(leer.game.id)).toBe(13);
    expect(await left(voll.game.id)).toBe(14);
    expect(await repo.dropEmptyExtras!(emptyExtras)).toBe(0);
  });

  it('Einträge ohne Runde kommen in ihre Zeile zurück, eine belegte Zeile bleibt unangetastet', async () => {
    const repo = freshRepo(); const c = testClock(); const db = new PzDb('test-' + dbNo);
    for (const p of players) await repo.savePlayer(p);
    let s = createGame(TPL.free, players, c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'a', 5, c).state;
    await repo.saveGame({ ...s, game: { ...s.game, status: 'finished' } });
    const gid = s.game.id, derived = (g: string, i: number) => `d-${g}-${i}`;
    // Eintrag für Ben in der abgeleiteten Runde 0 (gibt es hier nicht), dazu einer für Anna dort (Zeile schon belegt)
    // und einer in Runde 3, die hier fehlt
    const base = { gameId: gid, categoryKey: null, createdAt: c.now(), updatedAt: c.now() };
    await db.entries.bulkPut([
      { ...base, id: 'o1', roundId: derived(gid, 0), playerId: 'b', values: { score: 7 } },
      { ...base, id: 'o2', roundId: derived(gid, 0), playerId: 'a', values: { score: 9 } },
      { ...base, id: 'o3', roundId: derived(gid, 3), playerId: 'a', values: { score: 1 } }
    ]);
    expect(await repo.rehomeOrphans!(derived)).toEqual([gid]);
    expect((await db.entries.get('o1'))!.roundId).toBe(r0);
    expect((await db.entries.get('o2'))!.roundId).toBe(derived(gid, 0));
    expect((await db.rounds.get(derived(gid, 3)))!.index).toBe(3);
    expect(await repo.rehomeOrphans!(derived)).toEqual([]);
  });

  it('gelöschte Serienpartie bleibt für die Serie, Regeln fremder Partien', async () => {
    const repo = freshRepo(); const c = testClock(); const db = new PzDb('test-' + dbNo);
    for (const p of players) await repo.savePlayer(p);
    let s = createGame(TPL.free, players, c);
    s = setScore(s, liveRounds(s)[0].id, 'a', 5, c).state;
    await repo.saveGame({ ...s, game: { ...s.game, status: 'finished', eventId: 'ev1', ownerId: 'u-lena' } });
    await repo.saveResults([{ id: 'r1', gameId: s.game.id, playerId: 'a', total: 5, place: 1, createdAt: c.now(), updatedAt: c.now() }]);
    await repo.deleteGame(s.game.id, c.now(), true);
    expect(await repo.loadHistory()).toHaveLength(0);
    expect((await repo.loadHistory(true))[0]).toMatchObject({ kept: true, eventId: null, scorer: 'u-lena' });
    await repo.restoreGame!(s.game.id, c.now());
    expect((await db.games.get(s.game.id))!.keepInSeries).toBe(false);
    expect((await repo.gameRules!('u-ich')).map(r => r.key)).toEqual([TPL.free.key]);
    expect(await repo.gameRules!('u-lena')).toEqual([]);
  });

  it('speichert Spieler und liefert sie in Anlege-Reihenfolge', async () => {
    const repo = freshRepo();
    await repo.savePlayer(players[1]);
    await repo.savePlayer(players[0]);
    expect((await repo.loadPlayers()).map(p => p.name)).toEqual(['Anna', 'Ben']);
  });

  it('lädt eine laufende Partie vollständig wieder', async () => {
    const repo = freshRepo(); const c = testClock();
    for (const p of players) await repo.savePlayer(p);
    let s = createGame(TPL.free, players, c);
    const r0 = liveRounds(s)[0].id;
    s = setScore(s, r0, 'a', 12, c).state;
    s = setScore(s, r0, 'b', 7, c).state;
    await repo.saveGame(s);
    const loaded = await repo.loadRunningGame();
    expect(loaded).not.toBeNull();
    expect(totals(loaded!)).toEqual({ a: 12, b: 7 });
    expect(loaded!.players.map(p => p.name)).toEqual(['Anna', 'Ben']);
  });

  it('behält nach Rückgängig gelöschte Datensätze als Markierung', async () => {
    const repo = freshRepo(); const c = testClock();
    for (const p of players) await repo.savePlayer(p);
    let s = createGame(TPL.free, players, c);
    const snap = s;
    s = setScore(s, liveRounds(s)[0].id, 'a', 5, c).state;
    await repo.saveGame(s);
    s = restore(s, snap, c);
    await repo.saveGame(s);
    const loaded = await repo.loadRunningGame();
    expect(totals(loaded!)).toEqual({ a: 0, b: 0 });
    expect(loaded!.entries).toHaveLength(1);
    expect(loaded!.entries[0].deletedAt).toBeTruthy();
  });

  it('speichert eigene Vorlagen, zuletzt gespielte zuerst', async () => {
    const repo = freshRepo();
    await repo.saveTemplate({ ...TPL.free, key: 'a', createdAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-03-01T00:00:00Z' });
    await repo.saveTemplate({ ...TPL.t500, key: 'b', createdAt: '2026-02-01T00:00:00Z', lastUsedAt: null });
    await repo.saveTemplate({ ...TPL.r10, key: 'c', createdAt: '2026-01-05T00:00:00Z', lastUsedAt: '2026-04-01T00:00:00Z' });
    expect((await repo.loadTemplates()).map(t => t.key)).toEqual(['c', 'a', 'b']);
  });

  it('liefert keine laufende Partie mehr, wenn sie beendet wurde', async () => {
    const repo = freshRepo(); const c = testClock();
    const s = createGame(TPL.free, players, c);
    await repo.saveGame(s);
    await repo.saveGame(finish(s, c));
    expect(await repo.loadRunningGame()).toBeNull();
  });

  it('sichert alles und führt eine Sicherung zusammen (neuerer Stand gewinnt)', async () => {
    const a = freshRepo(), b = freshRepo();
    await a.savePlayer({ id: 'p1', name: 'Anna', color: '#000', createdAt: '2026-01-01', updatedAt: '2026-01-02' });
    await a.saveTemplate({ ...TPL.free, key: 'k1', createdAt: '2026-01-01', updatedAt: '2026-01-01' });
    await b.savePlayer({ id: 'p1', name: 'Anna alt', color: '#000', createdAt: '2026-01-01', updatedAt: '2026-01-01' });
    const backup = JSON.parse(JSON.stringify(await a.exportAll()));
    expect(await b.importAll(backup)).toBe(2);
    expect((await b.loadPlayers())[0].name).toBe('Anna');
    expect(await b.importAll(backup)).toBe(0);
    await expect(b.importAll({ app: 'x' } as never)).rejects.toThrow();
  });

  it('liest Sicherungen auch mit BOM, Leerraum oder Text drumherum', async () => {
    const json = JSON.stringify(await freshRepo().exportAll());
    expect(parseBackup('\uFEFF' + json + '\n').app).toBe('punktezettel');
    expect(parseBackup('Oina no?\n' + json + '\n').app).toBe('punktezettel');
    expect(() => parseBackup('')).toThrow('leer');
    expect(() => parseBackup('  \n')).toThrow('leer');
    expect(() => parseBackup('hallo')).toThrow('keine');
    expect(() => parseBackup('{"app":"x","tables":{}}')).toThrow('keine');
  });

  it('löscht eine abgeschlossene Partie aus dem Verlauf', async () => {
    const repo = freshRepo(), t = '2026-01-01T00:00:00Z';
    await repo.saveGame({ game: { id: 'g1', createdAt: t, updatedAt: t, rules: TPL.free, status: 'finished', finishedAt: t, seats: [] } as never, players: [], rounds: [], entries: [] });
    await repo.saveResults([{ id: 'r1', createdAt: t, updatedAt: t, gameId: 'g1', playerId: 'p1', total: 5, place: 1 }]);
    expect(await repo.loadHistory()).toHaveLength(1);
    await repo.deleteGame('g1', '2026-01-02T00:00:00Z');
    expect(await repo.loadHistory()).toHaveLength(0);
  });

  it('liefert gelöschte Spieler getrennt', async () => {
    const repo = freshRepo();
    await repo.savePlayer({ id: 'p1', name: 'Anna', color: '#000', createdAt: '1', updatedAt: '1' });
    await repo.savePlayer({ id: 'p2', name: 'Ben', color: '#000', createdAt: '2', updatedAt: '2', deletedAt: '3' });
    expect((await repo.loadPlayers()).map(p => p.name)).toEqual(['Anna']);
    expect((await repo.loadDeletedPlayers()).map(p => p.name)).toEqual(['Ben']);
  });

  it('lädt mehrere laufende Partien, zuletzt geänderte zuerst', async () => {
    const repo = freshRepo();
    const g = (id: string, t: string) => ({ game: { id, createdAt: t, updatedAt: t, rules: TPL.free, status: 'running', seats: [] } as never, players: [], rounds: [], entries: [] });
    await repo.saveGame(g('a', '2026-01-01T00:00:00Z')); await repo.saveGame(g('b', '2026-01-03T00:00:00Z')); await repo.saveGame(g('c', '2026-01-02T00:00:00Z'));
    expect((await repo.loadRunningGames()).map(x => x.game.id)).toEqual(['b', 'c', 'a']);
    expect((await repo.loadRunningGame())!.game.id).toBe('b');
  });

  it('lädt eine laufende Teampartie mit ihren Teams', async () => {
    const repo = freshRepo(), t = '2026-01-01T00:00:00Z';
    const teams = [{ id: 'team-1', name: 'A & B', color: '#000', members: ['a', 'b'] }, { id: 'team-2', name: 'C & D', color: '#111', members: ['c', 'd'] }];
    await repo.saveGame({ game: { id: 'g', createdAt: t, updatedAt: t, rules: TPL.free, status: 'running', seats: [{ playerId: 'team-1', seat: 0 }, { playerId: 'team-2', seat: 1 }], teams } as never, players: [], rounds: [], entries: [] });
    const g = (await repo.loadRunningGames())[0];
    expect(g.players.map(p => p.name)).toEqual(['A & B', 'C & D']);
    expect(g.game.teams?.[0].members).toEqual(['a', 'b']);
  });
});
