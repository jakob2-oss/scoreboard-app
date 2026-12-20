import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PzDb } from '../db';
import { applyRemoteGame, claim, claimCount, conflictOf, deviceId, forgetSheets, isScorer, keepMine, queueGameState, scorers, takeTheirs } from './live';
import { createOutbox, SyncDb } from './outbox';
import { createGame } from '../game/engine';
import { seatIdOf, toUuid, type Sheet } from './map';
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
    // Das Fremde hier ist ein eigener Stand: erst fragen, dann übernehmen
    expect(conflictOf(gid)).not.toBeNull();
    await takeTheirs(gid, 'u-me', db);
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
    await applyRemoteGame(withSheet(sheet(3, 'lenas-handy', [['e1', A, 0, '', { score: 4 }], ['e2', B, 0, '', { score: 5 }]], [{ i: 0 }, { i: 1 }, { i: 2 }]), 'u-lena', '2026-01-01T10:06:00.000Z'), 'u-me', db);
    const c = conflictOf(gid)!;
    expect(c).not.toBeNull();
    expect([c.who, c.sameAccount, c.mine, c.theirs, c.from]).toEqual(['u-lena', false, 'r2', 'r1', 1]);
    expect((await live(db)).cells.map(x => x[0]).sort()).toEqual(['e1', 'offline']); // nichts überschrieben
    expect(isScorer(gid, 'u-me')).toBe(false); // gesperrt, bis entschieden
    await takeTheirs(gid, 'u-me', db);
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
