import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { PzDb, createRepo } from '../db';
import { mergeDuplicates, slim, stampOf, syncBackup } from './backup';
import type { Game, Player } from '../model/types';
import { seatIdOf } from './map';

// Server im Kleinen: user_backup mit „neuerer Stand gewinnt“ und Serverzeit
type Row = { user_id: string; kind: string; row_id: string; data: Record<string, unknown>; client_updated_at: string; updated_at: string };
function server() {
  const rows = new Map<string, Row>(); let clock = 0;
  const from = () => {
    let list = [...rows.values()];
    const q = {
      select: () => q,
      eq: (k: keyof Row, v: string) => { list = list.filter(r => r[k] === v); return q; },
      gt: (k: keyof Row, v: string) => { list = list.filter(r => String(r[k]) > v); return q; },
      order: () => { list.sort((a, b) => a.updated_at.localeCompare(b.updated_at)); return q; },
      limit: (n: number) => { list = list.slice(0, n); return q; },
      then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: list, error: null }).then(ok),
      upsert: async (batch: Omit<Row, 'updated_at'>[]) => {
        for (const b of batch) {
          const k = `${b.user_id}:${b.kind}:${b.row_id}`, old = rows.get(k);
          if (old && b.client_updated_at < old.client_updated_at) continue;
          rows.set(k, { ...b, updated_at: `2026-12-18T00:00:${String(++clock).padStart(2, '0')}Z` });
        }
        return { error: null };
      }
    };
    return q;
  };
  return { rows, client: { from } };
}
const mem = () => { const m = new Map<string, string>(); return { get: async (k: string) => m.get(k), set: async (k: string, v: string) => { m.set(k, v); } }; };
const P = (id: string, name: string, at: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#ccc', createdAt: at, updatedAt: at, ...more });
const G = (id: string, pids: string[], at: string) => ({ id, status: 'finished', seats: pids.map((playerId, seat) => ({ playerId, seat })), rules: { key: 'x', name: 'X' }, createdAt: at, updatedAt: at }) as unknown as Game;

describe('Kontosicherung', () => {
  it('zwei Geräte, ein Konto: gleicher Stand, doppelte Spieler zusammengeführt', async () => {
    const srv = server();
    const a = new PzDb('bk-a'), b = new PzDb('bk-b');
    // Gerät A: ich, Simon (Konto), Oma (lokal), eine Partie
    await a.players.bulkPut([P('a-ich', 'Jakob', '2026-01-01', { self: true }), P('a-sim', 'Simon', '2026-01-02', { linkedUserId: 'u-sim' }), P('a-oma', 'Oma', '2026-01-03')]);
    await a.games.put(G('g1', ['a-ich', 'a-sim', 'a-oma'], '2026-02-01'));
    await a.entries.put({ id: 'e1', gameId: 'g1', playerId: 'a-oma', values: {}, createdAt: '2026-02-01', updatedAt: '2026-02-01' } as never);
    // Gerät B: später eingerichtet, eigenes Ich, Simon und Oma noch einmal
    await b.players.bulkPut([P('b-ich', 'Jakob', '2026-05-01', { self: true }), P('b-sim', 'Simon', '2026-05-02', { linkedUserId: 'u-sim' }), P('b-oma', 'oma', '2026-05-03')]);
    await b.games.put(G('g2', ['b-ich', 'b-oma'], '2026-06-01'));
    const ma = mem(), mb = mem();
    await syncBackup(srv.client, a, 'u-me', ma);
    expect(await syncBackup(srv.client, b, 'u-me', mb)).toBe(true);
    await syncBackup(srv.client, a, 'u-me', ma);
    for (const db of [a, b]) {
      const live = (await db.players.toArray()).filter(p => !p.deletedAt).map(p => p.id).sort();
      expect(live).toEqual(['a-ich', 'a-oma', 'a-sim']);
      expect((await db.games.get('g2'))!.seats.map(s => s.playerId)).toEqual(['a-ich', 'a-oma']);
      // Platz auf dem Server bleibt derselbe
      expect((await db.games.get('g2'))!.seatIds).toEqual({ 'a-ich': seatIdOf('g2', 'b-ich'), 'a-oma': seatIdOf('g2', 'b-oma') });
      expect((await db.games.get('g1'))!.seats.length).toBe(3);
      expect((await db.players.get('b-ich'))!.mergedIntoId).toBe('a-ich');
    }
    // Zusammengeführt bleibt zusammengeführt: kein weiterer Umbau
    expect(await mergeDuplicates(a)).toBe(0);
    // Ein drittes, leeres Gerät bekommt alles, auch die Partie von B schon umgeschrieben
    const c = new PzDb('bk-c');
    await syncBackup(srv.client, c, 'u-me', mem());
    expect((await c.games.get('g2'))!.seats.map(s => s.playerId)).toEqual(['a-ich', 'a-oma']);
    expect((await c.players.toArray()).filter(p => !p.deletedAt)).toHaveLength(3);
  });

  it('neuerer Stand gewinnt, Eben-Geholtes geht nicht zurück', async () => {
    const srv = server();
    const a = new PzDb('bk-d'), b = new PzDb('bk-e'), ma = mem(), mb = mem();
    await a.players.put(P('p1', 'Lena', '2026-01-01'));
    await syncBackup(srv.client, a, 'u-x', ma);
    await syncBackup(srv.client, b, 'u-x', mb);
    const stamp = srv.rows.get('u-x:players:p1')!.updated_at;
    await syncBackup(srv.client, b, 'u-x', mb);
    expect(srv.rows.get('u-x:players:p1')!.updated_at).toBe(stamp);
    await b.players.put(P('p1', 'Lena M', '2026-01-01', { updatedAt: '2026-03-01' }));
    await a.players.put(P('p1', 'Lena A', '2026-01-01', { updatedAt: '2026-02-01' }));
    await syncBackup(srv.client, b, 'u-x', mb);
    await syncBackup(srv.client, a, 'u-x', ma);
    expect((await a.players.get('p1'))!.name).toBe('Lena M');
    // Anderes Konto sieht nichts davon
    const other = new PzDb('bk-f');
    await syncBackup(srv.client, other, 'u-y', mem());
    expect(await other.players.count()).toBe(0);
  });

  it('mit meinem Konto verknüpfter Spieler ist „ich“', async () => {
    const db = new PzDb('bk-g');
    await db.players.bulkPut([P('alt', 'Jakob S', '2026-01-01', { linkedUserId: 'u-me' }), P('neu', 'Jakob', '2026-02-01', { self: true })]);
    await mergeDuplicates(db, '2026-03-01', 'u-me');
    const live = (await db.players.toArray()).filter(p => !p.deletedAt);
    expect(live.map(p => [p.id, p.self])).toEqual([['alt', true]]);
  });

  it('Stand und Größe', () => {
    expect(stampOf({ updatedAt: '2026-01-01', lastUsedAt: '2026-04-01' })).toBe('2026-04-01');
    const big = { id: 'x', photo: 'p', photoSrc: 'x'.repeat(1_000_000) };
    expect(slim(big)).toEqual({ id: 'x', photo: 'p' });
  });
});

describe('Spieler von Hand zusammenführen', () => {
  it('Partien, Eingaben und Ergebnisse von „Anni“ zählen danach für „Anna“', async () => {
    const db = new PzDb('merge-hand');
    await db.players.bulkPut([P('anna', 'Anna', '2026-01-01'), P('anni', 'Anni', '2026-02-01', { photo: 'x' }), P('ben', 'Ben', '2026-01-02')]);
    await db.games.put(G('g1', ['anni', 'ben'], '2026-03-01'));
    await db.entries.put({ id: 'e1', gameId: 'g1', playerId: 'anni', values: {}, createdAt: '2026-03-01', updatedAt: '2026-03-01' } as never);
    await db.results.put({ id: 'r1', gameId: 'g1', playerId: 'anni', place: 1, total: 10, createdAt: '2026-03-01', updatedAt: '2026-03-01' } as never);
    await createRepo(db).mergePlayers!('anni', 'anna', '2026-04-01');
    expect((await db.players.get('anni'))).toMatchObject({ deletedAt: '2026-04-01', mergedIntoId: 'anna' });
    expect((await db.players.get('anna'))).toMatchObject({ aliases: ['anni'], photo: 'x' });
    expect((await db.games.get('g1'))!.seats.map(x => x.playerId)).toEqual(['anna', 'ben']);
    expect((await db.entries.get('e1'))!.playerId).toBe('anna');
    expect((await db.results.get('r1'))!.playerId).toBe('anna');
  });
});
