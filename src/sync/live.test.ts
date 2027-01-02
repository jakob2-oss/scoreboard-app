import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PzDb } from '../db';
import { applyRemoteGame, claim, claimCount, conflictOf, deviceId, forgetSheets, isOwnGame, isScorer, probeOwn, keepMine, queueGameState, scorers, takeTheirs } from './live';
import { createOutbox, SyncDb } from './outbox';
import { createGame } from '../game/engine';
import { seatIdOf, toUuid, type Sheet } from './map';
import { TPL } from '../test/fixtures';
import { gameDef } from '../game/games';

// Supabase-Client für die Prüfung auf Migration 014: Antwort je Test einstellbar
const rpcAnswer: { error: { code?: string; message: string } | null } = { error: null };
vi.mock('./client', () => ({ getClient: async () => ({ rpc: async () => ({ data: null, error: rpcAnswer.error }) }) }));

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
  it('Kniffel-Zeile ohne Kategorie bekommt sie nachgetragen, eine Zeile mit Kategorie bleibt', async () => {
    const db = new PzDb('live-kniffel-kat');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    const kn = gameDef('kniffel')!.template;
    const r = { ...remote(12, t1), game: { ...remote(12, t1).game, status: 'finished', scorer_id: null, settings: { rules: kn } } };
    // Früher ohne Kategorie angekommen
    await db.rounds.put({ id: 'alt', gameId: gid, index: 1, createdAt: t1, updatedAt: t1 });
    await db.games.put({ id: gid, rules: kn, status: 'finished', startedAt: t1, seats: [], createdAt: t1, updatedAt: t2 });
    await applyRemoteGame(r, 'u-me', db);
    const rows = (await db.rounds.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'alt', cat: { label: 'Zweier', section: 'up' } });
  });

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
  it('Eintrag in einer Runde, die es hier nicht gibt, kommt in die Zeile, in der er oben steht; wer anlegte, wird vermerkt', async () => {
    const db = new PzDb('live-verwaist');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(remote(12, t1), 'u-me', db);
    const r1 = (await db.rounds.toArray()).find(x => x.index === 1)!.id;
    // Früherer Fehler: derselbe Eintrag hängt an einer Runde, die es nicht gibt
    const e = (await db.entries.get('e1'))!;
    await db.entries.put({ ...e, roundId: 'gibt-es-nicht' });
    const r = remote(12, t2);
    await applyRemoteGame({ ...r, game: { ...r.game, owner_id: 'u-lena' } }, 'u-me', db);
    expect((await db.entries.get('e1'))!.roundId).toBe(r1);
    expect((await db.games.get(gid))!).toMatchObject({ ownerId: 'u-lena', scorerId: 'u-lena' });
  });

  it('aus der Serie genommen: die Partie verlässt sie auch hier', async () => {
    const db = new PzDb('live-left');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    const sid = '99999999-2222-4333-8444-555555555555';
    await db.events.put({ id: sid, name: 'Liga', createdAt: t1, updatedAt: t1 });
    const r = remote(12, t1);
    await applyRemoteGame({ ...r, game: { ...r.game, status: 'finished', series_id: sid } }, 'u-me', db);
    expect((await db.games.get(gid))!.eventId).toBe(sid);
    await applyRemoteGame({ ...r, game: { ...r.game, status: 'finished', series_id: sid, updated_at: t2, settings: { rules, left: true } } }, 'u-me', db);
    expect((await db.games.get(gid))!.eventId).toBeNull();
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

describe('Zettel spiegeln', () => {
  beforeEach(() => { forgetSheets(); scorers.clear(); });
  const A = seatIdOf(gid, 'a'), B = seatIdOf(gid, 'b'), C = seatIdOf(gid, 'c');
  const sheet = (rev: number, by: string, cells: Sheet['cells'], rounds: Sheet['rounds'] = [{ i: 0 }, { i: 1 }]): Sheet => ({ v: 1, rev, by, rounds, cells });
  const withSheet = (sh: Sheet, scorer: string, at = t2) => {
    const r = remote(0, at);
    return { ...r, entries: [], game: { ...r.game, scorer_id: scorer, settings: { rules, sheet: sh } } };
  };
  const live = async (db: PzDb) => {
    const rounds = (await db.rounds.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt);
    const idx = new Map(rounds.map(x => [x.id, x.index]));
    const es = (await db.entries.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt);
    return { rounds: rounds.map(x => [x.index, x.cat?.label ?? null]).sort(), cells: es.map(e => [e.id, e.playerId, idx.get(e.roundId ?? '') ?? -1, (e.values as { score: number }).score]).sort() };
  };
  const setup = async (name: string) => {
    const db = new PzDb(name);
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    return db;
  };

  /** Was hier geändert wurde, wie in der App zum Senden vormerken (offline: bleibt in der Warteschlange) */
  const vormerken = async (db: PzDb, name: string) => {
    const game = (await db.games.get(gid))!;
    await queueGameState({ game, players: await db.players.toArray(), rounds: await db.rounds.toArray(), entries: await db.entries.toArray() }, 'u-me', createOutbox(new SyncDb(name + '-vorgemerkt')), db);
  };
  it('wer zuschaut, hat danach genau den Zettel: Fremdes fällt weg, Runden samt Kategorie, IDs des Senders', async () => {
    const db = await setup('zettel-1');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena'), 'u-me', db);
    const lena = (await db.players.toArray()).find(p => p.linkedUserId === 'u-lena')!.id;
    const karl = (await db.players.toArray()).find(p => p.name === 'Opa Karl')!.id;
    // hier liegt etwas, das es beim Sender nicht gibt (Runde 5, ein Feld unter anderer ID im selben Platz)
    await db.rounds.put({ id: 'r5', gameId: gid, index: 5, createdAt: t1, updatedAt: t1 });
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    await db.entries.put({ id: 'fremd', gameId: gid, roundId: r0, playerId: lena, values: { score: 99 }, createdAt: t1, updatedAt: t2 });
    await db.entries.put({ id: 'weg', gameId: gid, roundId: 'r5', playerId: 'ich', values: { score: 1 }, createdAt: t1, updatedAt: t2 });
    const cat = { label: 'Dreierpasch', section: 'low' as const };
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 4 }], ['e2', B, 0, '', { score: 7 }], ['e3', C, 1, '', { score: 2 }]],
      [{ i: 0 }, { i: 1, cat }, { i: 2 }]), 'u-lena'), 'u-me', db);
    // Hier wurde nichts selbst eingetragen und gesendet: still gespiegelt, ohne Frage
    expect(conflictOf(gid)).toBeNull();
    expect(await live(db)).toEqual({
      rounds: [[0, null], [1, 'Dreierpasch'], [2, null]],
      cells: [['e1', 'ich', 0, 4], ['e2', lena, 0, 7], ['e3', karl, 1, 2]]
    });
    // Ein Feld leeren: es fehlt im Zettel, also auch hier weg
    await applyRemoteGame(withSheet(sheet(3, 'lenas-handy', [['e1', A, 0, '', { score: 4 }], ['e3', C, 1, '', { score: 2 }]], [{ i: 0 }, { i: 1, cat }]), 'u-lena'), 'u-me', db);
    expect((await live(db)).cells).toEqual([['e1', 'ich', 0, 4], ['e3', karl, 1, 2]]);
    scorers.clear();
  });

  it('wer zuschaut, folgt auch einer kleineren Fassung (neue Eintragende kannte die letzte nicht)', async () => {
    const db = await setup('zettel-2');
    await applyRemoteGame(withSheet(sheet(9, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena'), 'u-me', db);
    await applyRemoteGame(withSheet(sheet(4, 'karls-handy', [['e1', A, 0, '', { score: 8 }]]), 'u-karl'), 'u-me', db);
    expect((await live(db)).cells.map(c => c[3])).toEqual([8]);
    scorers.clear();
  });

  it('trage ich ein: mein Echo und ältere Fassungen ändern nichts, eine neuere von meinem anderen Gerät schon', async () => {
    const db = await setup('zettel-3');
    await applyRemoteGame(withSheet(sheet(5, deviceId, [['e1', A, 0, '', { score: 3 }]]), 'u-me'), 'u-me', db);
    expect((await live(db)).cells).toEqual([]); // mein eigenes Echo: nichts gespiegelt
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)?.id ?? 'r0';
    if (r0 === 'r0') await db.rounds.put({ id: 'r0', gameId: gid, index: 0, createdAt: t1, updatedAt: t1 });
    await db.entries.put({ id: 'mein', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 6 }, createdAt: t2, updatedAt: t2 });
    await applyRemoteGame(withSheet(sheet(4, 'mein-tablet', [['e1', A, 0, '', { score: 1 }]]), 'u-me'), 'u-me', db);
    expect((await live(db)).cells.map(c => c[0])).toEqual(['mein']); // ältere Fassung: bleibt
    await applyRemoteGame(withSheet(sheet(6, 'mein-tablet', [['e9', A, 0, '', { score: 2 }]]), 'u-me'), 'u-me', db);
    expect((await live(db)).cells.map(c => [c[0], c[3]])).toEqual([['e9', 2]]); // neuere vom anderen Gerät: gespiegelt
    scorers.clear();
  });

  it('nach „Weiter eintragen“ wird der letzte Stand einmal ganz gespiegelt', async () => {
    const db = await setup('zettel-4');
    await applyRemoteGame(withSheet(sheet(7, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena'), 'u-me', db);
    claim(gid, 'u-me');
    // Lena hatte zuletzt noch Fassung 3 geschickt, die mein Gerät nie sah (kleiner als meine 7, ich trage jetzt ein)
    await applyRemoteGame(withSheet(sheet(3, 'lenas-handy', [['e1', A, 0, '', { score: 5 }], ['e2', B, 1, '', { score: 1 }]]), 'u-me'), 'u-me', db);
    expect((await live(db)).cells.map(c => c[3]).sort()).toEqual([1, 5]);
    // danach gilt wieder: trage ich ein, ändern ältere Fassungen nichts
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', []), 'u-me'), 'u-me', db);
    expect((await live(db)).cells.length).toBe(2);
    scorers.clear();
  });

  it('eine überholte Antwort (älterer Serverstand) spiegelt nicht zurück', async () => {
    const db = await setup('zettel-6');
    await applyRemoteGame(withSheet(sheet(3, 'lenas-handy', [['e1', A, 0, '', { score: 9 }]]), 'u-lena', t2), 'u-me', db);
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 1 }]]), 'u-lena', t1), 'u-me', db);
    expect((await live(db)).cells.map(c => c[3])).toEqual([9]);
  });

  it('zwei Stände: hier offline weitergemacht, oben anders: fragen statt überschreiben, dann übernehmen', async () => {
    const db = await setup('zettel-konflikt-1');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    // ohne eigene Änderung: still gespiegelt
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 4 }]]), 'u-lena', t2), 'u-me', db);
    expect(conflictOf(gid)).toBeNull();
    // hier ging es weiter (nie oben angekommen)
    const r1 = (await db.rounds.toArray()).find(x => x.index === 1)!.id;
    await db.entries.put({ id: 'offline', gameId: gid, roundId: r1, playerId: 'ich', values: { score: 9 }, createdAt: t2, updatedAt: t2 });
    await vormerken(db, 'k1');
    await applyRemoteGame(withSheet(sheet(3, 'lenas-handy', [['e1', A, 0, '', { score: 4 }], ['e2', B, 0, '', { score: 5 }]], [{ i: 0 }, { i: 1 }, { i: 2 }]), 'u-lena', '2026-01-01T10:06:00.000Z'), 'u-me', db);
    const c = conflictOf(gid)!;
    expect(c).not.toBeNull();
    expect([c.who, c.sameAccount, c.mine, c.theirs, c.from]).toEqual(['u-lena', false, 'r2', 'r1', 1]);
    expect((await live(db)).cells.map(x => x[0]).sort()).toEqual(['e1', 'offline']); // nichts überschrieben
    expect(isScorer(gid, 'u-me')).toBe(false); // gesperrt, bis entschieden
    await takeTheirs(gid, 'u-me', undefined, db);
    expect(conflictOf(gid)).toBeNull();
    expect((await live(db)).cells.map(x => [x[0], x[3]])).toEqual([['e1', 4], ['e2', 5]]);
  });

  it('zwei Stände: gleicher Inhalt ist kein Konflikt', async () => {
    const db = await setup('zettel-konflikt-2');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    await db.entries.put({ id: 'e1', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 6 }, createdAt: t2, updatedAt: t2 });
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 6 }]]), 'u-lena', t2), 'u-me', db);
    expect(conflictOf(gid)).toBeNull();
  });

  it('zwei Stände mit dem eigenen anderen Gerät: meinen behalten schickt meinen Stand mit höherer Fassung', async () => {
    const db = await setup('zettel-konflikt-3');
    await applyRemoteGame(withSheet(sheet(4, 'mein-tablet', [['e1', A, 0, '', { score: 3 }]]), 'u-me', t1), 'u-me', db);
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    await db.entries.put({ id: 'hier', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 8 }, createdAt: t2, updatedAt: t2 });
    await db.entries.delete('e1');
    await vormerken(db, 'k3');
    await applyRemoteGame(withSheet(sheet(9, 'mein-tablet', [['e1', A, 0, '', { score: 3 }], ['e2', B, 1, '', { score: 2 }]]), 'u-me', t2), 'u-me', db);
    expect(conflictOf(gid)?.sameAccount).toBe(true);
    const box = createOutbox(new SyncDb('zettel-konflikt-3-box'));
    const players = await db.players.toArray();
    await keepMine(gid, 'u-me', players, box, db);
    expect(conflictOf(gid)).toBeNull();
    const g = (await box.db.outbox.toArray()).find(x => x.table === 'games')!.row as { settings: { sheet: Sheet } };
    expect(g.settings.sheet.rev).toBe(10);
    expect(g.settings.sheet.cells.map(x => [x[0], x[4]])).toEqual([[toUuid('hier'), { score: 8 }]]);
    expect(isScorer(gid, 'u-me')).toBe(true);
  });

  it('übernommen und gleich eingetragen: ein spätes Abholen des alten Stands fragt nicht und überschreibt nichts', async () => {
    const db = await setup('zettel-konflikt-4');
    await applyRemoteGame(withSheet(sheet(5, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    claim(gid, 'u-me');
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    const jetzt = new Date(Date.now() + 1000).toISOString();
    await db.entries.put({ id: 'frisch', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 6 }, createdAt: jetzt, updatedAt: jetzt });
    await db.entries.delete('e1');
    const gs = { game: (await db.games.get(gid))!, players: await db.players.toArray(), rounds: await db.rounds.toArray(), entries: await db.entries.toArray() };
    await queueGameState(gs, 'u-me', createOutbox(new SyncDb('zettel-konflikt-4-box')), db);
    // Der Server hat meine Übernahme, aber noch Lenas letzten Zettel
    await applyRemoteGame(withSheet(sheet(5, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-me', t2), 'u-me', db);
    expect(conflictOf(gid)).toBeNull();
    expect(await db.entries.get('frisch')).toBeDefined();
    expect(isScorer(gid, 'u-me')).toBe(true);
    scorers.clear();
  });

  const done = (r: ReturnType<typeof withSheet>) => ({ ...r, game: { ...r.game, status: 'finished', finished_at: t2 } });

  it('dort beendet, hier offline weitergemacht: fragen; übernehmen beendet die Partie auch hier', async () => {
    const db = await setup('zettel-konflikt-5');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    const r1 = (await db.rounds.toArray()).find(x => x.index === 1)!.id;
    const jetzt = new Date(Date.now() + 1000).toISOString();
    await db.entries.put({ id: 'offline', gameId: gid, roundId: r1, playerId: 'ich', values: { score: 9 }, createdAt: jetzt, updatedAt: jetzt });
    await db.games.update(gid, { updatedAt: jetzt });
    await vormerken(db, 'k5');
    await applyRemoteGame(done(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 3 }], ['e2', B, 0, '', { score: 5 }]]), 'u-lena', '2026-01-01T10:06:00.000Z')), 'u-me', db);
    const c = conflictOf(gid)!;
    expect([c.mineDone, c.theirsDone, c.here.cells.length, c.there.cells.length]).toEqual([false, true, 2, 2]);
    expect((await db.games.get(gid))!.status).toBe('running');
    await takeTheirs(gid, 'u-me', undefined, db);
    expect((await db.games.get(gid))!.status).toBe('finished'); // auch wenn hier zuletzt später geändert wurde
    expect((await live(db)).cells.map(x => x[0]).sort()).toEqual(['e1', 'e2']);
  });

  it('hier beendet (kam nie an), dort geht es weiter: fragen; übernehmen macht die Partie hier wieder laufend', async () => {
    const db = await setup('zettel-konflikt-6');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    const jetzt = new Date(Date.now() + 1000).toISOString();
    // hier beendet, bevor Lena weitermachte (ihr Stand ist neuer): darf trotzdem nicht still wieder laufen
    await db.games.update(gid, { status: 'finished', finishedAt: '2026-01-01T10:02:00.000Z', updatedAt: '2026-01-01T10:02:00.000Z' });
    await db.results.put({ id: 'res1', gameId: gid, playerId: 'ich', total: 3, place: 1, createdAt: jetzt, updatedAt: jetzt } as never);
    await vormerken(db, 'k6');
    // gleiche Felder, aber oben läuft sie weiter (mit einer neuen Runde)
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 3 }], ['e2', B, 1, '', { score: 4 }]]), 'u-lena', '2026-01-01T10:06:00.000Z'), 'u-me', db);
    const c = conflictOf(gid)!;
    expect([c.mineDone, c.theirsDone]).toEqual([true, false]);
    expect((await db.games.get(gid))!.status).toBe('finished');
    await takeTheirs(gid, 'u-me', undefined, db);
    expect((await db.games.get(gid))!.status).toBe('running');
    expect(await db.results.where('gameId').equals(gid).count()).toBe(0);
  });

  it('beendet und gleich: kein Hinweis; ändert die Eintragende danach noch etwas, wird das Ergebnis neu gerechnet', async () => {
    const db = await setup('zettel-konflikt-7');
    await applyRemoteGame(done(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1)), 'u-me', db);
    await db.results.put({ id: 'res1', gameId: gid, playerId: 'ich', total: 3, place: 1, createdAt: t1, updatedAt: t1 } as never);
    await applyRemoteGame(done(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 7 }]]), 'u-lena', t2)), 'u-me', db);
    expect(conflictOf(gid)).toBeNull();
    expect((await live(db)).cells.map(x => x[3])).toEqual([7]);
    expect(await db.results.where('gameId').equals(gid).count()).toBe(0);
  });

  it('nach „Stand übernehmen“ geht nichts mehr von meinem alten Stand hoch', async () => {
    const db = await setup('zettel-konflikt-8');
    await applyRemoteGame(withSheet(sheet(1, 'lenas-handy', [['e1', A, 0, '', { score: 3 }]]), 'u-lena', t1), 'u-me', db);
    const box = createOutbox(new SyncDb('zettel-konflikt-8-box'));
    await box.put('games', gid, { id: gid }, t2);
    await box.put('entries', 'x1', { id: 'x1', game_id: gid }, t2);
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    const jetzt = new Date(Date.now() + 1000).toISOString();
    await db.entries.put({ id: 'offline', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 9 }, createdAt: jetzt, updatedAt: jetzt });
    await db.entries.delete('e1');
    await vormerken(db, 'k8');
    await applyRemoteGame(withSheet(sheet(2, 'lenas-handy', [['e1', A, 0, '', { score: 4 }]]), 'u-lena', t2), 'u-me', db);
    expect(conflictOf(gid)).not.toBeNull();
    await takeTheirs(gid, 'u-me', box, db);
    expect(await box.count()).toBe(0);
  });

  it('Partie kam an, bevor ihre Plätze oben waren: Plätze kommen nach, der Zettel wird dann doch übernommen', async () => {
    const db = await setup('zettel-plaetze');
    const ohne = withSheet(sheet(2, 'mein-tablet', [['e1', A, 0, '', { score: 4 }]]), 'u-me', t1);
    await applyRemoteGame({ ...ohne, seats: [] }, 'u-me', db);
    expect((await db.games.get(gid))!.seats.length).toBe(0);
    // dieselbe Fassung, jetzt mit Plätzen (Partie selbst unverändert)
    await applyRemoteGame(ohne, 'u-me', db);
    expect((await db.games.get(gid))!.seats.length).toBeGreaterThan(0);
    expect((await live(db)).cells.map(x => [x[0], x[3]])).toEqual([['e1', 4]]);
    scorers.clear();
  });

  it('was schon genau so oben steht, wird nicht noch einmal gesendet (zwei eigene Geräte schaukeln sich nicht auf)', async () => {
    const db = await setup('zettel-kein-echo');
    await applyRemoteGame(withSheet(sheet(3, 'mein-tablet', [['e1', A, 0, '', { score: 3 }]]), 'u-me', t1), 'u-me', db);
    const box = createOutbox(new SyncDb('zettel-kein-echo-box'));
    const game = (await db.games.get(gid))!;
    const gs = { game, players: await db.players.toArray(), rounds: await db.rounds.toArray(), entries: await db.entries.toArray() };
    await queueGameState(gs, 'u-me', box, db);
    expect(await box.count()).toBe(0);
    // eine echte Änderung geht raus
    await db.entries.update('e1', { values: { score: 5 } });
    await queueGameState({ ...gs, entries: await db.entries.toArray() }, 'u-me', box, db);
    expect(await box.count()).toBeGreaterThan(0);
    scorers.clear();
  });

  it('beim Senden geht der ganze Zettel mit, Fassung zählt hoch', async () => {
    const db = await setup('zettel-5');
    let n = 0;
    const gs = createGame(rules, [{ id: 'ich', name: 'Jakob', color: '#000', createdAt: t1, updatedAt: t1 }, { id: 'oma', name: 'Oma', color: '#111', createdAt: t1, updatedAt: t1 }], { now: () => t1, uid: () => 'id' + n++ });
    const box = createOutbox(new SyncDb('zettel-5-box'));
    await queueGameState(gs, 'u-me', box, db);
    await queueGameState(gs, 'u-me', box, db);
    const g = (await box.db.outbox.toArray()).find(x => x.table === 'games')!.row as { settings: { sheet: Sheet } };
    expect(g.settings.sheet.by).toBe(deviceId);
    expect(g.settings.sheet.rev).toBe(2);
    expect(g.settings.sheet.rounds.length).toBe(gs.rounds.length);
  });
});

describe('Eigene Zettel', () => {
  beforeEach(() => { forgetSheets(); scorers.clear(); });
  const A = seatIdOf(gid, 'a'), B = seatIdOf(gid, 'b'), C = seatIdOf(gid, 'c');
  const own = (rev: number, by: string, cells: Sheet['cells'], scorer: string, at: string) => {
    const r = remote(0, at);
    return { ...r, entries: [], game: { ...r.game, scorer_id: scorer, settings: { rules, own: true, sheet: { v: 1 as const, rev, by, rounds: [{ i: 0 }, { i: 1 }], cells } } } };
  };
  const cells = async (db: PzDb) => (await db.entries.where('gameId').equals(gid).toArray()).filter(x => !x.deletedAt)
    .map(e => [e.playerId, (e.values as { score: number }).score]).sort();

  it('als Mitspielerin: eigene Felder bleiben, alle anderen kommen vom Server', async () => {
    const db = new PzDb('own-1');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, 'lenas-handy', [['e1', B, 0, '', { score: 3 }]], 'u-lena', t1), 'u-me', db);
    const lena = (await db.players.toArray()).find(p => p.linkedUserId === 'u-lena')!.id;
    const karl = (await db.players.toArray()).find(p => p.name === 'Opa Karl')!.id;
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    // Hier eingetragen, oben noch nicht angekommen
    await db.entries.put({ id: 'mein', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 25 }, createdAt: t1, updatedAt: t2 });
    // Oben: Lena weiter, Karl neu, mein Platz noch leer bzw. alt
    await applyRemoteGame(own(2, 'lenas-handy', [['e1', B, 0, '', { score: 4 }], ['e3', C, 0, '', { score: 8 }], ['alt', A, 0, '', { score: 1 }]], 'u-lena', t2), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 25], [karl, 8], [lena, 4]].sort());
    expect(conflictOf(gid)).toBeNull();
  });

  it('wo die Partie geleitet wird: Felder der Freunde vom Server, eigene und die der Gäste bleiben', async () => {
    const db = new PzDb('own-2');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, deviceId, [], 'u-me', t1), 'u-me', db);
    const lena = (await db.players.toArray()).find(p => p.linkedUserId === 'u-lena')!.id;
    const karl = (await db.players.toArray()).find(p => p.name === 'Opa Karl')!.id;
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    await db.entries.bulkPut([
      { id: 'mein', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 12 }, createdAt: t1, updatedAt: t2 },
      { id: 'karl', gameId: gid, roundId: r0, playerId: karl, values: { score: 6 }, createdAt: t1, updatedAt: t2 }]);
    // Lena schreibt ihren Platz selbst (der Server führt zusammen, Karl und ich fehlen dort noch)
    await applyRemoteGame(own(2, 'lenas-handy', [['l1', B, 0, '', { score: 30 }]], 'u-me', t2), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 12], [karl, 6], [lena, 30]].sort());
    expect(conflictOf(gid)).toBeNull();
  });

  it('noch nichts eingetragen (neu installiert): der eigene Platz kommt vom Server', async () => {
    const db = new PzDb('own-3');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(3, 'lenas-handy', [['m1', A, 0, '', { score: 17 }]], 'u-lena', t1), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 17]]);
  });

  it('beendet: alles vom Server, auch der eigene Platz', async () => {
    const db = new PzDb('own-4');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, 'lenas-handy', [['m1', A, 0, '', { score: 5 }]], 'u-lena', t1), 'u-me', db);
    const e = (await db.entries.get('m1'))!;
    await db.entries.put({ ...e, values: { score: 9 }, updatedAt: t2 });
    const fin = own(2, 'lenas-handy', [['m1', A, 0, '', { score: 5 }]], 'u-lena', t2);
    await applyRemoteGame({ ...fin, game: { ...fin.game, status: 'finished' } }, 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 5]]);
  });

  it('fremde Eintrags-ID überschreibt nichts: Lena schickt die ID meines Feldes für ihren Platz', async () => {
    const db = new PzDb('own-5');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, deviceId, [], 'u-me', t1), 'u-me', db);
    const r0 = (await db.rounds.toArray()).find(x => x.index === 0)!.id;
    await db.entries.put({ id: 'mein', gameId: gid, roundId: r0, playerId: 'ich', values: { score: 12 }, createdAt: t1, updatedAt: t2 });
    await applyRemoteGame(own(2, 'lenas-handy', [['mein', B, 1, '', { score: 99 }]], 'u-me', t2), 'u-me', db);
    const e = (await db.entries.get('mein'))!;
    expect([e.playerId, (e.values as { score: number }).score]).toEqual(['ich', 12]);
  });

  it('dasselbe Konto auf zwei Geräten: hier unverändert, dann gilt, was das andere Gerät oben eingetragen hat', async () => {
    const db = new PzDb('own-6');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, 'lenas-handy', [['m1', A, 0, '', { score: 5 }]], 'u-lena', t1), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 5]]);
    // Mein iPad trägt 20 ein; hier wurde seit dem letzten Stand nichts geändert
    await applyRemoteGame(own(2, 'ipad', [['m1', A, 0, '', { score: 20 }]], 'u-lena', t2), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 20]]);
  });

  it('eigene Änderung hier, noch nicht oben: sie bleibt, auch wenn oben ein anderer Stand ankommt', async () => {
    const db = new PzDb('own-7');
    await db.players.bulkPut([{ id: 'ich', name: 'Jakob', color: '#000', self: true, createdAt: t1, updatedAt: t1 }]);
    await applyRemoteGame(own(1, 'lenas-handy', [['m1', A, 0, '', { score: 5 }]], 'u-lena', t1), 'u-me', db);
    const e = (await db.entries.get('m1'))!;
    await db.entries.put({ ...e, values: { score: 7 }, updatedAt: t2 });
    await applyRemoteGame(own(2, 'ipad', [['m1', A, 0, '', { score: 20 }]], 'u-lena', t2), 'u-me', db);
    expect(await cells(db)).toEqual([['ich', 7]]);
  });

  it('Probe mit kurzem Serverfehler: nicht merken, beim nächsten Mal erkennt sie die fehlende Funktion', async () => {
    const g = { game: { id: gid, own: true, status: 'running' } } as unknown as Parameters<typeof isOwnGame>[0];
    rpcAnswer.error = { code: '503', message: 'Service Unavailable' };
    expect(await probeOwn()).toBe(true);
    rpcAnswer.error = { code: 'PGRST202', message: 'Could not find the function public.write_own_cells' };
    expect(await probeOwn()).toBe(false);
    expect(isOwnGame(g)).toBe(false);
  });

  it('Server ohne Migration 014: Leitung erkennt es, die Partie gilt nicht mehr als eigene Zettel', async () => {
    const g = { game: { id: gid, own: true, status: 'running' } } as unknown as Parameters<typeof isOwnGame>[0];
    rpcAnswer.error = { code: 'PGRST202', message: 'Could not find the function public.write_own_cells' };
    expect(isOwnGame(g)).toBe(true);
    expect(await probeOwn()).toBe(false);
    expect(isOwnGame(g)).toBe(false);
  });

  it('Server mit Migration 014: die Probe lehnt der Server nur ab, eigene Zettel bleiben', async () => {
    const g = { game: { id: gid, own: true, status: 'running' } } as unknown as Parameters<typeof isOwnGame>[0];
    rpcAnswer.error = { code: 'P0001', message: 'nicht dein Platz' };
    expect(await probeOwn()).toBe(true);
    expect(isOwnGame(g)).toBe(true);
  });
});
