import { describe, expect, it } from 'vitest';
import { createStore, withKept, type Prefs } from './store';
import type { Repo } from './db';
import type { Clock } from './lib/id';
import type { GameEvent, Template } from './model/types';
import type { HistGame } from './game/stats';
import { toUuid } from './sync/map';
import { TPL } from './test/fixtures';

/** Serien mit mehreren Konten (docs/ARCHITEKTUR.md, „Serien“): Löschen, aus der Serie nehmen, Wahl der Leitung */
function testClock(): Clock {
  let n = 0; let t = Date.UTC(2026, 0, 1);
  return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() };
}
const prefs = (): Prefs => { let last: string[] = []; return { getLast: () => last, setLast: ids => { last = ids; } }; };
const T0 = '2026-01-01T00:00:00.000Z';
const game = (id: string, winner: 'a' | 'b', extra: Partial<HistGame> = {}): HistGame => ({
  id, key: 'free', name: 'Frei', finishedAt: '2026-01-0' + id.slice(-1) + 'T20:00:00.000Z', eventId: 'ev', matchId: 'f1',
  results: [{ playerId: winner, total: 10, place: 1 }, { playerId: winner === 'a' ? 'b' : 'a', total: 5, place: 2 }], ...extra
});

async function setup(history: HistGame[], kept: HistGame[] = [], rules: Template[] = []) {
  const ev: GameEvent = { id: 'ev', name: 'Liga', createdAt: T0, updatedAt: T0, league: { players: ['a', 'b'], schedule: [{ id: 'f1', a: 'a', b: 'b', day: 1 }] } } as GameEvent;
  const saved: { events: GameEvent[]; gameEvent: [string, string | null][]; deleted: [string, boolean][]; left: [string, string | null][]; templates: Template[] } =
    { events: [], gameEvent: [], deleted: [], left: [], templates: [] };
  let hist = history, trash = kept;
  const repo: Repo = {
    saveResults: async () => undefined,
    loadHistory: async (deleted?: boolean) => (deleted ? trash : hist),
    exportAll: async () => ({ app: 'punktezettel', version: 1, exportedAt: '', tables: {} }), importAll: async () => 0,
    loadEvents: async () => [ev], loadDeletedTemplateKeys: async () => [],
    saveEvent: async e => { saved.events.push(e); },
    setGameEvent: async (id, e) => { saved.gameEvent.push([id, e]); },
    deleteGame: async (id, _at, keep) => {
      saved.deleted.push([id, !!keep]);
      const h = hist.find(x => x.id === id); hist = hist.filter(x => x.id !== id);
      if (h && keep) trash = [...trash, { ...h, kept: true }];
    },
    setLeftFrom: async (id, sid) => { saved.left.push([id, sid]); },
    gameRules: async () => rules,
    loadTemplates: async () => [], saveTemplate: async t => { saved.templates.push(t); },
    loadPlayers: async () => [
      { id: 'a', name: 'Anna', color: '#ef7a5c', createdAt: T0, updatedAt: T0 },
      { id: 'b', name: 'Ben', color: '#3fb39b', createdAt: T0, updatedAt: T0 }
    ],
    savePlayer: async () => undefined, loadDeletedPlayers: async () => [],
    loadRunningGame: async () => null, loadRunningGames: async () => [], saveGame: async () => undefined
  };
  const st = createStore(repo, testClock(), prefs());
  await st.actions.init();
  return { st, a: st.actions, saved };
}
const tick = () => new Promise(r => setTimeout(r, 0));

describe('Serie mit mehreren Konten', () => {
  it('zweite Partie für ein Duell wartet auf die Wahl der Leitung', async () => {
    const { st, a } = await setup([game('g1', 'a'), game('g2', 'b')]);
    a.leagueRecord('ev', 'f1', st.get().history.find(h => h.id === 'g1')!);
    a.leagueRecord('ev', 'f1', st.get().history.find(h => h.id === 'g2')!);
    const f = () => st.get().events[0].league!.schedule![0];
    expect(f()).toMatchObject({ result: 'a', games: ['g1'], alt: ['g2'] });
    a.leaguePick('ev', 'f1', 'g2');
    expect(f()).toMatchObject({ result: 'b', games: ['g2'], alt: [] });
  });

  it('lokal löschen und in der Serie lassen: das Ergebnis bleibt, die Partie zählt in der Serie weiter', async () => {
    const { st, a, saved } = await setup([game('g1', 'a')]);
    a.leagueRecord('ev', 'f1', st.get().history[0]);
    a.deleteHistoryGame('g1', true);
    await tick(); await tick();
    expect(saved.deleted).toEqual([['g1', true]]);
    expect(st.get().history).toHaveLength(0);
    expect(st.get().events[0].league!.schedule![0].result).toBe('a');
    expect(withKept(st.get()).map(h => h.id)).toEqual(['g1']);
  });

  it('als Leitung aus der Serie nehmen: Vermerk in der Serie, Duell wieder offen', async () => {
    const { st, a, saved } = await setup([game('g1', 'a')]);
    a.leagueRecord('ev', 'f1', st.get().history[0]);
    await a.removeFromSeries('g1', 'ev', 'lead');
    const ev = st.get().events[0];
    expect(ev.removed).toEqual([toUuid('g1')]);
    expect(ev.league!.schedule![0].result).toBeNull();
    expect(st.get().history[0].eventId).toBeNull();
    expect(saved.gameEvent).toContainEqual(['g1', null]);
    expect(saved.left).toEqual([]);
  });

  it('wer eingetragen hat, nimmt die Partie mit Vermerk an der Partie heraus', async () => {
    const { st, a, saved } = await setup([game('g1', 'a')]);
    await a.removeFromSeries('g1', 'ev', 'scorer');
    expect(saved.left).toEqual([['g1', toUuid('ev')]]);
    expect(st.get().events[0].removed ?? []).toEqual([]);
  });

  it('Serie der Leitung kommt mit Vermerk an: die Partie verlässt die Serie auch hier, auch eine behaltene', async () => {
    const { st, a } = await setup([game('g1', 'a')], [game('g2', 'b', { kept: true })]);
    await tick(); await tick();
    expect(st.get().kept.map(h => h.id)).toEqual(['g2']);
    const ev = st.get().events[0];
    a.applySharedEvent({ ...ev, removed: [toUuid('g1'), toUuid('g2')], updatedAt: '2026-02-01T00:00:00.000Z' }, []);
    await tick();
    expect(st.get().history[0].eventId).toBeNull();
    expect(withKept(st.get()).filter(h => h.eventId === 'ev')).toHaveLength(0);
  });

  it('eigene Spiele anderer kommen zu den eigenen Spielen, Einmal-Partien und feste Spiele nicht', async () => {
    const own = { ...TPL.free, key: 'tpl-lena', name: 'Lenas Spiel', custom: true };
    const once = { ...TPL.free, key: 'tpl-once', name: 'Einmal', custom: true, saved: false };
    const { st, a, saved } = await setup([], [], [own, once, { ...TPL.free, custom: false }]);
    expect(await a.adoptTemplates('u-ich')).toBe(1);
    expect(saved.templates.map(t => t.key)).toEqual(['tpl-lena']);
    expect(st.get().templates.some(t => t.key === 'tpl-lena')).toBe(true);
    expect(await a.adoptTemplates('u-ich')).toBe(0);
  });
});
