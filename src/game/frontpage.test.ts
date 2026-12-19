import { describe, expect, it } from 'vitest';
import { eveningOf, evenings, frontPage, gen, ordWord } from './frontpage';
import { rivalNews, rivalries, rivalry } from './rivals';
import type { HistGame } from './stats';

let n = 0;
/** Partie mit Platzierungen in Reihenfolge der ids (erster gewinnt) */
function g(at: string, order: string[], extra: Partial<HistGame> = {}): HistGame {
  return { id: 'g' + n++, key: 'romme', name: 'Rommé', finishedAt: at, results: order.map((p, i) => ({ playerId: p, total: 0, place: i + 1 })), ...extra };
}
const names = { a: 'Anna', b: 'Ben', c: 'Clara', d: 'Dora' };
const at = (day: number, h: number) => new Date(2026, 10, day, h).toISOString();

describe('Abende', () => {
  it('nach Mitternacht zählt zum Vortag', () => {
    expect(eveningOf(at(14, 23))).toBe('2026-11-14');
    expect(eveningOf(at(15, 2))).toBe('2026-11-14');
    expect(eveningOf(at(15, 9))).toBe('2026-11-15');
    expect(evenings([g(at(15, 1), ['a', 'b']), g(at(14, 20), ['a', 'b']), g(at(16, 20), ['a', 'b'])]).map(e => e.games.length)).toEqual([2, 1]);
  });
  it('Wörter', () => {
    expect(ordWord(4)).toBe('vierten'); expect(ordWord(14)).toBe('14.');
    expect(gen('Ben')).toBe('Bens'); expect(gen('Max')).toBe('Max’');
  });
});

describe('Rivalitäten', () => {
  const list = [g(at(1, 20), ['a', 'b', 'c']), g(at(2, 20), ['b', 'a']), g(at(3, 20), ['b', 'c', 'a']), g(at(4, 20), ['b', 'a']), g(at(5, 20), ['b', 'a'])];
  it('zählt Duelle und Serien', () => {
    const r = rivalry(list, 'a', 'b');
    expect(r).toMatchObject({ shared: 5, winsA: 1, winsB: 4, streak: { who: 'b', n: 4 } });
  });
  it('erst ab fünf gemeinsamen Partien', () => {
    expect(rivalries(list).map(r => [r.a, r.b].sort().join(''))).toEqual(['ab']);
    expect(rivalries(list, 2, 'c')).toHaveLength(2);
  });
  it('Nachrichten: Serie, Revanche, Führung, nur aus Zweier-Partien', () => {
    expect(rivalNews(list.slice(0, 4), list.slice(4))).toEqual([]);
    const duels = [g(at(1, 20), ['a', 'b']), g(at(2, 20), ['b', 'a']), g(at(3, 20), ['b', 'a']), g(at(4, 20), ['b', 'a']), g(at(5, 20), ['b', 'a'])];
    expect(rivalNews(duels.slice(0, 4), duels.slice(4))[0]).toMatchObject({ kind: 'streak', who: 'b', n: 4 });
    expect(rivalNews(duels, [g(at(6, 20), ['c', 'b', 'a'])])).toEqual([]);
    const rev = rivalNews(duels, [g(at(6, 20), ['a', 'b'])])[0];
    expect(rev).toMatchObject({ kind: 'revenge', who: 'a', other: 'b', n: 4 });
    const even = [g(at(1, 20), ['a', 'b']), g(at(2, 20), ['b', 'a']), g(at(3, 20), ['a', 'b']), g(at(4, 20), ['b', 'a'])];
    expect(rivalNews(even, [g(at(5, 20), ['a', 'b'])])[0]).toMatchObject({ kind: 'lead', who: 'a' });
  });
});

describe('Titelseite', () => {
  it('Dauerduell nur aus Zweier-Partien, Sieger und Rote Laterne', () => {
    const hist = [g(at(1, 20), ['b', 'a']), g(at(2, 20), ['b', 'a']), g(at(3, 20), ['b', 'a']), g(at(4, 20), ['b', 'a']), g(at(14, 20), ['b', 'a']), g(at(14, 22), ['c', 'b', 'a'])];
    const fp = frontPage(hist, '2026-11-14', { level: 'frech', names })!;
    expect(fp.number).toBe(5);
    expect(fp.games).toBe(2);
    expect([fp.lead, ...fp.briefs].map(s => s.text)).toContain('Ben schlägt Anna zum fünften Mal in Folge.');
    expect(fp.laterne).toBe('a');
    expect(fp.variant).toBe('zeitung');
    expect(fp.duel?.a).toBe('b');
    expect(fp.summary).toBe('Zwei Partien, ein Sieg für Ben, die Rote Laterne für Anna.');
  });
  it('Gruppenrunden: kein Duell, dafür Abendsiege in Folge und Stammplatz', () => {
    const hist = [1, 2, 3].flatMap(d => [g(at(d, 20), ['a', 'b', 'c', 'd']), g(at(d, 21), ['a', 'b', 'd', 'c'])]);
    const fp = frontPage(hist, '2026-11-03', { level: 'brav', names })!;
    expect(fp.duel).toBeNull();
    const all = [fp.lead, ...fp.briefs];
    expect(all.some(s => /^(streak|revenge|lead|level|milestone|win)$/.test(s.kind))).toBe(false);
    expect(all.map(s => s.kind)).toContain('nightStreak');
    expect(all.map(s => s.text)).toContain('Ben landet zum sechsten Mal in Folge auf Platz zwei.');
  });
  it('alle Partien gewonnen, atzig wird Poster', () => {
    const hist = [g(at(14, 20), ['d', 'a']), g(at(14, 21), ['d', 'b']), g(at(14, 22), ['d', 'a', 'b'])];
    const fp = frontPage(hist, '2026-11-14', { level: 'atzig', names })!;
    expect(fp.lead.kind).toBe('sweep');
    expect(fp.lead.poster).toEqual(['ALLES', 'Dora.']);
    expect(fp.variant).toBe('poster');
  });
  it('Serie mit Spielplan wird Sportseite mit Spieltag und Spitze', () => {
    const ev = { id: 'L', name: 'Hüttenliga', kind: 'serie', league: { players: ['a', 'b'] } };
    const hist = [g(at(1, 20), ['a', 'b'], { eventId: 'L' }), g(at(1, 21), ['a', 'b'], { eventId: 'L' }), g(at(14, 20), ['b', 'a'], { eventId: 'L' }), g(at(14, 21), ['b', 'a'], { eventId: 'L' }), g(at(14, 22), ['b', 'a'], { eventId: 'L' })];
    const fp = frontPage(hist, '2026-11-14', { level: 'brav', names, events: [ev] })!;
    expect(fp.variant).toBe('sport');
    expect(fp.liga).toMatchObject({ name: 'Hüttenliga', matchday: 2 });
    expect(fp.lead.kind).toBe('takeover');
    expect(fp.lead.headline).toBe('Ben übernimmt die *Tabellenspitze*');
    expect(fp.lead.text).toBe('Ben löst Anna an der Spitze ab.');
  });
  it('Spielplan überwiegend von Hand: keine Titelseite', () => {
    const schedule = [{ id: 'f1', a: 'a', b: 'b', day: 1, result: 'a' as const }, { id: 'f2', a: 'c', b: 'd', day: 1, result: 'a' as const }, { id: 'f3', a: 'a', b: 'c', day: 2, result: 'a' as const, games: ['x'] }];
    const ev = { id: 'L', name: 'Handliga', kind: 'serie', league: { players: ['a', 'b', 'c', 'd'], schedule } };
    const hist = [g(at(14, 20), ['a', 'c'], { eventId: 'L' })];
    expect(frontPage(hist, '2026-11-14', { level: 'brav', names, events: [ev] })).toBeNull();
    expect(frontPage(hist, '2026-11-14', { level: 'brav', names, events: [{ ...ev, league: { ...ev.league, schedule: schedule.slice(2) } }] })).not.toBeNull();
  });
  it('Durststrecke beendet', () => {
    const hist = [...Array.from({ length: 6 }, (_, i) => g(at(i + 1, 20), ['a', 'c'])), g(at(14, 20), ['c', 'a'])];
    const fp = frontPage(hist, '2026-11-14', { level: 'brav', names })!;
    expect([fp.lead, ...fp.briefs].some(s => s.kind === 'drought' || s.kind === 'revenge')).toBe(true);
  });
  it('unbekannter Abend', () => { expect(frontPage([], '2026-11-14', { level: 'brav', names })).toBeNull(); });

  /** Partie mit Punkten (erster gewinnt) */
  const pg = (when: string, scores: [string, number][], name = 'Rommé') => ({ ...g(when, scores.map(x => x[0])), name, results: scores.map(([p, t], i) => ({ playerId: p, total: t, place: i + 1 })) });
  it('neue Geschichten ohne Vorgeschichte', () => {
    const kinds = (h: HistGame[], day = '2026-11-14') => { const fp = frontPage(h, day, { level: 'frech', names })!; return [fp.lead, ...fp.briefs].map(s => s.kind); };
    // Premiere und Krimi: erster Abend, eine knappe Partie
    expect(kinds([pg(at(14, 20), [['a', 101], ['b', 100]])])).toContain('close');
    expect(kinds([pg(at(14, 20), [['a', 50], ['b', 10]]), pg(at(14, 21), [['a', 60], ['b', 40]])])).toContain('premiere');
    // Jeder gewinnt einmal
    expect(kinds([g(at(14, 20), ['a', 'b', 'c']), g(at(14, 21), ['b', 'c', 'a']), g(at(14, 22), ['c', 'a', 'b'])])).toContain('everyone');
    // Neu dabei und gewonnen, erster Sieg überhaupt
    const old = [g(at(1, 20), ['a', 'b']), g(at(2, 20), ['a', 'b'])];
    expect(kinds([...old, g(at(14, 20), ['d', 'a', 'b'])])[0]).toBe('debut');
    expect(kinds([...old, g(at(14, 20), ['b', 'a'])])[0]).toBe('firstWin');
    // Lauf: drei Siege hintereinander, aber nicht alle
    expect(kinds([g(at(14, 19), ['b', 'a']), g(at(14, 20), ['a', 'b']), g(at(14, 21), ['a', 'b']), g(at(14, 22), ['a', 'b'])])).toContain('hattrick');
  });
  it('Abende hintereinander: keine gleiche Schlagzeile zweimal in Folge', () => {
    const hist: HistGame[] = [], heads: string[] = [];
    for (let d = 1; d <= 12; d++) {
      hist.push(g(at(d, 20), ['a', 'b', 'c']), g(at(d, 21), ['a', 'c', 'b']));
      heads.push(frontPage(hist, `2026-11-${String(d).padStart(2, '0')}`, { level: 'frech', names })!.lead.headline);
    }
    expect(new Set(heads).size).toBeGreaterThanOrEqual(6);
    heads.slice(1).forEach((h, i) => expect(h).not.toBe(heads[i]));
  });
});

describe('Gemeinsamer Abend auf zwei Geräten', () => {
  it('liest sich gleich, auch mit anderen Spieler-IDs und mehr Abenden davor', () => {
    const night = [g(at(20, 20), ['a', 'b']), g(at(20, 21), ['a', 'b']), g(at(20, 22), ['b', 'a'])];
    // Gerät 2: dieselben Partien, eigene IDs für dieselben Leute, dazu ältere Abende mit anderen Spielern
    const map: Record<string, string> = { a: 'x1', b: 'x2' };
    const other = night.map(h => ({ ...h, results: h.results.map(r => ({ ...r, playerId: map[r.playerId] })) }));
    const older = [g(at(3, 20), ['c', 'd']), g(at(5, 20), ['d', 'c']), g(at(7, 20), ['c', 'd'])];
    for (const level of ['brav', 'frech', 'atzig'] as const) {
      const one = frontPage(night, '2026-11-20', { level, names })!;
      const two = frontPage([...older, ...other], '2026-11-20', { level, names: { ...names, x1: 'Anna', x2: 'Ben' } })!;
      expect(two.caption).toBe(one.caption);
      expect(two.lead.headline).toBe(one.lead.headline);
    }
  });
});

describe('Ruhige Abende: die Spiele erzählen', () => {
  const k = (at0: string, scores: [string, number][]) => ({ id: 'k' + n++, key: 'kniffel', name: 'Kniffel', finishedAt: at0,
    results: [...scores].sort((x, y) => y[1] - x[1]).map(([p, total], i) => ({ playerId: p, total, place: i + 1 })) }) as HistGame;
  const o = { names, level: 'brav' as const };
  it('eine einzige Partie: das Ergebnis ist die Schlagzeile', () => {
    const list = [k(at(19, 20), [['b', 240], ['a', 190]]), k(at(20, 20), [['a', 210], ['b', 190]]), k(at(21, 20), [['b', 230], ['a', 200]])];
    const f = frontPage(list, '2026-11-21', o)!;
    expect(f.lead.kind).toBe('gameResult');
    expect(f.lead.headline).toMatch(/Ben/);
  });
  it('Rekord im Spiel schlägt alles andere', () => {
    const list = [k(at(1, 20), [['a', 210], ['b', 190]]), k(at(2, 20), [['b', 230], ['a', 200]]), k(at(3, 20), [['a', 220], ['b', 180]]),
      k(at(4, 20), [['b', 301], ['a', 150]])];
    expect(frontPage(list, '2026-11-04', o)!.lead).toMatchObject({ kind: 'gameRecord', who: 'b' });
  });
});
