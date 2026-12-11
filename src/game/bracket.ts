import { tr } from '../i18n';
/**
 * Turnier im K.-o.-System. Duelle (Tischgröße 2, Best of 1, 3 oder 5) oder Tische mit mehreren Spielern,
 * von denen die Besten weiterkommen (eine Partie je Tisch). Reine Funktionen, keine Oberfläche.
 * Mit Gruppenphase: zuerst spielt jede Gruppe gemeinsam eine feste Zahl Partien, die kleinste Platzsumme
 * gewinnt; die Besten jeder Gruppe gehen über Kreuz in den K.-o.-Baum.
 * Die nächste Runde entsteht, sobald alle Tische der laufenden Runde entschieden sind.
 */
/** pts: Platzsumme je Spieler (nur in der Gruppenphase) */
export interface Match { id: string; players: string[]; games: string[]; wins: Record<string, number>; winners: string[] | null; bye?: boolean; group?: boolean; pts?: Record<string, number>; tier?: number }
export interface BracketRound { matches: Match[] }
/** Gruppenphase: Zahl der Gruppen, Partien je Gruppe, Weiterkommende je Gruppe */
export interface GroupStage { count: number; games: number; advance: number }
/**
 * game: Schlüssel des Spiels, wenn das ganze Turnier nur ein Spiel spielt.
 * places: alle Plätze ausspielen. Wer in einer K.-o.-Runde verliert, spielt in einem eigenen Baum um die
 * folgenden Plätze weiter (tier am Tisch: bester Platz, um den dieser Baum spielt). placed: feste Plätze.
 */
export interface Bracket { size: number; advance: number; bestOf: number; rounds: BracketRound[]; game?: string; groups?: GroupStage; places?: boolean; placed?: Record<string, number> }
export interface BracketOpts { size: number; advance: number; bestOf: number; game?: string | null; groups?: GroupStage | null; places?: boolean }

/** Tische einer Runde aus der Reihenfolge; ist die Runde klein genug, ist es der Finaltisch (nur einer kommt weiter) */
function makeRound(order: string[], size: number, uid: () => string): BracketRound {
  if (order.length <= size) return { matches: [{ id: uid(), players: order, games: [], wins: {}, winners: order.length === 1 ? order : null, bye: order.length === 1 }] };
  const n = Math.ceil(order.length / size), tables: string[][] = Array.from({ length: n }, () => []);
  // Reihum verteilen, damit die Tische gleich groß sind (bei Duellen: 1 gegen 2, 3 gegen 4 …; Rest bekommt ein Freilos)
  if (size === 2) for (let i = 0; i < order.length; i += 2) tables[i / 2] = order.slice(i, i + 2);
  else order.forEach((id, i) => tables[i % n].push(id));
  return { matches: tables.map(p => ({ id: uid(), players: p, games: [], wins: {}, winners: p.length === 1 ? p : null, bye: p.length === 1 })) };
}

export function createBracket(order: string[], o: BracketOpts, uid: () => string): Bracket {
  const size = Math.max(2, o.size), advance = size === 2 ? 1 : Math.min(Math.max(1, o.advance), size - 1);
  const base = { size, advance, bestOf: size === 2 ? o.bestOf : 1, ...(o.game ? { game: o.game } : {}), ...(o.places && size === 2 ? { places: true, placed: {} } : {}) };
  if (o.groups && order.length >= 4) {
    const count = Math.min(Math.max(1, o.groups.count), Math.floor(order.length / 2));
    const groups: GroupStage = { count, games: Math.max(1, o.groups.games), advance: Math.max(1, o.groups.advance) };
    // Reihum verteilen, damit die Gruppen gleich groß sind
    const members: string[][] = Array.from({ length: count }, () => []);
    order.forEach((id, i) => members[i % count].push(id));
    const matches = members.map(p => ({ id: uid(), players: p, games: [], wins: {}, winners: null, group: true, pts: {} }));
    return { ...base, groups, rounds: [{ matches }] };
  }
  return { ...base, rounds: [makeRound(order, size, uid)] };
}

/** Name einer Gruppe: A, B, C … */
export const groupLetter = (i: number) => String.fromCharCode(65 + i);

/** Wie viele aus allen Gruppen in den K.-o.-Baum gehen */
const qualifiers = (b: Bracket) => b.rounds[0].matches.reduce((a, m) => a + (b.rounds[0].matches.length === 1 ? 1 : Math.min(b.groups!.advance, m.players.length - 1)), 0);

/** Tabelle einer Gruppe: kleinste Platzsumme zuerst, bei Gleichstand mehr Siege, sonst Reihenfolge der Auslosung */
export function groupTable(m: Match): string[] {
  return m.players.map((id, i) => ({ id, i })).sort((x, y) => (m.pts?.[x.id] ?? 0) - (m.pts?.[y.id] ?? 0) || (m.wins[y.id] ?? 0) - (m.wins[x.id] ?? 0) || x.i - y.i).map(x => x.id);
}

/** Setzliste nach der Gruppenphase: erst alle Gruppensieger, dann alle Zweiten …; bei Duellen spielt der Beste gegen den Schwächsten, so treffen sich Spieler einer Gruppe erst spät */
function seedsAfterGroups(b: Bracket): string[] {
  const ms = b.rounds[0].matches, tiers = Math.max(...ms.map(m => m.winners?.length ?? 0));
  const s: string[] = [];
  for (let r = 0; r < tiers; r++) for (const m of ms) if (m.winners![r]) s.push(m.winners![r]);
  if (b.size !== 2) return s;
  const out: string[] = [], rest = s.length % 2 ? s.slice(1) : s;
  for (let i = 0; i < rest.length / 2; i++) out.push(rest[i], rest[rest.length - 1 - i]);
  return s.length % 2 ? [...out, s[0]] : out;   // ungerade: der Beste bekommt das Freilos
}

/** Wie viele an einem Tisch weiterkommen: im Finale einer, sonst die eingestellte Zahl */
export const advanceOf = (b: Bracket, m: Match) => (isFinal(b, m) ? 1 : Math.min(m.group ? b.groups!.advance : b.advance, m.players.length - 1) || 1);
export const isFinal = (b: Bracket, m: Match) => { const r = b.rounds[b.rounds.length - 1]; return r.matches.length === 1 && r.matches[0].id === m.id; };
export const findMatch = (b: Bracket, id: string) => b.rounds.flatMap(r => r.matches).find(m => m.id === id);
export const champion = (b: Bracket): string | null => {
  if (b.places) return Object.keys(b.placed ?? {}).find(id => b.placed![id] === 1) ?? null;
  const r = b.rounds[b.rounds.length - 1], m = r.matches[0];
  return r.matches.length === 1 && m.winners?.length === 1 && !m.bye ? m.winners[0] : null;
};
/** Siege, die man in einem Duell braucht (Best of 3: zwei) */
export const winsNeeded = (b: Bracket) => Math.floor(b.bestOf / 2) + 1;

/** Neue Runde, sobald alle Tische der letzten Runde entschieden sind (und noch kein Sieger feststeht) */
function advanceRounds(b: Bracket, uid: () => string): Bracket {
  const last = b.rounds[b.rounds.length - 1];
  if (last.matches.some(m => !m.winners)) return b;
  if (b.places && !last.matches[0].group) return advancePlaces(b, uid);
  const next = last.matches[0].group ? seedsAfterGroups(b) : last.matches.flatMap(m => m.winners!);
  if (next.length <= 1) return b;
  return { ...b, rounds: [...b.rounds, makeRound(next, b.size, uid)] };
}

/** Aufteilung einer entschiedenen Runde: je Baum Sieger (gleicher Baum) und Verlierer (Baum um die nächsten Plätze) */
function branches(r: BracketRound): { lo: number; ids: string[] }[] {
  const out: { lo: number; ids: string[] }[] = [];
  for (const lo of [...new Set(r.matches.map(m => m.tier ?? 1))].sort((x, y) => x - y)) {
    const ms = r.matches.filter(m => (m.tier ?? 1) === lo);
    const w = ms.flatMap(m => m.winners!), l = ms.flatMap(m => m.players.filter(id => !m.winners!.includes(id)));
    out.push({ lo, ids: w }, { lo: lo + w.length, ids: l });
  }
  return out;
}

/** Alle Plätze ausspielen: je Baum gehen die Sieger weiter, die Verlierer bilden einen Baum um die nächsten Plätze */
function advancePlaces(b: Bracket, uid: () => string): Bracket {
  const last = b.rounds[b.rounds.length - 1], placed = { ...b.placed }, matches: Match[] = [];
  for (const { lo, ids } of branches(last)) {
    if (ids.length === 1) placed[ids[0]] = lo;
    else if (ids.length > 1) matches.push(...makeRound(ids, b.size, uid).matches.map(m => ({ ...m, tier: lo })));
  }
  return { ...b, placed, rounds: matches.length ? [...b.rounds, { matches }] : b.rounds };
}

/** Feste Plätze aus den Runden, aus denen schon weitergespielt wurde (nach dem Zurücknehmen neu berechnet) */
function placedOf(rounds: BracketRound[]): Record<string, number> {
  const placed: Record<string, number> = {};
  rounds.slice(0, -1).forEach(r => { if (!r.matches[0]?.group) for (const { lo, ids } of branches(r)) if (ids.length === 1) placed[ids[0]] = lo; });
  return placed;
}

/**
 * Ergebnis eines Tisches zurücknehmen geht nur, solange nichts darauf aufbaut: Alle späteren Runden sind noch
 * ohne Partie und ohne Sieger (Freilose zählen nicht). Sonst erst die spätere Runde zurücknehmen.
 */
export function canReset(b: Bracket, matchId: string): boolean {
  const ri = b.rounds.findIndex(r => r.matches.some(m => m.id === matchId)), m = findMatch(b, matchId);
  if (!m || m.bye || (!m.winners && !m.games.length)) return false;
  return b.rounds.slice(ri + 1).every(r => r.matches.every(x => x.bye || (!x.winners && !x.games.length)));
}
/** Tisch wieder offen: Partien, Siege und Sieger weg, die darauf aufgebauten leeren Runden ebenso */
export function resetMatch(b: Bracket, matchId: string): Bracket {
  if (!canReset(b, matchId)) return b;
  const ri = b.rounds.findIndex(r => r.matches.some(m => m.id === matchId));
  const rounds = b.rounds.slice(0, ri + 1).map((r, k) => (k < ri ? r : {
    matches: r.matches.map(m => (m.id === matchId ? { ...m, games: [], wins: {}, winners: null, ...(m.group ? { pts: {} } : {}) } : m))
  }));
  return { ...b, rounds, ...(b.places ? { placed: placedOf(rounds) } : {}) };
}

/** Name eines Platzierungstisches: „Spiel um Platz 3“ oder „Platz 5 bis 8“; leer im Hauptbaum */
export function tierName(r: BracketRound, m: Match): string | null {
  const lo = m.tier ?? 1; if (lo === 1) return null;
  const n = r.matches.filter(x => (x.tier ?? 1) === lo).reduce((a, x) => a + x.players.length, 0);
  return n <= 2 ? tr(`Spiel um Platz ${lo}`, `Match for place ${lo}`) : tr(`Platz ${lo} bis ${lo + n - 1}`, `Places ${lo} to ${lo + n - 1}`);
}

/** Eine gespielte Partie zählt für einen Tisch: Duell nach Siegen (Best of), Tisch nach den Plätzen dieser Partie */
export function recordGame(b: Bracket, matchId: string, gameId: string, places: { playerId: string; place: number }[], uid: () => string): Bracket {
  const m0 = findMatch(b, matchId); if (!m0 || m0.winners || m0.games.includes(gameId)) return b;
  const mine = places.filter(p => m0.players.includes(p.playerId));
  if (!mine.length) return b;
  const wins = { ...m0.wins };
  mine.filter(p => p.place === 1).forEach(p => { wins[p.playerId] = (wins[p.playerId] ?? 0) + 1; });
  let winners: string[] | null = null;
  if (m0.group) {
    // Gruppe: Plätze aufsummieren; wer fehlt, zählt als Letzter. Nach der letzten Partie stehen die Weiterkommenden fest
    const pts = { ...m0.pts };
    m0.players.forEach(id => { pts[id] = (pts[id] ?? 0) + (mine.find(p => p.playerId === id)?.place ?? m0.players.length); });
    const games = [...m0.games, gameId], m = { ...m0, games, wins, pts, winners: null as string[] | null };
    if (games.length >= b.groups!.games) m.winners = groupTable(m).slice(0, advanceOf(b, m0));
    return setRound(b, matchId, m, uid);
  }
  if (m0.players.length === 2) {
    // Duell: wer zuerst die nötigen Siege hat (Best of 1, 3, 5)
    const w = m0.players.find(id => (wins[id] ?? 0) >= winsNeeded(b)); if (w) winners = [w];
  } else {
    // Tisch: die besten Plätze dieser Partie kommen weiter
    winners = [...mine].sort((x, y) => x.place - y.place).slice(0, advanceOf(b, m0)).map(p => p.playerId);
  }
  return setRound(b, matchId, { ...m0, games: [...m0.games, gameId], wins, winners }, uid);
}

/** Sieger von Hand eintragen (wenn ohne App gespielt wurde); leer nimmt die Entscheidung zurück, solange die nächste Runde noch offen ist */
export function setWinners(b: Bracket, matchId: string, winners: string[], uid: () => string): Bracket {
  const m0 = findMatch(b, matchId); if (!m0) return b;
  const ri = b.rounds.findIndex(r => r.matches.some(m => m.id === matchId));
  if (ri < b.rounds.length - 1) return b;   // schon weitergespielt
  const need = advanceOf(b, m0), w = winners.filter(id => m0.players.includes(id)).slice(0, need);
  return setRound(b, matchId, { ...m0, winners: w.length === need ? w : null }, uid);
}

function setRound(b: Bracket, matchId: string, m: Match, uid: () => string): Bracket {
  const rounds = b.rounds.map(r => ({ matches: r.matches.map(x => (x.id === matchId ? m : x)) }));
  return advanceRounds({ ...b, rounds }, uid);
}

/** Name einer Runde vom Ende her: Finale, Halbfinale, Viertelfinale, Achtelfinale, sonst „Runde n“ */
export function roundName(b: Bracket, i: number, players: number): string {
  if (b.groups) {
    if (i === 0) return tr('Gruppenphase', 'Group stage');
    i--; players = qualifiers(b);
  }
  // Wie viele Runden es insgesamt geben wird, ergibt sich aus Spielerzahl, Tischgröße und Weiterkommenden
  let n = players, total = 1;
  while (n > b.size) { n = Math.ceil(n / b.size) * b.advance; total++; if (total > 20) break; }
  const fromEnd = total - 1 - i;
  if (b.size === 2) return [tr('Finale', 'Final'), tr('Halbfinale', 'Semifinal'), tr('Viertelfinale', 'Quarterfinal'), tr('Achtelfinale', 'Round of 16')][fromEnd] ?? tr(`Runde ${i + 1}`, `Round ${i + 1}`);
  return fromEnd === 0 ? tr('Finaltisch', 'Final table') : tr(`Runde ${i + 1}`, `Round ${i + 1}`);
}

/** Erwartete Spielerzahl je Runde (für leere Plätze im Baum): bis einer übrig ist */
export function plannedRounds(b: Bracket, players: number): number[] {
  if (b.groups) { const q = qualifiers(b); return q > 1 ? [players, ...plannedRounds({ ...b, groups: undefined }, q)] : [players]; }
  const out = [players]; let n = players;
  while (n > 1 && out.length < 20) {
    n = n <= b.size ? 1 : b.size === 2 ? Math.ceil(n / 2) : Math.ceil(n / b.size) * b.advance;
    if (n > 1) out.push(n);
  }
  return out;
}

export interface Standing { playerId: string; place: number; reach: number; wins: number }
/**
 * Endstand eines Turniers: der Sieger vorn, dann wer am weitesten kam. Wer in derselben K.-o.-Runde
 * ausschied, teilt sich den Platz; in der Gruppenphase entscheidet zusätzlich der Platz in der Gruppe.
 * reach: Index der letzten erreichten Runde. wins: gewonnene Partien im ganzen Turnier.
 */
export function standings(b: Bracket): Standing[] {
  const champ = champion(b), reach: Record<string, number> = {}, wins: Record<string, number> = {}, gpos: Record<string, number> = {};
  b.rounds.forEach((r, ri) => r.matches.forEach(m => {
    m.players.forEach(id => { if ((m.tier ?? 1) === 1) reach[id] = ri; wins[id] = (wins[id] ?? 0) + (m.wins[id] ?? 0); });
    if (m.group) groupTable(m).forEach((id, k) => { gpos[id] = k; });
  }));
  const exact = (id: string) => b.placed?.[id];
  const key = (id: string) => (exact(id) ? 2e6 - exact(id)! : id === champ ? 1e6 : reach[id] * 100 - (reach[id] === 0 && b.groups ? gpos[id] ?? 0 : 0));
  const ids = Object.keys(reach).sort((x, y) => key(y) - key(x) || (wins[y] ?? 0) - (wins[x] ?? 0));
  return ids.map(id => ({ playerId: id, place: 1 + ids.filter(o => key(o) > key(id)).length, reach: reach[id], wins: wins[id] ?? 0 }));
}

export interface BracketPatch { size?: number; advance?: number; bestOf?: number; groupGames?: number; groupAdvance?: number }
/**
 * Format während des Turniers ändern: Tischgröße und Weiterkommende gelten ab der nächsten Runde,
 * Best of und Partien je Gruppe sofort. Offene Tische, die danach schon entschieden sind, werden entschieden.
 */
export function reconfigure(b0: Bracket, p: BracketPatch, uid: () => string): Bracket {
  const size = Math.min(8, Math.max(2, p.size ?? b0.size));
  const advance = size === 2 ? 1 : Math.min(Math.max(1, p.advance ?? b0.advance), size - 1);
  const groups = b0.groups ? { ...b0.groups, games: Math.max(1, p.groupGames ?? b0.groups.games), advance: Math.max(1, p.groupAdvance ?? b0.groups.advance) } : undefined;
  const b: Bracket = { ...b0, size, advance, bestOf: p.bestOf ?? b0.bestOf, ...(groups ? { groups } : {}) };
  const last = b.rounds[b.rounds.length - 1];
  const matches = last.matches.map(m => {
    if (m.winners) return m;
    if (m.group) return m.games.length >= b.groups!.games ? { ...m, winners: groupTable(m).slice(0, advanceOf(b, m)) } : m;
    if (m.players.length === 2) { const w = m.players.find(id => (m.wins[id] ?? 0) >= winsNeeded(b)); return w ? { ...m, winners: [w] } : m; }
    return m;
  });
  return advanceRounds({ ...b, rounds: [...b.rounds.slice(0, -1), { matches }] }, uid);
}
