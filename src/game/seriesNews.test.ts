import { describe, expect, it } from 'vitest';
import { seriesNews } from './seriesNews';
import { DEFAULT_POINTS, type HistGame } from './stats';

let n = 0;
const g = (day: number, order: string[]): HistGame => ({ id: 's' + n++, key: 'romme', name: 'Rommé', finishedAt: new Date(2026, 10, day, 20, n % 60).toISOString(), results: order.map((p, i) => ({ playerId: p, total: 0, place: i + 1 })) });
const o = { pts: DEFAULT_POINTS, sort: 'points' as const };
const kinds = (prev: HistGame[], fresh: HistGame[], ended = false) => seriesNews(prev, fresh, { ...o, ended }).map(x => x.kind);

describe('Nachrichten aus der Serientabelle', () => {
  it('Auftakt und Wechsel an der Spitze', () => {
    expect(kinds([], [g(1, ['a', 'b', 'c'])])).toContain('kickoff');
    const prev = [g(1, ['a', 'b', 'c']), g(1, ['a', 'c', 'b'])];
    const news = seriesNews(prev, [g(2, ['b', 'c', 'a']), g(2, ['b', 'a', 'c']), g(2, ['b', 'c', 'a'])], o);
    expect(news[0]).toMatchObject({ kind: 'takeover', who: 'b', other: 'a' });
  });
  it('Seriensieg am Ende', () => {
    const prev = [g(1, ['a', 'b', 'c']), g(1, ['a', 'c', 'b'])];
    expect(seriesNews(prev, [g(2, ['a', 'b', 'c'])], { ...o, ended: true })[0]).toMatchObject({ kind: 'champion', who: 'a', n: 3 });
  });
  it('Kletterer über zwei Plätze', () => {
    const prev = [g(1, ['a', 'b', 'c', 'd']), g(1, ['a', 'b', 'c', 'd'])];
    const up = seriesNews(prev, [g(2, ['a', 'd', 'c', 'b']), g(2, ['a', 'd', 'b', 'c']), g(2, ['a', 'd', 'c', 'b'])], o).find(x => x.kind === 'climb');
    expect(up).toMatchObject({ who: 'd', n: 2, m: 2 });
  });
  it('Stammplatz, ohne Sieg, erster Sieg', () => {
    const prev = [1, 2, 3, 4].map(d => g(d, ['a', 'b', 'c']));
    const news = seriesNews(prev, [g(5, ['a', 'b', 'c'])], o);
    expect(news.find(x => x.kind === 'samePlace')).toMatchObject({ who: 'b', n: 5, m: 2 });
    expect(news.find(x => x.kind === 'winless' && x.who === 'c')).toMatchObject({ n: 5 });
    expect(seriesNews(prev, [g(5, ['c', 'a', 'b'])], o).find(x => x.kind === 'firstWin')).toMatchObject({ who: 'c', n: 5 });
  });
  it('Spitze geteilt oder klar vorn', () => {
    expect(kinds([g(1, ['a', 'b']), g(1, ['b', 'a'])], [g(2, ['a', 'b']), g(2, ['b', 'a'])])).toContain('sharedTop');
    const prev = [1, 2, 3, 4, 5].map(d => g(d, ['a', 'b', 'c']));
    expect(kinds(prev, [g(6, ['a', 'c', 'b'])])).toContain('runaway');
  });
});
