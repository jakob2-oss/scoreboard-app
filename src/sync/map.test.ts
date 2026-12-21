import { describe, expect, it } from 'vitest';
import { gameToRemote, remoteToGame, seatIdOf, toUuid, uuidFrom } from './map';
import type { Entry, Game, Player, Round } from '../model/types';
import { TPL } from '../test/fixtures';
import { gameDef } from '../game/games';

const t = '2026-01-01T10:00:00.000Z';
const players: Player[] = [
  { id: 'p-anna', name: 'Anna', color: '#ef7a5c', createdAt: t, updatedAt: t, linkedUserId: 'u-anna' },
  { id: 'p-ben', name: 'Ben', color: '#3fb39b', createdAt: t, updatedAt: t }
];
const tpl = Object.values(TPL)[0] as Game['rules'];
const game: Game = { id: '11111111-2222-4333-8444-555555555555', rules: tpl, status: 'running', startedAt: t,
  seats: [{ playerId: 'p-anna', seat: 0 }, { playerId: 'p-ben', seat: 1 }], createdAt: t, updatedAt: t };
const rounds: Round[] = [{ id: 'r1', gameId: game.id, index: 1, createdAt: t, updatedAt: t }];
const entries: Entry[] = [
  { id: 'e1', gameId: game.id, roundId: 'r1', playerId: 'p-anna', values: { score: 12 }, createdAt: t, updatedAt: t },
  { id: 'e2', gameId: game.id, roundId: 'r1', playerId: 'p-ben', values: { score: 7 }, createdAt: t, updatedAt: t, deletedAt: t }
];

describe('Umrechnung Partie und Server', () => {
  it('feste IDs sind gültige UUIDs und auf jedem Gerät gleich', () => {
    const a = uuidFrom('x', 'y');
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidFrom('x', 'y')).toBe(a);
    expect(uuidFrom('x', 'z')).not.toBe(a);
    expect(toUuid(game.id)).toBe(game.id);
    expect(toUuid('alt123')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('ein Feld geht nur einmal raus, der neueste Wert gewinnt', () => {
    const later = '2026-01-01T10:05:00.000Z';
    const two: Entry[] = [entries[0], { ...entries[0], id: 'e9', values: { score: 15 }, updatedAt: later }];
    const r = gameToRemote(game, rounds, two, players, p => p.linkedUserId ?? null);
    expect(r.entries.map(e => [e.id, e.value])).toEqual([[toUuid('e9'), { score: 15 }]]);
  });
  it('hin und zurück bleibt die Partie gleich', () => {
    const remote = gameToRemote(game, rounds, entries, players, p => p.linkedUserId ?? null);
    expect(remote.seats.map(s => s.user_id)).toEqual(['u-anna', null]);
    expect(remote.entries).toHaveLength(1); // gelöschte Einträge gehen nicht mit
    expect(remote.entries[0]).toMatchObject({ seat_id: seatIdOf(game.id, 'p-anna'), round: 1, field: '', value: { score: 12 } });
    const back = remoteToGame(remote, s => s.user_id === 'u-anna' ? 'lokal-anna' : 'lokal-ben');
    expect(back.game.seats).toEqual([{ playerId: 'lokal-anna', seat: 0 }, { playerId: 'lokal-ben', seat: 1 }]);
    expect(back.game.rules.key).toBe(tpl.key);
    expect(back.entries[0]).toMatchObject({ playerId: 'lokal-anna', values: { score: 12 } });
    expect(back.rounds.map(r => r.index)).toEqual([1]);
    expect(back.seatPlayers[1]).toMatchObject({ name: 'Ben', userId: null });
  });

  it('Kniffel ohne Zettel: Zeilen bekommen ihre Kategorie aus der Vorlage (sonst fehlt der Bonus)', () => {
    const kn = gameDef('kniffel')!.template as Game['rules'];
    const remote = gameToRemote({ ...game, rules: kn }, [{ ...rounds[0], index: 5 }], entries, players, p => p.linkedUserId ?? null);
    const back = remoteToGame(remote, () => 'x');
    expect(back.rounds[0].cat).toMatchObject({ label: 'Sechser', section: 'up' });
  });

  it('Einträge ohne gültige Runde gehen nicht mit (blockierten sonst Runde 0)', () => {
    const orphan: Entry = { id: 'e3', gameId: game.id, roundId: 'weg', playerId: 'p-ben', values: { score: 4 }, createdAt: t, updatedAt: t };
    const remote = gameToRemote(game, rounds, [...entries, orphan], players, () => null);
    expect(remote.entries.map(e => e.id)).toEqual([toUuid('e1')]);
  });
});

describe('Partie aus der Serie genommen', () => {
  it('behält ihre Serie auf dem Server und trägt den Vermerk', () => {
    const sid = '99999999-2222-4333-8444-555555555555';
    const r = gameToRemote({ ...game, leftFrom: sid }, [], [], players, () => null, null);
    expect(r.game.series_id).toBe(sid);
    expect((r.game.settings as { left?: boolean }).left).toBe(true);
    const plain = gameToRemote(game, [], [], players, () => null, sid);
    expect((plain.game.settings as { left?: boolean }).left).toBeUndefined();
  });
});
