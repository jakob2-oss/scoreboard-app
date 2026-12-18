import { describe, expect, it } from 'vitest';
import { applyImport, buildPacket, isPacket, packetName, planImport, type Source } from './share';

const T = '2026-03-01T10:00:00Z';
const pl = (id: string, name: string, extra = {}) => ({ id, name, color: '#f00', createdAt: T, updatedAt: T, ...extra });
const game = (id: string, ev: string | null, seats: string[], extra = {}) => ({
  id, status: 'finished', eventId: ev, rules: { key: 'kniffel', name: 'Kniffel' }, startedAt: T, createdAt: T, updatedAt: T, finishedAt: T,
  seats: seats.map((playerId, seat) => ({ playerId, seat })), ...extra
});
const res = (gameId: string, playerId: string, place: number) => ({ id: gameId + playerId, gameId, playerId, total: 10, place, createdAt: T, updatedAt: T });

function source(): Source {
  return {
    players: [pl('a', 'Anna', { photo: 'data:image/jpeg;base64,xxx', self: true }), pl('b', 'Ben'), pl('c', 'Clara')],
    games: [game('g1', 'e1', ['a', 'b']), game('g2', 'e1', ['a', 'c']), game('g3', null, ['b', 'c']), game('g4', 'e1', ['a', 'b'], { status: 'running' }),
      game('g5', 'e1', ['a', 'b'], { deletedAt: T })],
    rounds: [{ id: 'r1', gameId: 'g1', index: 1, createdAt: T, updatedAt: T }],
    entries: [{ id: 'x1', gameId: 'g1', roundId: 'r1', playerId: 'a', values: { score: 5 }, createdAt: T, updatedAt: T }],
    results: [res('g1', 'a', 1), res('g1', 'b', 2), res('g2', 'a', 2), res('g2', 'c', 1), res('g3', 'b', 1), res('g3', 'c', 2)],
    events: [{ id: 'e1', name: 'Hüttenliga', bannerPhoto: 'data:big', bannerSrc: 'data:orig', active: true, createdAt: T, updatedAt: T }],
    templates: []
  };
}

describe('Paket bauen', () => {
  it('Serie: nur beendete Partien, gelöschte als Markierung, Titelbild ja, Spielerfotos nein', () => {
    const p = buildPacket(source(), { eventId: 'e1' }, T)!;
    expect(isPacket(JSON.parse(JSON.stringify(p)))).toBe(true);
    expect(p.title).toBe('Hüttenliga');
    expect(p.tables.games!.map(g => g.id)).toEqual(['g1', 'g2', 'g5']);
    expect(p.tables.games!.find(g => g.id === 'g5')!.deletedAt).toBe(T);
    expect(p.tables.players!.map(x => x.id).sort()).toEqual(['a', 'b', 'c']);
    expect(p.tables.players!.some(x => 'photo' in x || 'self' in x)).toBe(false);
    expect(p.tables.events![0].bannerPhoto).toBe('data:big');
    expect(p.tables.events![0].bannerSrc ?? null).toBeNull();
    expect(p.tables.entries!.length).toBe(1);
  });
  it('Einzelne Partie: nur ihre Spieler', () => {
    const p = buildPacket(source(), { gameId: 'g3' }, T)!;
    expect(p.title).toBe('Kniffel');
    expect(p.eventId).toBeNull();
    expect(p.tables.players!.map(x => x.id).sort()).toEqual(['b', 'c']);
    expect(p.tables.events).toEqual([]);
  });
  it('Dateiname ohne Sonderzeichen', () => {
    expect(packetName('Hüttenliga 2026!')).toBe('Hüttenliga-2026.oinano');
  });
});

describe('Empfangen', () => {
  const p = buildPacket(source(), { eventId: 'e1' }, T)!;
  it('Gleiche Namen sind vorgewählt, sonst neu', () => {
    const plan = planImport(p, [{ id: 'x', name: 'anna ' }, { id: 'y', name: 'Dora' }], []);
    expect(plan).toMatchObject({ title: 'Hüttenliga', isEvent: true, games: 2, fresh: 2 });
    expect(Object.fromEntries(plan.players.map(g => [g.remote.name, g.match]))).toEqual({ Anna: 'x', Ben: null, Clara: null });
    expect(plan.players[0].remote.name).toBe('Anna');
  });
  it('Gemerkte Zuordnung hat Vorrang vor dem Namen', () => {
    const plan = planImport(p, [{ id: 'x', name: 'Anna' }, { id: 'z', name: 'Benni', aliases: ['b'] }], []);
    expect(plan.players.find(g => g.remote.id === 'b')!.match).toBe('z');
  });
  it('Spieler umschreiben, Zuordnung merken, neue behalten ihre ID', () => {
    const own = [{ id: 'x', name: 'Anna', color: '#000', createdAt: T, updatedAt: T }];
    const rows = applyImport(p, { a: 'x', b: null, c: null }, own, '2026-04-01T00:00:00Z');
    expect(rows.results.filter(r => r.gameId === 'g1').map(r => r.playerId)).toEqual(['x', 'b']);
    expect((rows.games[0].seats as { playerId: string }[]).map(s => s.playerId)).toEqual(['x', 'b']);
    expect(rows.entries[0].playerId).toBe('x');
    expect(rows.players.find(r => r.id === 'x')!.aliases).toEqual(['a']);
    expect(rows.players.filter(r => r.id !== 'x').map(r => r.id).sort()).toEqual(['b', 'c']);
  });
  it('Nachschicken: nur Neues zählt, Geändertes extra', () => {
    expect(planImport(p, [], [{ id: 'g1', updatedAt: T }])).toMatchObject({ fresh: 1, changed: 0 });
    expect(planImport(p, [], [{ id: 'g1', updatedAt: T }, { id: 'g2', updatedAt: '2026-01-01T00:00:00Z' }])).toMatchObject({ fresh: 0, changed: 1 });
  });
  it('Serie zählt als neu, auch wenn alle Partien schon da sind', () => {
    const local = [{ id: 'g1', updatedAt: T }, { id: 'g2', updatedAt: T }];
    const plan = planImport(p, [], local);
    expect(plan.fresh).toBe(0); expect(plan.eventNew).toBe(true);
    expect(planImport(p, [], local, [{ id: 'e1', updatedAt: T }]).eventNew).toBe(false);
    expect(p.tables.events![0].active).toBe(true);
  });
  it('Bekannte Partie mit neuerem Stand zählt als geändert, nicht als neu', () => {
    const p = buildPacket(source(), { eventId: 'e1' }, T)!;
    const plan = planImport(p, [], [{ id: 'g1', updatedAt: '2026-02-01T10:00:00Z' }, { id: 'g2', updatedAt: T }]);
    expect(plan).toMatchObject({ games: 2, fresh: 0, changed: 1 });
  });
  it('Hier gelöschte Partien und Serie kommen beim erneuten Einlesen zurück', () => {
    const p = buildPacket(source(), { eventId: 'e1' }, T)!, L = '2026-04-01T10:00:00Z', N = '2026-05-01T10:00:00Z';
    const local = [{ id: 'g1', updatedAt: L, deletedAt: L }, { id: 'g2', updatedAt: T }];
    const plan = planImport(p, [], local, [{ id: 'e1', updatedAt: L, deletedAt: L }]);
    expect(plan.fresh).toBe(1); expect(plan.eventNew).toBe(true);
    const rows = applyImport(p, {}, [], N, { games: ['g1', 'g5'], events: ['e1'] });
    expect(rows.games.find(g => g.id === 'g1')!.updatedAt).toBe(N);
    expect(rows.games.find(g => g.id === 'g2')!.updatedAt).toBe(T);
    // beim Absender gelöschte Partie bleibt gelöscht
    expect(rows.games.find(g => g.id === 'g5')!.updatedAt).toBe(T);
    expect(rows.results.filter(r => r.gameId === 'g1').every(r => r.updatedAt === N)).toBe(true);
    expect(rows.rounds[0].updatedAt).toBe(N); expect(rows.events[0].updatedAt).toBe(N);
  });
  it('Keine Sicherung und kein Fremdformat als Paket', () => {
    expect(isPacket({ app: 'punktezettel', tables: {} })).toBe(false);
  });
});
