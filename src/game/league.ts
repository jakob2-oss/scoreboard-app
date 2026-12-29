/**
 * Spielplan einer Serie: jeder gegen jeden in festen Duellen (Hinrunde, optional Rückrunde), verteilt auf Spieltage.
 * Sieg 3 Punkte, Unentschieden 1. Paarungen bleiben anpassbar (verlegen, Gegner tauschen, löschen, dazunehmen).
 * Früher eine eigene Art „Liga“; alte Ligen werden beim Laden zur Serie (migrateEvent).
 * Reine Funktionen, keine Oberfläche.
 */

/** Duell im Spielplan: a gegen b an Spieltag day; result fehlt, solange es nicht gespielt ist */
export interface Fixture { id: string; a: string; b: string; day: number; games?: string[]; result?: 'a' | 'b' | 'draw' | null; /** 2: Rückrunde */ leg?: 1 | 2
  /** Weitere Partien für dasselbe Duell (etwa auf zwei Handys eingetragen): die Leitung entscheidet, welche zählt */
  alt?: string[] }
export interface League {
  players: string[];
  /** Spielplan jeder gegen jeden */
  schedule?: Fixture[] | null;
  /** Spielplan mit Rückrunde */
  twice?: boolean;
}

export interface LeagueRow { playerId: string; points: number; played: number; wins: number; draws: number; losses: number }

/** Spielplan jeder gegen jeden (Kreisverfahren): jeder spielt je Spieltag höchstens einmal; bei ungerader Zahl hat einer frei */
export function roundRobin(ids: string[], twice: boolean, uid: () => string): Fixture[] {
  const list: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = list.length, out: Fixture[] = [];
  let ring = list.slice(1);
  for (let d = 0; d < n - 1; d++) {
    const row = [list[0], ...ring];
    for (let i = 0; i < n / 2; i++) {
      const x = row[i], y = row[n - 1 - i];
      if (x && y) out.push(d % 2 && i === 0 ? { id: uid(), a: y, b: x, day: d + 1 } : { id: uid(), a: x, b: y, day: d + 1 });
    }
    ring = [ring[ring.length - 1], ...ring.slice(0, -1)];
  }
  // Rückrunde: dieselben Paarungen mit getauschtem Heimrecht
  return twice ? [...out, ...out.map(f => ({ id: uid(), a: f.b, b: f.a, day: f.day + n - 1, leg: 2 as const }))] : out;
}
/** Spieltage im Spielplan */
export const scheduleDays = (s: Fixture[]) => Math.max(0, ...s.map(f => f.day));
/** Erster Spieltag mit offenem Duell (alle gespielt: der letzte) */
export const currentDay = (s: Fixture[]) => s.filter(f => !f.result).reduce((m, f) => Math.min(m, f.day), Infinity) === Infinity ? scheduleDays(s) : Math.min(...s.filter(f => !f.result).map(f => f.day));
/** Wer an einem Spieltag spielfrei hat */
export const restDay = (l: League, day: number) => l.players.filter(id => !(l.schedule ?? []).some(f => f.day === day && (f.a === id || f.b === id)));

const empty = (playerId: string): LeagueRow => ({ playerId, points: 0, played: 0, wins: 0, draws: 0, losses: 0 });

/** Tabelle des Spielplans: alle Teilnehmer, auch ohne Duell. Punkte, dann Siege, dann Reihenfolge der Anmeldung */
export function leagueTable(l: League): LeagueRow[] {
  const rows = new Map(l.players.map(id => [id, empty(id)]));
  for (const f of l.schedule ?? []) {
    if (!f.result) continue;
    const a = rows.get(f.a), b = rows.get(f.b); if (!a || !b) continue;
    a.played++; b.played++;
    if (f.result === 'draw') { a.draws++; b.draws++; a.points++; b.points++; }
    else { const [w, v] = f.result === 'a' ? [a, b] : [b, a]; w.wins++; w.points += 3; v.losses++; }
  }
  const order = (r: LeagueRow) => l.players.indexOf(r.playerId);
  return [...rows.values()].sort((x, y) => y.points - x.points || y.wins - x.wins || order(x) - order(y));
}
/** Plätze in der Ligatabelle: gleiche Punkte und gleich viele (Tages-)Siege teilen den Platz */
export const leaguePlaces = (rows: LeagueRow[]) => rows.map(r => 1 + rows.filter(o => o.points > r.points || (o.points === r.points && o.wins > r.wins)).length);

/** Bewegung seit dem letzten gespielten Spieltag: positiv = aufgestiegen */
export function leagueMoves(l: League): Record<string, number> {
  const s = l.schedule ?? [], last = Math.max(0, ...s.filter(f => f.result).map(f => f.day)); if (last < 2) return {};
  const before = leagueTable({ ...l, schedule: s.map(f => (f.day >= last ? { ...f, result: null } : f)) });
  const now = leagueTable(l), pb = leaguePlaces(before), pn = leaguePlaces(now), out: Record<string, number> = {};
  now.forEach((r, i) => { out[r.playerId] = pb[before.findIndex(x => x.playerId === r.playerId)] - pn[i]; });
  return out;
}

/** Ergebnis eines Duells aus einer gespielten Partie: Platz 1 gewinnt, beide Platz 1 ist unentschieden */
export function recordFixture(l: League, fixtureId: string, gameId: string, places: { playerId: string; place: number }[]): League {
  if (!l.schedule) return l;
  const f0 = l.schedule.find(f => f.id === fixtureId);
  // Schon vermerkt: nichts zu tun (sonst speicherte und sendete jede Wiederholung die Serie neu)
  if (!f0 || f0.games?.includes(gameId) || f0.alt?.includes(gameId)) return l;
  return { ...l, schedule: l.schedule.map(f => {
    if (f.id !== fixtureId || f.games?.includes(gameId) || f.alt?.includes(gameId)) return f;
    const r = outcome(f, places); if (r === undefined) return f;
    // Schon entschieden (von Hand oder durch eine andere Partie): diese wartet auf die Wahl der Leitung
    if (f.result || f.alt?.length) return { ...f, alt: [...(f.alt ?? []), gameId] };
    return { ...f, games: [...(f.games ?? []), gameId], result: r };
  }) };
}
const outcome = (f: Fixture, places: { playerId: string; place: number }[]): Fixture['result'] | undefined => {
  const pa = places.find(p => p.playerId === f.a)?.place, pb = places.find(p => p.playerId === f.b)?.place;
  if (pa === undefined || pb === undefined) return undefined;
  return pa === pb ? 'draw' : pa < pb ? 'a' : 'b';
};
/** Leitung wählt die Partie, die für das Duell zählt; die übrigen zählen nicht mehr dafür */
export function pickFixtureGame(l: League, fixtureId: string, gameId: string, places: { playerId: string; place: number }[]): League {
  if (!l.schedule) return l;
  return { ...l, schedule: l.schedule.map(f => {
    if (f.id !== fixtureId) return f;
    const r = outcome(f, places); if (r === undefined) return f;
    return { ...f, games: [gameId], result: r, alt: [] };
  }) };
}
/** Ergebnis von Hand eintragen oder (null) zurücknehmen */
export function setFixture(l: League, fixtureId: string, result: Fixture['result']): League {
  if (!l.schedule) return l;
  return { ...l, schedule: l.schedule.map(f => (f.id === fixtureId ? { ...f, result: result ?? null, ...(result ? {} : { games: [], alt: [] }) } : f)) };
}
/** Partie fällt weg (gelöscht oder aus der Serie genommen): ihr Duell ist wieder offen */
export function dropFixtureGame(l: League, gameId: string): League {
  if (!l.schedule?.some(f => f.games?.includes(gameId) || f.alt?.includes(gameId))) return l;
  return { ...l, schedule: l.schedule.map(f => (f.games?.includes(gameId) ? { ...f, result: null, games: [] }
    : f.alt?.includes(gameId) ? { ...f, alt: f.alt.filter(x => x !== gameId) } : f)) };
}
/** Rückrunde an- oder abschalten; abschalten nur, solange in der Rückrunde nichts gespielt ist */
export function setTwice(l: League, twice: boolean, uid: () => string): League {
  if (!l.schedule || !!l.twice === twice) return l;
  const last = scheduleDays(l.schedule);
  if (twice) return { ...l, twice, schedule: [...l.schedule, ...l.schedule.map(f => ({ id: uid(), a: f.b, b: f.a, day: f.day + last, leg: 2 as const }))] };
  const s = legs(l);
  if (s.some(f => f.leg === 2 && f.result)) return l;
  return { ...l, twice, schedule: compact(s.filter(f => f.leg !== 2)) };
}

/** Rückrunde markiert; ältere Spielpläne ohne Markierung: die zweite Hälfte der Spieltage */
function legs(l: League): Fixture[] {
  const s = l.schedule ?? [];
  if (!l.twice || s.some(f => f.leg)) return s;
  const half = scheduleDays(s) / 2;
  return s.map(f => (f.day > half ? { ...f, leg: 2 as const } : f));
}
/** Spieltage ohne Lücken durchnummerieren */
function compact(s: Fixture[]): Fixture[] {
  const days = [...new Set(s.map(f => f.day))].sort((x, y) => x - y);
  return s.map(f => ({ ...f, day: days.indexOf(f.day) + 1 }));
}
/** Wohin sich ein offenes Duell verlegen lässt: jeder Spieltag, der noch nicht fertig gespielt ist, oder ein neuer am Ende */
export function moveTargets(l: League, fixtureId: string): number[] {
  const s = l.schedule ?? [], f = s.find(x => x.id === fixtureId); if (!f || f.result) return [];
  const last = scheduleDays(s), alone = !s.some(x => x.id !== f.id && x.day === f.day);
  const open = [...new Set(s.filter(x => !x.result && x.day !== f.day).map(x => x.day))].sort((x, y) => x - y);
  return alone && f.day === last ? open : [...open, last + 1];
}
/** Offenes Duell auf einen anderen Spieltag verlegen; leere Spieltage fallen weg */
export function moveFixture(l: League, fixtureId: string, day: number): League {
  if (!l.schedule || !moveTargets(l, fixtureId).includes(day)) return l;
  return { ...l, schedule: compact(legs(l).map(f => (f.id === fixtureId ? { ...f, day } : f))) };
}
/** Spielplan durch: alle Duelle haben ein Ergebnis */
export const planDone = (l: League) => !!l.schedule?.length && l.schedule.every(f => f.result);

const same = (f: Fixture, x: string, y: string) => (f.a === x && f.b === y) || (f.a === y && f.b === x);
/**
 * Gegner tauschen: Spieler x (aus dem Duell fixtureId) tauscht mit y aus einem anderen offenen Duell desselben Spieltags.
 * Damit trotzdem jeder einmal gegen jeden spielt, bekommen die späteren offenen Duelle derselben Runde, in denen die neuen
 * Paarungen schon standen, die alten Paarungen.
 */
export function swapFixture(l: League, fixtureId: string, x: string, y: string): League {
  const s = legs(l), f1 = s.find(f => f.id === fixtureId);
  const f2 = f1 && s.find(f => f.id !== f1.id && f.day === f1.day && !f.result && (f.a === y || f.b === y) && f.a !== x && f.b !== x);
  if (!f1 || !f2 || f1.result || ![f1.a, f1.b].includes(x) || [f1.a, f1.b].includes(y)) return l;
  const a = f1.a === x ? f1.b : f1.a, b = f2.a === y ? f2.b : f2.a;
  const sw = (f: Fixture, from: string, to: string): Fixture => ({ ...f, a: f.a === from ? to : f.a, b: f.b === from ? to : f.b });
  const leg = f1.leg ?? 1, other = (f: Fixture) => !f.result && f.day !== f1.day && (f.leg ?? 1) === leg && f.id !== f1.id && f.id !== f2.id;
  // Neu: y gegen a, x gegen b. Wo die noch offen stehen (später oder als Nachholspiel), kommen dort die alten hin: x gegen a, y gegen b
  const find = (p: string, q: string, not?: string) => s.filter(f => other(f) && same(f, p, q) && f.id !== not).sort((u, v) => (u.day > f1.day ? 0 : 1) - (v.day > f1.day ? 0 : 1) || u.day - v.day)[0];
  const g1 = find(y, a), g2 = find(x, b, g1?.id);
  // Nur beide zusammen, sonst hätte einer später ein Duell zu viel; stand eine neue Paarung schon früher, wird sie eben ein Rückspiel
  const both = !!g1 && !!g2;
  const next = s.map(f => f.id === f1.id ? sw(f1, x, y) : f.id === f2.id ? sw(f2, y, x) : both && f.id === g1.id ? sw(f, y, x) : both && f.id === g2.id ? sw(f, x, y) : f);
  return { ...l, schedule: both ? spread(next, f1.day) : next };
}

/**
 * Offene Duelle (außer an Spieltag `keep`) so auf die Spieltage mit offenen Duellen verteilen, dass niemand an einem Tag
 * zweimal spielt. Jedes Duell bleibt möglichst auf seinem Tag; findet sich keine Verteilung, bleibt der Plan, wie er ist.
 */
function spread(s: Fixture[], keep: number): Fixture[] {
  const open = s.filter(f => f.day !== keep && !f.result);
  const days = [...new Set(open.map(f => f.day))].sort((p, q) => p - q);
  const busy = new Map(days.map(d => [d, new Set(s.filter(f => f.day === d && f.result).flatMap(f => [f.a, f.b]))]));
  const clash = (d: number) => { const ids = s.filter(f => f.day === d).flatMap(f => [f.a, f.b]); return new Set(ids).size !== ids.length; };
  if (!days.some(clash)) return s;
  const at: Record<string, number> = {};
  let budget = 50000;
  const opts = (f: Fixture) => [f.day, ...days.filter(k => k !== f.day)].filter(d => !busy.get(d)!.has(f.a) && !busy.get(d)!.has(f.b));
  // Immer das Duell mit den wenigsten freien Tagen zuerst, sonst sucht es sich bei vielen Spielern tot
  const place = (left: Fixture[]): boolean => {
    if (!left.length) return true;
    if (--budget < 0) return false;
    let best = left[0], bo = opts(best);
    for (const f of left) { const o = opts(f); if (o.length < bo.length) { best = f; bo = o; if (!o.length) return false; } }
    const rest = left.filter(f => f !== best);
    for (const d of bo) {
      const b = busy.get(d)!; b.add(best.a); b.add(best.b); at[best.id] = d;
      if (place(rest)) return true;
      b.delete(best.a); b.delete(best.b);
    }
    return false;
  };
  return place(open) ? s.map(f => (f.id in at ? { ...f, day: at[f.id] } : f)) : s;
}
/** Wen x im Duell tauschen kann: Spieler der anderen offenen Duelle desselben Spieltags (ohne x: mit irgendwem aus dem Duell) */
export function swapTargets(l: League, fixtureId: string, x?: string): string[] {
  const s = l.schedule ?? [], f1 = s.find(f => f.id === fixtureId); if (!f1 || f1.result) return [];
  // nach dem Verlegen kann jemand an einem Tag zweimal spielen: nie mit sich selbst oder dem eigenen Gegner tauschen
  const fs = s.filter(f => f.id !== f1.id && f.day === f1.day && !f.result && (!x || (f.a !== x && f.b !== x)));
  return [...new Set(fs.flatMap(f => [f.a, f.b]))].filter(id => id !== f1.a && id !== f1.b);
}
/** Offenes Duell aus dem Spielplan nehmen; leere Spieltage fallen weg */
export function removeFixture(l: League, fixtureId: string): League {
  const s = l.schedule ?? [], f = s.find(x => x.id === fixtureId); if (!f || f.result) return l;
  return { ...l, schedule: compact(s.filter(x => x.id !== fixtureId)) };
}
/** Duell dazunehmen, an einen bestehenden oder einen neuen Spieltag am Ende */
export function addFixture(l: League, a: string, b: string, day: number, uid: () => string): League {
  if (a === b || !l.players.includes(a) || !l.players.includes(b)) return l;
  const s = l.schedule ?? [], d = Math.max(1, Math.min(day, scheduleDays(s) + 1));
  return { ...l, schedule: [...s, { id: uid(), a, b, day: d }] };
}

/**
 * Alte Ligen werden zur Serie: mit Spielplan behalten sie ihn, die frühere Liga mit freien Spieltagen wird eine
 * gewöhnliche Serie (ihre Partien zählen dann nach Platzpunkten). Saison, Titelverteidiger und Streichergebnisse fallen weg.
 */
export function migrateEvent<E extends { kind?: string; league?: unknown; cuts?: unknown }>(e: E): E {
  if (e.kind !== 'liga') return e;
  const old = e.league as (League & Record<string, unknown>) | null | undefined;
  const { cuts: _c, ...rest } = e;
  return { ...rest, kind: 'serie', league: old?.schedule ? { players: old.players, schedule: old.schedule, ...(old.twice ? { twice: true } : {}) } : null } as E;
}

/** Überwiegend von Hand entschieden: mehr Duelle mit Ergebnis ohne Partie als mit Partie aus der App */
export function mostlyByHand(l: { schedule?: Fixture[] | null } | null | undefined): boolean {
  const done = (l?.schedule ?? []).filter(f => f.result);
  const hand = done.filter(f => !f.games?.length).length;
  return hand > 0 && hand * 2 > done.length;
}
