import { describe, expect, it } from 'vitest';
import { eventsOf, inEvent, suggestEvent, matchdays, tableMoves, dayStar, bidHits, byGame, filterGames, headToHead, eventIds, seriesGames, duel, performance, seriesTable, seriesPlaces, DEFAULT_POINTS, summary, seriesAwards, seriesAwardTop, seriesRace, gameRecords, gameRecordTop, newRecords, playerTitles, type HistGame } from './stats';

const now = Date.UTC(2026, 10, 12);
const day = 864e5;
const g = (id: string, key: string, daysAgo: number, places: [string, number, number][], occasion: string | null = null, extra?: Record<string, Record<string, number>>): HistGame => ({
  id, key, name: key, finishedAt: new Date(now - daysAgo * day).toISOString(), occasion, eventId: occasion,
  results: places.map(([playerId, place, total]) => ({ playerId, place, total, extra: extra?.[playerId] }))
});
const list: HistGame[] = [
  g('1', 'wizard', 1, [['a', 1, 200], ['b', 2, 150], ['c', 3, 90]], null, { a: { hits: 15, rounds: 20 }, b: { hits: 10, rounds: 20 } }),
  g('2', 'romme', 10, [['b', 1, 30], ['a', 2, 80]], 'Urlaub'),
  g('3', 'romme', 40, [['a', 1, 20], ['b', 1, 20]], 'Urlaub'),
  g('4', 'wizard', 400, [['c', 1, 210], ['a', 2, 100]])
];

describe('Statistik', () => {
  it('filtert nach Spieler, Zeitraum, Anlass und Spiel', () => {
    expect(filterGames(list, 'a', 'all', null, now)).toHaveLength(4);
    expect(filterGames(list, 'a', '30', null, now).map(x => x.id)).toEqual(['1', '2']);
    expect(filterGames(list, 'a', 'year', null, now)).toHaveLength(3);
    expect(filterGames(list, 'a', { event: 'Urlaub' }, null, now)).toHaveLength(2);
    expect(filterGames(list, 'a', 'all', 'wizard', now)).toHaveLength(2);
    expect(filterGames(list, 'c', 'all', 'romme', now)).toHaveLength(0);
  });
  it('zählt Siege mit geteiltem ersten Platz', () => {
    expect(summary(filterGames(list, 'a', 'all', null, now), 'a')).toEqual({ played: 4, wins: 2, losses: 2, rate: 50 });
    expect(summary(filterGames(list, 'b', 'all', null, now), 'b')).toEqual({ played: 3, wins: 2, losses: 1, rate: 67 });
    expect(summary([], 'a').rate).toBe(0);
  });
  it('sortiert Spiele nach Siegquote', () => {
    expect(byGame(list, 'a').map(x => [x.key, x.wins, x.played])).toEqual([['wizard', 1, 2], ['romme', 1, 2]]);
  });
  it('vergleicht zwei und mehr Spieler direkt', () => {
    expect(headToHead(list, ['a', 'b'])).toEqual({ shared: 3, ahead: { a: 2, b: 2 } });
    expect(headToHead(list, ['a', 'b', 'c'])).toEqual({ shared: 1, ahead: { a: 1, b: 0, c: 0 } });
  });
  it('berechnet die Wizard-Trefferquote und Anlässe', () => {
    expect(bidHits(list, 'a')).toEqual({ hits: 15, rounds: 20, rate: 75 });
    expect(eventIds(list)).toEqual(['Urlaub']);
  });
});

describe('Serien', () => {
  // Ann ist immer dabei, Ben fehlt einmal, Cem spielt nur die große Runde mit
  const list = [
    g('1', 'uno', 3, [['a', 1, 10], ['b', 2, 5]]),
    g('2', 'uno', 2, [['b', 1, 10], ['a', 2, 5]]),
    g('3', 'kniffel', 1, [['c', 1, 300], ['a', 2, 250], ['b', 3, 200], ['d', 4, 100]]),
    g('4', 'skyjo', 0, [['a', 1, 10], ['d', 2, 30]])
  ];
  it('vergibt Platzpunkte und zählt Siege', () => {
    const t = seriesTable(list, DEFAULT_POINTS, 'points');
    expect(t[0]).toMatchObject({ playerId: 'a', played: 4, wins: 2, points: 3 + 2 + 2 + 3 });
    expect(t.find(r => r.playerId === 'd')!.points).toBe(0 + 2);
  });
  it('Schnitt gleicht fehlende Abende aus, Quote unterschiedlich große Runden', () => {
    const avg = seriesTable(list, DEFAULT_POINTS, 'avg');
    expect(avg[0]).toMatchObject({ playerId: 'c', avg: 3 });
    const rate = seriesTable(list, DEFAULT_POINTS, 'rate');
    expect(rate[0]).toMatchObject({ playerId: 'c', rate: 100 });
    expect(rate.find(r => r.playerId === 'a')!.rate).toBe(Math.round((1 + 0 + 2 + 1) / (1 + 1 + 3 + 1) * 100));
  });
  it('Mindestzahl Partien: wer darunter liegt, steht ohne Platz am Ende', () => {
    const t = seriesTable(list, DEFAULT_POINTS, 'avg', { minGames: 2 });
    // c hat den besten Schnitt, aber nur eine Partie
    expect(t.map(r => r.playerId).slice(-1)).toEqual(['c']);
    expect(t.find(r => r.playerId === 'c')!.short).toBe(true);
    const pl = seriesPlaces(t, 'avg');
    expect(pl[pl.length - 1]).toBe(0);
    expect(pl[0]).toBe(1);
  });
  it('nur die besten X Partien zählen für Punkte und Schnitt', () => {
    const t = seriesTable(list, DEFAULT_POINTS, 'points', { bestOf: 2 });
    // a: 3, 2, 2, 3 → beste zwei 3 + 3
    expect(t.find(r => r.playerId === 'a')).toMatchObject({ points: 6, avg: 3, played: 4 });
  });
  it('nimmt eigene Platzpunkte und teilt Plätze bei Gleichstand', () => {
    const t = seriesTable(list, [5, 3, 1, 0], 'points');
    expect(t.find(r => r.playerId === 'b')!.points).toBe(3 + 5 + 1);
    const rows = seriesTable([g('x', 'uno', 0, [['a', 1, 1], ['b', 1, 1]])], DEFAULT_POINTS);
    expect(seriesPlaces(rows, 'points')).toEqual([1, 1]);
  });
  it('fasst die Spiele einer Serie zusammen', () => {
    expect(seriesGames(list)[0]).toMatchObject({ key: 'uno', played: 2, top: 1 });
    expect(seriesGames(list)[0].leaders.sort()).toEqual(['a', 'b']);
  });
});

describe('Direktvergleich', () => {
  it('zählt Siege und wer besser platziert war, und rechnet Punkte nur bei gleichem Spiel', () => {
    const l = [
      g('1', 'kniffel', 2, [['a', 1, 250], ['b', 2, 200], ['c', 3, 100]]),
      g('2', 'kniffel', 1, [['b', 1, 300], ['a', 2, 220]]),
      g('3', 'kniffel', 0, [['a', 1, 280], ['c', 2, 90]])
    ];
    l[0].results[0].extra = { kniffel: 1, bonus: 1 }; l[0].results[1].extra = { kniffel: 0, bonus: 0 };
    const d = duel(l, 'a', 'b');
    expect(d.shared).toBe(2);
    expect([d.a.wins, d.b.wins, d.a.ahead, d.b.ahead]).toEqual([1, 1, 1, 1]);
    expect([d.a.avgPts, d.b.best]).toEqual([235, 300]);
    expect(d.extras.find(x => x.label === 'Kniffel gewürfelt')).toMatchObject({ a: 1, b: 0 });
    const mixed = duel([...l, g('4', 'uno', 0, [['a', 1, 1], ['b', 2, 2]])], 'a', 'b');
    expect(mixed.a.avgPts).toBeNull();
    expect(mixed.perGame.map(x => [x.key, x.a, x.b])).toEqual([['kniffel', 1, 1], ['uno', 1, 0]]);
  });
});

describe('Leistung', () => {
  it('bewertet jeden Platz am Durchschnitt, nicht nur Siege', () => {
    const l = [
      g('1', 'uno', 1, [['a', 1, 10], ['b', 2, 5], ['c', 3, 4], ['d', 4, 3]]),
      g('2', 'uno', 0, [['b', 1, 10], ['a', 2, 5], ['c', 3, 4], ['d', 4, 3]])
    ];
    // a: 3 + 2 geschlagen, erwartet 1,5 + 1,5
    expect(performance(l, 'a')).toMatchObject({ played: 2, beaten: 5, expected: 3, score: 1.67 });
    expect(performance(l, 'c').score).toBe(Math.round(2 / 3 * 100) / 100);
    expect(performance(l, 'd').score).toBe(0);
  });
  it('Zweiter von vier liegt über dem Schnitt, Sieg zu zweit zählt weniger als zu sechst', () => {
    expect(performance([g('1', 'uno', 0, [['a', 1, 1], ['b', 2, 1], ['c', 3, 1], ['d', 4, 1]])], 'b').score).toBe(1.33);
    const two = g('2', 'uno', 0, [['a', 1, 1], ['x', 2, 1]]);
    const six = g('6', 'uno', 0, [['a', 6, 1], ['b', 1, 1], ['c', 2, 1], ['d', 3, 1], ['e', 4, 1], ['f', 5, 1]]);
    expect(performance([two, six], 'a').score).toBe(Math.round(1 / 3 * 100) / 100);
  });
  it('wertet Gleichstand halb', () => {
    expect(performance([g('1', 'uno', 0, [['a', 1, 1], ['b', 1, 1]])], 'a')).toMatchObject({ beaten: 0.5, expected: 0.5, score: 1 });
  });
  it('ist Standard in der Serientabelle', () => {
    const l = [g('1', 'uno', 1, [['a', 1, 10], ['b', 2, 5], ['c', 3, 4], ['d', 4, 3]]), g('2', 'uno', 0, [['b', 1, 1], ['a', 2, 1]])];
    expect(seriesTable(l, DEFAULT_POINTS)[0]).toMatchObject({ playerId: 'a', perf: Math.round(3 / 2 * 100) / 100 });
  });
});

describe('Auszeichnungen einer Serie', () => {
  const g = (id: string, key: string, at: string, places: [string, number][]) => ({ id, key, name: key, finishedAt: at, results: places.map(([playerId, place]) => ({ playerId, place, total: 0 })) });
  it('meiste Siege, Serie in Folge, Allrounder und Pechvogel', () => {
    const list = [
      g('1', 'uno', '2026-11-01T20:00', [['a', 1], ['b', 2], ['c', 3]]),
      g('2', 'kniffel', '2026-11-01T21:00', [['a', 1], ['b', 3], ['c', 2]]),
      g('3', 'uno', '2026-11-01T22:00', [['b', 1], ['a', 2], ['c', 3]])
    ];
    expect(seriesAwards(list)).toEqual([
      { key: 'siege', label: 'Meiste Siege', n: 2, unit: '', who: ['a'] },
      { key: 'serie', label: 'Siege in Folge', n: 2, unit: '', who: ['a'] },
      { key: 'allround', label: 'Allrounder', n: 2, unit: 'von 2 Spielen', who: ['a'] },
      { key: 'pech', label: 'Pechvogel', n: 0, unit: 'Siege in 3 Partien', who: ['c'] }
    ]);
  });
  it('Pechvogel: wenigste Siege, bei Gleichstand meiste Partien, nur ab der Mindestzahl', () => {
    const list = [
      g('1', 'uno', '2026-11-01T20:00', [['a', 1], ['b', 2], ['c', 3], ['d', 4]]),
      g('2', 'uno', '2026-11-01T21:00', [['a', 1], ['b', 2], ['c', 3]]),
      g('3', 'uno', '2026-11-01T22:00', [['c', 1], ['b', 2]]),
      g('4', 'uno', '2026-11-01T23:00', [['a', 1], ['b', 2], ['d', 3]])
    ];
    // b und d ohne Sieg, b hat mehr Partien
    expect(seriesAwards(list).find(x => x.key === 'pech')).toMatchObject({ n: 0, unit: 'Siege in 4 Partien', who: ['b'] });
    // ab 5 Partien zählt niemand: keine Auszeichnung
    expect(seriesAwards(list, 5).find(x => x.key === 'pech')).toBeUndefined();
  });
  it('ohne Partien keine Auszeichnungen', () => { expect(seriesAwards([])).toEqual([]); });
  it('Rangliste je Auszeichnung', () => {
    const list = [
      g('1', 'uno', '2026-11-01T20:00', [['a', 1], ['b', 2], ['c', 3], ['d', 4]]),
      g('2', 'uno', '2026-11-01T21:00', [['a', 1], ['b', 2], ['c', 3]]),
      g('3', 'kniffel', '2026-11-01T22:00', [['c', 1], ['b', 2]]),
      g('4', 'uno', '2026-11-01T23:00', [['a', 1], ['b', 2], ['d', 3]])
    ];
    const t = seriesAwardTop(list);
    expect(t.siege?.map(r => [r.who, r.n])).toEqual([['a', 3], ['c', 1]]);
    expect(t.serie?.map(r => r.who)).toEqual(['a', 'c']);
    expect(t.pech?.map(r => [r.who, r.n])).toEqual([['b', 0], ['d', 0], ['c', 1], ['a', 3]]);
    expect(seriesAwardTop(list, 0, 1).siege).toHaveLength(1);
  });
  it('Siege in Folge reißen ab, wenn jemand aussetzt', () => {
    const list = [
      g('1', 'uno', '2026-11-01T20:00', [['a', 1], ['b', 2]]),
      g('2', 'uno', '2026-11-01T21:00', [['b', 1], ['c', 2]]),
      g('3', 'uno', '2026-11-01T22:00', [['a', 1], ['b', 2]])
    ];
    expect(seriesAwards(list).find(x => x.key === 'serie')).toBeUndefined();
  });
});

describe('Punkteverlauf einer Serie', () => {
  const g = (id: string, at: string, places: [string, number][]) => ({ id, key: 'uno', name: 'Uno', finishedAt: at, results: places.map(([playerId, place]) => ({ playerId, place, total: 0 })) });
  it('summiert Platzpunkte zeitlich, wer fehlt, bleibt stehen', () => {
    const r = seriesRace([g('2', '2026-01-02', [['a', 2], ['c', 1]]), g('1', '2026-01-01', [['a', 1], ['b', 2]])], DEFAULT_POINTS)!;
    expect(r.a).toEqual([0, 3, 5]);
    expect(r.b).toEqual([0, 2, 2]);
    expect(r.c).toEqual([0, 0, 3]);
  });
  it('erst ab zwei Partien', () => expect(seriesRace([g('1', '2026-01-01', [['a', 1]])], DEFAULT_POINTS)).toBeNull());
  it('Leistung erst ab der ersten eigenen Partie', () => {
    const r = seriesRace([g('1', '2026-01-01', [['a', 1], ['b', 2]]), g('2', '2026-01-02', [['a', 2], ['c', 1]])], DEFAULT_POINTS, 'perf')!;
    expect(r.a).toHaveLength(2); expect(r.c[0]).toBeNaN(); expect(Number.isFinite(r.c[1])).toBe(true);
  });
  it('mit mehreren Partien erst ab der zweiten', () => {
    const r = seriesRace([g('1', '2026-01-01', [['a', 1], ['b', 2]]), g('2', '2026-01-02', [['a', 2], ['b', 1]])], DEFAULT_POINTS, 'perf')!;
    expect(r.a[0]).toBeNaN(); expect(Number.isFinite(r.a[1])).toBe(true);
  });
});

describe('Passende Serie', () => {
  it('schlägt die laufende Serie mit den meisten bekannten Mitspielern vor, sonst die zuletzt genutzte', () => {
    const g = (id: string, ev: string, at: string, ps: string[]) => ({ id, key: 'uno', name: 'Uno', finishedAt: at, eventId: ev, results: ps.map((playerId, i) => ({ playerId, place: i + 1, total: 0 })) });
    const list = [g('1', 'liga', '2026-11-01T20:00', ['a', 'b', 'c']), g('2', 'urlaub', '2026-11-10T20:00', ['d', 'e'])];
    const active = [{ id: 'liga', createdAt: '2026-10-01' }, { id: 'urlaub', createdAt: '2026-11-09' }];
    expect(suggestEvent(active, list, ['a', 'b'])).toBe('liga');
    expect(suggestEvent(active, list, ['d', 'x'])).toBe('urlaub');
    expect(suggestEvent(active, list, ['x', 'y'])).toBe('urlaub');   // niemand bekannt: zuletzt genutzt
    expect(suggestEvent([], list, ['a'])).toBeNull();
  });
});

describe('Liga in Serien', () => {
  const g = (id: string, at: string, places: [string, number][]) => ({ id, key: 'uno', name: 'Uno', finishedAt: at, results: places.map(([playerId, place]) => ({ playerId, place, total: 0 })) });
  const list = [
    g('1', '2026-11-01T19:00:00', [['a', 1], ['b', 2], ['c', 3]]),
    g('2', '2026-11-01T21:00:00', [['a', 1], ['c', 2], ['b', 3]]),
    g('3', '2026-11-08T20:00:00', [['c', 1], ['b', 2], ['a', 3]]),
    g('4', '2026-11-08T22:00:00', [['c', 1], ['b', 2], ['d', 3]])
  ];
  it('Spieltage je Kalendertag, Bewegung seit dem letzten Spieltag, Spieler des Spieltags', () => {
    expect(matchdays(list).map(d => [d.day, d.games.length])).toEqual([['2026-11-01', 2], ['2026-11-08', 2]]);
    // Punkte 3, 2, 1: vorher a 6, c 3, b 3; jetzt c 9, a 7, b 7, d 1
    const m = tableMoves(list, [3, 2, 1], 'points');
    expect(m.c).toBe(1); expect(m.a).toBe(-1); expect(m.d).toBe('neu');
    expect(dayStar(list, [3, 2, 1])).toMatchObject({ playerId: 'c', points: 6, wins: 2, index: 2 });
    expect(tableMoves(list.slice(0, 2), [3, 2, 1], 'points')).toEqual({});
  });
  it('Spieltage mit Schnitten: abgeschlossen von Hand, danach ein offener Spieltag', () => {
    // Spieltag 1 endet nach der dritten Partie (über zwei Kalendertage), die vierte gehört zum offenen Spieltag
    const cuts = ['2026-11-08T20:00:00'];
    const d = matchdays(list, cuts);
    expect(d.map(x => [x.games.length, !!x.open])).toEqual([[3, false], [1, true]]);
    expect(matchdays(list, [])).toMatchObject([{ open: true }]);
    // Spieler des Spieltags nur vom abgeschlossenen Spieltag: a 7, c 6, b 5 → a
    expect(dayStar(list, [3, 2, 1], cuts)).toMatchObject({ playerId: 'a', index: 1 });
    expect(dayStar(list, [3, 2, 1], [])).toBeNull();
    expect(tableMoves(list, [3, 2, 1], 'points', cuts).d).toBe('neu');
  });
});

describe('Rommé-Rekorde', () => {
  const g = (id: string, at: string, rn: number, places: [string, number, number, number][]) => ({ id, key: 'romme', name: 'Rommé', finishedAt: at,
    results: places.map(([playerId, place, total, wins]) => ({ playerId, place, total, extra: { rn, wins } })) });
  it('niedrigster Schnitt und höchste Siegquote erst ab 7 Runden; Vorsprung und längste Partie bleiben', () => {
    const list = [
      g('1', '2026-11-01T20:00', 5, [['a', 1, 10, 4], ['b', 2, 90, 1]]),    // zu kurz für Schnitt und Quote
      g('2', '2026-11-02T20:00', 8, [['b', 1, 60, 4], ['a', 2, 120, 2]]),
      g('3', '2026-11-03T20:00', 10, [['a', 1, 70, 5], ['b', 2, 95, 3]])
    ];
    expect(gameRecords(list, { win: 'low', points: true, zeroWins: true })).toEqual([
      { key: 'avg', label: 'Niedrigster Schnitt', n: 7, unit: 'je Runde', who: ['a'], gameId: '3' },
      { key: 'margin', label: 'Größter Vorsprung', n: 80, unit: 'Punkte', who: ['a'], gameId: '1' },
      { key: 'long', label: 'Längste Partie', n: 10, unit: 'Runden', who: ['a'], gameId: '3' },
      { key: 'rate', label: 'Höchste Siegquote', n: 50, unit: '%', who: ['b'], gameId: '2' }
    ]);
  });
});

describe('Rekorde und Titel', () => {
  const g = (id: string, at: string, rn: number, places: [string, number, number][]) => ({ id, key: 'kniffel', name: 'Kniffel', finishedAt: at,
    results: places.map(([playerId, place, total]) => ({ playerId, place, total, extra: { rn } })) });
  const list = [
    g('1', '2026-11-01T20:00', 13, [['a', 1, 250], ['b', 2, 200]]),
    g('2', '2026-11-02T20:00', 15, [['b', 1, 310], ['a', 2, 180]]),
    g('3', '2026-11-03T20:00', 13, [['a', 1, 260], ['b', 2, 250]])
  ];
  it('höchste Punktzahl, größter Vorsprung, längste Partie', () => {
    expect(gameRecords(list, { win: 'high', points: true })).toEqual([
      { key: 'best', label: 'Höchste Punktzahl', n: 310, unit: '', who: ['b'], gameId: '2' },
      { key: 'margin', label: 'Größter Vorsprung', n: 130, unit: 'Punkte', who: ['b'], gameId: '2' },
      { key: 'long', label: 'Längste Partie', n: 15, unit: 'Runden', who: ['b'], gameId: '2' }
    ]);
  });
  it('Rangliste je Rekord: bester zuerst, bei Gleichstand die ältere Partie', () => {
    const t = gameRecordTop(list, { win: 'high', points: true });
    expect(t.best?.map(e => [e.n, e.gameId])).toEqual([[310, '2'], [260, '3'], [250, '1']]);
    expect(t.long?.map(e => [e.n, e.gameId])).toEqual([[15, '2'], [13, '1'], [13, '3']]);
    expect(t.margin?.[2]).toMatchObject({ n: 10, who: ['a'], gameId: '3', at: '2026-11-03T20:00' });
  });
  it('feste Rundenzahl (Wizard): keine längste Partie', () => {
    expect(gameRecords(list, { win: 'high', points: true, fixedRounds: true }).map(r => r.key)).toEqual(['best', 'margin']);
  });
  it('neuer Rekord nur, wenn er die alten schlägt', () => {
    const cur = g('4', '2026-11-04T20:00', 13, [['a', 1, 320], ['b', 2, 300]]);
    expect(newRecords(list, cur, { win: 'high', points: true }).map(r => r.key)).toEqual(['best']);
    expect(newRecords([], cur, { win: 'high', points: true })).toEqual([]);
  });
  it('Titel: keine Titel nur für viele Siege', () => {
    expect(playerTitles(list, 'a', { kniffel: 'Kniffel' }).some(t => /Siege/.test(t.reason))).toBe(false);
  });

});

describe('Hauptrivale', () => {
  it('zieht ein ausgeglichenes Duell einem einseitigen mit gleich vielen Partien vor', async () => {
    const { mainRival } = await import('./rivals');
    const games: HistGame[] = [];
    for (let i = 0; i < 6; i++) games.push(g('b' + i, 'uno', i, [['a', i % 2 ? 1 : 2, 0], ['b', i % 2 ? 2 : 1, 0]]));
    for (let i = 0; i < 7; i++) games.push(g('c' + i, 'uno', i, [['a', 1, 0], ['c', 2, 0]]));
    expect(mainRival(games, 'a')?.b).toBe('b');
    expect(mainRival(games.slice(0, 2), 'a')).toBeNull();
  });
});

describe('Partie in mehreren Serien', () => {
  it('gehört zur Hauptserie und zu den weiteren', () => {
    const h = { eventId: 'A', alsoIn: ['B'] };
    expect(inEvent(h, 'A')).toBe(true); expect(inEvent(h, 'B')).toBe(true); expect(inEvent(h, 'C')).toBe(false);
    expect(eventsOf(h)).toEqual(['A', 'B']);
    expect(eventsOf({ eventId: null })).toEqual([]);
  });
});

describe('Wizard-Rekord', () => {
  it('beste Trefferquote der Ansagen in einer Partie', () => {
    const w = (id: string, at: string, rs: [string, number, number, number][]) => ({ id, key: 'wizard', name: 'Wizard', finishedAt: at,
      results: rs.map(([playerId, place, total, hits]) => ({ playerId, place, total, extra: { rn: 10, rounds: 10, hits } })) });
    const list = [w('1', '2026-11-01T20:00', [['a', 1, 200, 7], ['b', 2, 150, 5]]), w('2', '2026-11-02T20:00', [['b', 1, 260, 9], ['a', 2, 100, 4]])];
    expect(gameRecords(list, { win: 'high', points: true, fixedRounds: true }).find(r => r.key === 'bidRate')).toMatchObject({ n: 90, unit: '%', who: ['b'], gameId: '2' });
  });
});
