import { tr } from '../i18n';
import type { Award } from './stats';
/**
 * Turnier im K.-o.-System. Duelle (Tischgröße 2, Best of 1, 3 oder 5) oder Tische mit mehreren Spielern,
 * von denen die Besten weiterkommen (eine Partie je Tisch). Reine Funktionen, keine Oberfläche.
 * Mit Gruppenphase: zuerst spielt jede Gruppe gemeinsam eine feste Zahl Partien, die kleinste Platzsumme
 * gewinnt; die Besten jeder Gruppe gehen über Kreuz in den K.-o.-Baum.
 * Jeder Baum (Hauptbaum, Platzierungsbäume) läuft für sich: Seine nächste Runde entsteht, sobald seine Tische
 * der laufenden Runde entschieden sind, auch wenn andere Bäume noch spielen. Freilose gehen reihum.
 */
/** pts: Platzsumme je Spieler (nur in der Gruppenphase) */
export interface Match { id: string; players: string[]; games: string[]; wins: Record<string, number>; winners: string[] | null; bye?: boolean; group?: boolean; pts?: Record<string, number>; tier?: number; pairs?: Pair[] }
/** Gruppe mit Duellen: jede Paarung einmal; w: Sieger (null bei Unentschieden), game: die Partie (fehlt, wenn von Hand eingetragen) */
export interface Pair { a: string; b: string; w?: string | null; game?: string }
/** Paarung entschieden: gespielt oder von Hand eingetragen */
export const pairDone = (p: Pair) => !!p.game || p.w !== undefined;
export interface BracketRound { matches: Match[] }
/** Gruppenphase: Zahl der Gruppen, Partien je Gruppe, Weiterkommende je Gruppe */
export interface GroupStage { count: number; games: number; advance: number; duels?: boolean }
/**
 * game: Schlüssel des Spiels, wenn das ganze Turnier nur ein Spiel spielt.
 * places: alle Plätze ausspielen. Wer in einer K.-o.-Runde verliert, spielt in einem eigenen Baum um die
 * folgenden Plätze weiter (tier am Tisch: bester Platz, um den dieser Baum spielt). placed: feste Plätze.
 */
/** Team im Turnier: tritt wie ein Spieler an (die ID steht in den Tischen), members sind echte Spieler */
export interface BracketTeam { id: string; name: string; color: string; members: string[] }
export interface Bracket { size: number; advance: number; bestOf: number; rounds: BracketRound[]; game?: string; groups?: GroupStage; places?: boolean; placed?: Record<string, number>; teams?: BracketTeam[] }
export interface BracketOpts { size: number; advance: number; bestOf: number; game?: string | null; groups?: GroupStage | null; places?: boolean; fixed?: string[][] | null; teams?: BracketTeam[] | null }
/** Wofür tritt der Spieler an: sein Team oder er selbst */
export const entrantOf = (b: Bracket, pid: string) => b.teams?.find(t => t.members.includes(pid))?.id ?? pid;
/** Spieler hinter einem Teilnehmer: die Mitglieder eines Teams oder der Spieler selbst */
export const membersOfEntrant = (b: Bracket, id: string) => b.teams?.find(t => t.id === id)?.members ?? [id];
/** Teams aus den Spielern bilden: der Reihe nach je size Spieler, Name aus den Vornamen */
export function makeTeams(ids: string[], size: number, nameOf: (id: string) => string, colorOf: (id: string) => string, idOf: (i: number) => string): BracketTeam[] {
  const n = Math.max(1, Math.ceil(ids.length / Math.max(1, size)));
  const groups: string[][] = Array.from({ length: n }, () => []);
  // Reihum verteilen, damit die Teams gleich groß sind
  ids.forEach((id, i) => groups[i % n].push(id));
  return groups.filter(g => g.length).map((g, i) => ({ id: idOf(i), members: g, name: teamLabel(g.map(nameOf)), color: colorOf(g[0]) }));
}
export const teamLabel = (names: string[]) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1]);

/** Tische einer Runde aus der Reihenfolge; ist die Runde klein genug, ist es der Finaltisch (nur einer kommt weiter) */
function makeRound(order0: string[], size: number, uid: () => string, byes: Record<string, number> = {}): BracketRound {
  let order = order0;
  if (size === 2 && order.length > 2 && order.length % 2) {
    // Freilos für den, der bisher die wenigsten hatte; bei Gleichstand der Letzte der Setzliste
    let k = order.length - 1;
    for (let i = order.length - 1; i >= 0; i--) if ((byes[order[i]] ?? 0) < (byes[order[k]] ?? 0)) k = i;
    order = [...order.slice(0, k), ...order.slice(k + 1), order[k]];
  }
  if (order.length <= size) return { matches: [{ id: uid(), players: order, games: [], wins: {}, winners: order.length === 1 ? order : null, bye: order.length === 1 }] };
  const n = Math.ceil(order.length / size), tables: string[][] = Array.from({ length: n }, () => []);
  // Reihum verteilen, damit die Tische gleich groß sind (bei Duellen: 1 gegen 2, 3 gegen 4 …; Rest bekommt ein Freilos)
  if (size === 2) for (let i = 0; i < order.length; i += 2) tables[i / 2] = order.slice(i, i + 2);
  else order.forEach((id, i) => tables[i % n].push(id));
  return { matches: tables.map(p => ({ id: uid(), players: p, games: [], wins: {}, winners: p.length === 1 ? p : null, bye: p.length === 1 })) };
}

export function createBracket(order: string[], o: BracketOpts, uid: () => string): Bracket {
  const size = Math.max(2, o.size), advance = size === 2 ? 1 : Math.min(Math.max(1, o.advance), size - 1);
  const base = { size, advance, bestOf: size === 2 ? o.bestOf : 1, ...(o.game ? { game: o.game } : {}), ...(o.places && size === 2 ? { places: true, placed: {} } : {}), ...(o.teams?.length ? { teams: o.teams } : {}) };
  if (o.groups && order.length >= 4) {
    // Von Hand eingeteilt oder reihum verteilt, damit die Gruppen gleich groß sind
    const fixed = o.fixed?.filter(g => g.length >= 2);
    const count = fixed?.length || Math.min(Math.max(1, o.groups.count), Math.floor(order.length / 2));
    const members: string[][] = fixed ?? Array.from({ length: count }, () => []);
    if (!fixed) order.forEach((id, i) => members[i % count].push(id));
    const groups: GroupStage = { count, games: Math.max(1, o.groups.games), advance: Math.max(1, o.groups.advance), ...(o.groups.duels ? { duels: true } : {}) };
    const matches = members.map(p => ({ id: uid(), players: p, games: [], wins: {}, winners: null, group: true, pts: {}, ...(groups.duels ? { pairs: pairsOf(p) } : {}) }));
    return { ...base, groups, rounds: [{ matches }] };
  }
  // Von Hand gepaart: die Tische so, wie sie eingeteilt wurden (allein am Tisch: Freilos)
  if (o.fixed?.length) return { ...base, rounds: [{ matches: o.fixed.filter(t => t.length).map(p => ({ id: uid(), players: p, games: [], wins: {}, winners: p.length === 1 ? p : null, bye: p.length === 1 })) }] };
  return { ...base, rounds: [makeRound(order, size, uid)] };
}

/** Jeder gegen jeden: alle Paarungen einer Gruppe, reihum so, dass niemand zweimal hintereinander spielt, wo es geht */
export function pairsOf(ids: string[]): Pair[] {
  const all: Pair[] = [];
  for (let i = 0; i < ids.length; i++) for (let k = i + 1; k < ids.length; k++) all.push({ a: ids[i], b: ids[k] });
  const apart = (x: Pair, y?: Pair) => !y || ![y.a, y.b].includes(x.a) && ![y.a, y.b].includes(x.b);
  // Kleine Gruppen: Reihenfolge suchen, in der niemand zweimal hintereinander spielt
  const seq: Pair[] = [], used = new Set<number>();
  let steps = 0;
  const dfs = (): boolean => {
    if (seq.length === all.length) return true;
    if (++steps > 20000) return false;
    for (let i = 0; i < all.length; i++) if (!used.has(i) && apart(all[i], seq[seq.length - 1])) {
      used.add(i); seq.push(all[i]);
      if (dfs()) return true;
      used.delete(i); seq.pop();
    }
    return false;
  };
  if (dfs()) return seq;
  // Sonst so gut es geht
  const rest = [...all], out: Pair[] = [];
  while (rest.length) { const j = rest.findIndex(p => apart(p, out[out.length - 1])); out.push(rest.splice(Math.max(0, j), 1)[0]); }
  return out;
}
/** Partien einer Gruppe: mit Duellen jede Paarung, sonst die eingestellte Zahl gemeinsamer Partien */
export const groupGames = (b: Bracket, m: Match) => m.pairs?.length ?? b.groups?.games ?? 1;
/** Schon gespielte Partien einer Gruppe (mit Duellen: entschiedene Paarungen, auch von Hand) */
export const groupPlayed = (m: Match) => (m.pairs ? m.pairs.filter(pairDone).length : m.games.length);

/** Name einer Gruppe: A, B, C … */
export const groupLetter = (i: number) => String.fromCharCode(65 + i);

/** Wie viele aus allen Gruppen in den K.-o.-Baum gehen */
const qualifiers = (b: Bracket) => b.rounds[0].matches.reduce((a, m) => a + (b.rounds[0].matches.length === 1 ? 1 : Math.min(b.groups!.advance, m.players.length - 1)), 0);

/** Tabelle einer Gruppe: kleinste Platzsumme zuerst, bei Gleichstand mehr Siege, sonst Reihenfolge der Auslosung */
export function groupTable(m: Match): string[] {
  if (m.pairs) return m.players.map((id, i) => ({ id, i })).sort((x, y) => (m.wins[y.id] ?? 0) - (m.wins[x.id] ?? 0) || x.i - y.i).map(x => x.id);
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
/** Tisch zu einer Kennung; bei Gruppenduellen hängt die Paarung hinten an (gruppe|a|b) */
export const findMatch = (b: Bracket, id: string) => { const k = id.split('|')[0]; return b.rounds.flatMap(r => r.matches).find(m => m.id === k); };
export const champion = (b: Bracket): string | null => {
  if (b.places) return Object.keys(b.placed ?? {}).find(id => b.placed![id] === 1) ?? null;
  const r = b.rounds[b.rounds.length - 1], m = r.matches[0];
  return r.matches.length === 1 && m.winners?.length === 1 && !m.bye ? m.winners[0] : null;
};
/** Siege, die man in einem Duell braucht (Best of 3: zwei) */
export const winsNeeded = (b: Bracket) => Math.floor(b.bestOf / 2) + 1;

/** Wie oft jeder schon ein Freilos hatte */
function byeCount(rounds: BracketRound[]): Record<string, number> {
  const n: Record<string, number> = {};
  rounds.forEach(r => r.matches.forEach(m => { if (m.bye) n[m.players[0]] = (n[m.players[0]] ?? 0) + 1; }));
  return n;
}
const tiersOf = (r: BracketRound) => [...new Set(r.matches.map(m => m.tier ?? 1))].sort((x, y) => x - y);

/**
 * Weiterspielen, wo es geht: Nach der Gruppenphase (alle Gruppen fertig) entsteht der K.-o.-Baum. Danach läuft jeder
 * Baum einer Runde für sich weiter, sobald seine Tische entschieden sind; mit „alle Plätze“ spielen die Verlierer
 * in einem eigenen Baum um die nächsten Plätze. Schon Weitergespieltes bleibt, wie es ist.
 */
function advanceRounds(b: Bracket, uid: () => string): Bracket {
  const rounds = b.rounds.map(r => ({ matches: [...r.matches] })), placed = b.places ? { ...b.placed } : undefined;
  for (let ri = 0; ri < rounds.length; ri++) {
    const r = rounds[ri];
    if (r.matches[0]?.group) {
      if (ri + 1 < rounds.length || r.matches.some(m => !m.winners)) continue;
      const next = seedsAfterGroups({ ...b, rounds });
      const add = next.length > 1 ? makeRound(next, b.size, uid, byeCount(rounds)).matches : [];
      if (placed) {
        // Wer in der Gruppe ausscheidet, spielt in einem eigenen Baum um die Plätze danach
        if (next.length === 1) placed[next[0]] = 1;
        const out: string[] = [], tables = r.matches.map(m => groupTable(m).filter(id => !m.winners!.includes(id)));
        for (let k = 0; k < Math.max(0, ...tables.map(t => t.length)); k++) for (const t of tables) if (t[k]) out.push(t[k]);
        const lo = next.length + 1;
        if (out.length === 1) placed[out[0]] = lo;
        if (out.length > 1) add.push(...makeRound(out, b.size, uid, byeCount(rounds)).matches.map(m => ({ ...m, tier: lo })));
      }
      if (add.length) rounds.push({ matches: add });
      continue;
    }
    for (const lo of tiersOf(r)) {
      const ms = r.matches.filter(m => (m.tier ?? 1) === lo);
      if (ms.some(m => !m.winners)) continue;
      const w = ms.flatMap(m => m.winners!), l = ms.flatMap(m => m.players.filter(id => !m.winners!.includes(id)));
      for (const { lo: t, ids } of placed ? [{ lo, ids: w }, { lo: lo + w.length, ids: l }] : [{ lo, ids: w }]) {
        if (ids.length === 1 && placed) placed[ids[0]] = t;
        if (ids.length < 2 || rounds[ri + 1]?.matches.some(m => m.players.some(id => ids.includes(id)))) continue;
        const add = makeRound(ids, b.size, uid, byeCount(rounds)).matches.map(m => (placed ? { ...m, tier: t } : m));
        if (!rounds[ri + 1]) rounds.push({ matches: [] });
        rounds[ri + 1] = { matches: [...rounds[ri + 1].matches, ...add].sort((x, y) => (x.tier ?? 1) - (y.tier ?? 1)) };
      }
    }
  }
  return { ...b, rounds, ...(placed ? { placed } : {}) };
}

/** Spieler im selben Baum derselben Runde wie der Tisch (in der Gruppenphase: alle) */
function groupOf(b: Bracket, matchId: string): { ri: number; ids: string[] } {
  const ri = b.rounds.findIndex(r => r.matches.some(m => m.id === matchId)), r = b.rounds[ri], m = findMatch(b, matchId)!;
  const ms = m.group ? r.matches : r.matches.filter(x => (x.tier ?? 1) === (m.tier ?? 1));
  return { ri, ids: ms.flatMap(x => x.players) };
}
/** Spätere Tische, die auf diesem Tisch aufbauen */
function dependents(b: Bracket, matchId: string): Match[] {
  const { ri, ids } = groupOf(b, matchId);
  return b.rounds.slice(ri + 1).flatMap(r => r.matches).filter(m => m.players.some(id => ids.includes(id)));
}
/** Ist ein Turnier ganz fertig: alle Tische entschieden und ein Sieger steht fest */
export const finished = (b: Bracket) => !!champion(b) && b.rounds.every(r => r.matches.every(m => m.winners));

/** Hat ein Tisch schon ein Ergebnis (Sieger, Partie oder eingetragenes Duell) */
const hasResult = (m: Match) => !!m.winners || m.games.length > 0 || !!m.pairs?.some(pairDone);
/** Ergebnis eines Tisches zurücknehmen geht immer, wenn er eines hat (Freilose ausgenommen) */
export function canReset(b: Bracket, matchId: string): boolean {
  const m = findMatch(b, matchId);
  return !!m && !m.bye && hasResult(m);
}
/** Spätere Tische mit Ergebnis, die beim Zurücknehmen mit verloren gehen */
export function resetLoses(b: Bracket, matchId: string): Match[] {
  return findMatch(b, matchId) ? dependents(b, matchId).filter(x => !x.bye && hasResult(x)) : [];
}
/**
 * Tisch wieder offen: Partien, Siege und Sieger weg. Alle späteren Tische, die darauf aufbauen, fallen weg
 * (auch mit Ergebnis); sie entstehen neu, sobald die Runde wieder entschieden ist. Die Partien bleiben im Verlauf.
 */
export function resetMatch(b: Bracket, matchId: string): Bracket {
  if (!canReset(b, matchId)) return b;
  const drop = new Set(dependents(b, matchId).map(m => m.id)), { ids } = groupOf(b, matchId);
  const rounds = b.rounds
    .map(r => ({ matches: r.matches.filter(m => !drop.has(m.id)).map(m => (m.id === matchId ? { ...m, games: [], wins: {}, winners: null, ...(m.group ? { pts: {} } : {}), ...(m.pairs ? { pairs: m.pairs.map(p => ({ a: p.a, b: p.b })) } : {}) } : m)) }))
    .filter(r => r.matches.length);
  const placed = b.places ? Object.fromEntries(Object.entries(b.placed ?? {}).filter(([id]) => !ids.includes(id))) : undefined;
  return { ...b, rounds, ...(placed ? { placed } : {}) };
}

/** Spätere Tische, in denen Spieler dieses Tisches sitzen (nur sie hängen wirklich an seinem Ergebnis) */
function followers(b: Bracket, matchId: string): Match[] {
  const m = findMatch(b, matchId); if (!m) return [];
  const ri = b.rounds.findIndex(r => r.matches.some(x => x.id === matchId));
  return b.rounds.slice(ri + 1).flatMap(r => r.matches).filter(x => x.players.some(id => m.players.includes(id)));
}
/** Ergebnis ändern geht, solange die Tische, in die seine Spieler weitergezogen sind, noch offen sind (Freilose zählen als offen) */
export function canCorrect(b: Bracket, matchId: string): boolean {
  const m = findMatch(b, matchId);
  if (!m || m.bye || !m.winners) return false;
  return followers(b, matchId).every(x => x.bye || (!x.winners && !x.games.length));
}
/**
 * Ergebnis eines entschiedenen Tisches ändern: Die neuen Sieger übernehmen in allen späteren Runden die Plätze der
 * alten (und umgekehrt, etwa im Platzierungsbaum). Andere Tische der Runde bleiben, wie sie gespielt wurden.
 */
export function correctWinners(b: Bracket, matchId: string, winners: string[]): Bracket {
  const m = findMatch(b, matchId); if (!m || !canCorrect(b, matchId)) return b;
  const need = advanceOf(b, m), w = winners.filter(id => m.players.includes(id)).slice(0, need);
  if (w.length !== need) return b;
  const out = m.winners!.filter(id => !w.includes(id)), inn = w.filter(id => !m.winners!.includes(id));
  if (!out.length) return b;
  const map = new Map<string, string>();
  out.forEach((a, i) => { map.set(a, inn[i]); map.set(inn[i], a); });
  const sw = (id: string) => map.get(id) ?? id;
  const ri = b.rounds.findIndex(r => r.matches.some(x => x.id === matchId));
  const rounds = b.rounds.map((r, k) => ({ matches: r.matches.map(x => {
    if (x.id === matchId) return { ...x, winners: w };
    if (k <= ri || !x.players.some(id => map.has(id))) return x;
    const players = x.players.map(sw);
    // Gruppe mit Duellen: die Paarungen wandern mit, sonst stünde der Getauschte noch in der alten Gruppe
    return { ...x, players, ...(x.bye ? { winners: players } : {}), ...(x.pairs ? { pairs: x.pairs.map(p => ({ ...p, a: sw(p.a), b: sw(p.b) })) } : {}) };
  }) }));
  const placed = b.places ? Object.fromEntries(Object.entries(b.placed ?? {}).map(([id, v]) => [sw(id), v])) : undefined;
  return { ...b, rounds, ...(placed ? { placed } : {}) };
}

/** Wer mit wem tauschen kann: Spieler offener Tische im selben Baum derselben Runde (ohne Partie, Freilos zählt als offen) */
const swappable = (m: Match) => !m.games.length && !m.pairs?.some(pairDone) && (m.bye || !m.winners);
export function swapCandidates(b: Bracket, matchId: string): string[] {
  const m = findMatch(b, matchId); if (!m || !swappable(m)) return [];
  const ri = b.rounds.findIndex(r => r.matches.some(x => x.id === matchId));
  const others = b.rounds[ri].matches.filter(x => x.id !== m.id && (m.group ? x.group : (x.tier ?? 1) === (m.tier ?? 1)) && swappable(x) && !(m.bye && x.bye));
  return others.flatMap(x => x.players);
}
/** Paarung ändern: zwei Spieler offener Tische derselben Runde tauschen die Plätze; frühere Runden bleiben, wie sie gespielt wurden */
export function swapPlayers(b: Bracket, matchId: string, a: string, c: string): Bracket {
  const m = findMatch(b, matchId);
  if (!m || !m.players.includes(a) || !swapCandidates(b, matchId).includes(c)) return b;
  const ri = b.rounds.findIndex(r => r.matches.some(x => x.id === matchId));
  const sw = (id: string) => (id === a ? c : id === c ? a : id);
  const rounds = b.rounds.map((r, k) => ({ matches: r.matches.map(x => {
    if (k !== ri || (!x.players.includes(a) && !x.players.includes(c))) return x;
    const players = x.players.map(sw);
    // Gruppe mit Duellen: die Paarungen wandern mit, sonst stünde der Getauschte noch in der alten Gruppe
    return { ...x, players, ...(x.bye ? { winners: players } : {}), ...(x.pairs ? { pairs: x.pairs.map(p => ({ ...p, a: sw(p.a), b: sw(p.b) })) } : {}) };
  }) }));
  return { ...b, rounds };
}

/** Platzierungsbaum: ein Platzbereich (etwa 5 bis 8) mit seinen Tischen je Runde */
export interface PlaceTree { lo: number; hi: number; cols: { ri: number; matches: Match[] }[] }
/** Alle Platzierungsbäume, getrennt vom Hauptbaum; spätere Teilbäume gehören zu dem Bereich, aus dem sie entstanden */
export function placeTrees(b: Bracket): PlaceTree[] {
  const out: PlaceTree[] = [];
  b.rounds.forEach((r, ri) => {
    for (const lo of tiersOf(r)) {
      if (lo === 1) continue;
      const ms = r.matches.filter(m => (m.tier ?? 1) === lo), n = ms.reduce((a, m) => a + m.players.length, 0);
      let t = out.find(x => lo >= x.lo && lo <= x.hi);
      if (!t) { t = { lo, hi: lo + n - 1, cols: [] }; out.push(t); }
      let c = t.cols.find(x => x.ri === ri);
      if (!c) { c = { ri, matches: [] }; t.cols.push(c); }
      c.matches.push(...ms);
    }
  });
  return out.sort((x, y) => x.lo - y.lo);
}
/** Platzbereiche, die im Lauf des Turniers noch entstehen (mit allen Plätzen): wer in einer Runde ausscheidet, spielt um die Plätze danach */
export function plannedPlaceRanges(b: Bracket, players: number): { lo: number; hi: number }[] {
  if (!b.places) return [];
  const out: { lo: number; hi: number }[] = [], counts = plannedRounds(b, players);
  counts.forEach((n, i) => {
    const next = counts[i + 1] ?? 1;
    if (n - next >= 2) out.push({ lo: next + 1, hi: n });
  });
  return out;
}
/** Titel eines Platzierungsbaums: „Spiel um Platz 3“ oder „Platz 5 bis 8“ */
export const placeTreeName = (t: PlaceTree) => (t.hi <= t.lo + 1 ? tr(`Spiel um Platz ${t.lo}`, `Match for place ${t.lo}`) : tr(`Platz ${t.lo} bis ${t.hi}`, `Places ${t.lo} to ${t.hi}`));

/** Name eines Platzierungstisches: „Spiel um Platz 3“ oder „Platz 5 bis 8“; leer im Hauptbaum */
export function tierName(r: BracketRound, m: Match): string | null {
  const lo = m.tier ?? 1; if (lo === 1) return null;
  const n = r.matches.filter(x => (x.tier ?? 1) === lo).reduce((a, x) => a + x.players.length, 0);
  return n <= 2 ? tr(`Spiel um Platz ${lo}`, `Match for place ${lo}`) : tr(`Platz ${lo} bis ${lo + n - 1}`, `Places ${lo} to ${lo + n - 1}`);
}

/** Eine gespielte Partie zählt für einen Tisch: Duell nach Siegen (Best of), Tisch nach den Plätzen dieser Partie */
export function recordGame(b: Bracket, matchId0: string, gameId: string, places: { playerId: string; place: number }[], uid: () => string): Bracket {
  const m0 = findMatch(b, matchId0); if (!m0 || m0.winners || m0.games.includes(gameId)) return b;
  const matchId = m0.id;
  const mine = places.filter(p => m0.players.includes(p.playerId));
  if (!mine.length) return b;
  const wins = { ...m0.wins };
  mine.filter(p => p.place === 1).forEach(p => { wins[p.playerId] = (wins[p.playerId] ?? 0) + 1; });
  let winners: string[] | null = null;
  if (m0.group && m0.pairs) {
    // Gruppe mit Duellen: die Partie zählt für ihre Paarung; Sieg zählt, Unentschieden nicht
    if (mine.length !== 2) return b;
    const k = m0.pairs.findIndex(p => !pairDone(p) && [p.a, p.b].every(id => mine.some(x => x.playerId === id)));
    if (k < 0) return b;
    const best = Math.min(...mine.map(x => x.place)), top = mine.filter(x => x.place === best);
    const w = top.length === 1 ? top[0].playerId : null;
    const wins2 = { ...m0.wins }; if (w) wins2[w] = (wins2[w] ?? 0) + 1;
    const pairs = m0.pairs.map((p, i) => (i === k ? { ...p, w, game: gameId } : p));
    const m = { ...m0, games: [...m0.games, gameId], wins: wins2, pairs, winners: null as string[] | null };
    if (pairs.every(pairDone)) m.winners = groupTable(m).slice(0, advanceOf(b, m0));
    return setRound(b, matchId, m, uid);
  }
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

/** Alle Partien eines Tisches (auch die der Gruppenduelle) */
const gamesOf = (m: Match) => [...new Set([...m.games, ...(m.pairs ?? []).map(p => p.game).filter((g): g is string => !!g)])];
/** Tisch, für den eine Partie gezählt hat */
export const matchOfGame = (b: Bracket, gameId: string) => b.rounds.flatMap(r => r.matches).find(m => gamesOf(m).includes(gameId));

/** Name eines Tisches: „Gruppe A“, „Spiel um Platz 3“, „Halbfinale“ */
export function matchTitle(b: Bracket, matchId: string): string {
  const ri = b.rounds.findIndex(r => r.matches.some(m => m.id === matchId)), r = b.rounds[ri], m = r?.matches.find(x => x.id === matchId);
  if (!m) return '';
  if (m.group) return tr(`Gruppe ${groupLetter(r.matches.indexOf(m))}`, `Group ${groupLetter(r.matches.indexOf(m))}`);
  return tierName(r, m) ?? roundName(b, ri, b.rounds[0].matches.reduce((a, x) => a + x.players.length, 0));
}

/**
 * Was beim Zurücknehmen eines Tisches wegfällt: der Tisch selbst und alle späteren mit Ergebnis,
 * dazu die Partien, die für sie gezählt haben (sie bleiben im Verlauf, gehören aber nicht mehr zum Turnier).
 */
export function resetImpact(b: Bracket, matchId: string): { matches: Match[]; games: string[] } {
  const m = findMatch(b, matchId); if (!m || !canReset(b, matchId)) return { matches: [], games: [] };
  const matches = [m, ...resetLoses(b, matchId)];
  return { matches, games: matches.flatMap(gamesOf) };
}

/**
 * Eine Partie fällt aus dem Turnier (gelöscht oder einer anderen Serie zugeordnet). Ihr Tisch wird aus den
 * übrigen Partien neu gerechnet, von Hand eingetragene Duelle bleiben. Spätere Tische, die darauf aufbauten,
 * fallen weg (wie beim Zurücknehmen). places: Plätze der übrigen Partien aus dem Verlauf.
 */
export function removeGame(b: Bracket, gameId: string, places: (id: string) => { playerId: string; place: number }[] | undefined, uid: () => string): { bracket: Bracket; lost: Match[]; games: string[] } {
  const m = matchOfGame(b, gameId); if (!m) return { bracket: b, lost: [], games: [] };
  const lost = resetLoses(b, m.id), games = lost.flatMap(gamesOf);
  let out = resetMatch(b, m.id);
  // Übrige Partien in ihrer Reihenfolge wieder zählen, Duelle von Hand wieder eintragen
  for (const g of m.games.filter(x => x !== gameId)) { const pl = places(g); if (pl) out = recordGame(out, m.id, g, pl, uid); }
  (m.pairs ?? []).forEach((p, k) => { if (!p.game && p.w !== undefined) out = setPairResult(out, m.id, k, p.w, uid); });
  return { bracket: out, lost, games };
}

/** Duell einer Gruppe von Hand eintragen: Sieger oder null für Unentschieden; nur offene Paarungen */
export function setPairResult(b: Bracket, matchId: string, k: number, w: string | null, uid: () => string): Bracket {
  const m0 = findMatch(b, matchId), p = m0?.pairs?.[k];
  if (!m0 || !p || m0.winners || pairDone(p) || (w !== null && w !== p.a && w !== p.b)) return b;
  const wins = { ...m0.wins }; if (w) wins[w] = (wins[w] ?? 0) + 1;
  const pairs = m0.pairs!.map((x, i) => (i === k ? { ...x, w } : x));
  const m = { ...m0, wins, pairs, winners: null as string[] | null };
  if (pairs.every(pairDone)) m.winners = groupTable(m).slice(0, advanceOf(b, m0));
  return setRound(b, matchId, m, uid);
}

/** Sieger von Hand eintragen (wenn ohne App gespielt wurde); leer nimmt die Entscheidung zurück, solange die nächste Runde noch offen ist */
export function setWinners(b: Bracket, matchId: string, winners: string[], uid: () => string): Bracket {
  const m0 = findMatch(b, matchId); if (!m0) return b;
  if (m0.winners && dependents(b, matchId).length) return b;   // schon weitergespielt
  const need = advanceOf(b, m0), w = winners.filter(id => m0.players.includes(id)).slice(0, need);
  return setRound(b, matchId, { ...m0, winners: w.length === need ? w : null }, uid);
}

function setRound(b: Bracket, matchId: string, m: Match, uid: () => string): Bracket {
  const rounds = b.rounds.map(r => ({ matches: r.matches.map(x => (x.id === matchId ? m : x)) }));
  return advanceRounds({ ...b, rounds }, uid);
}

/** Wie viele aus n Spielern die nächste Runde erreichen: Tische reihum gleich groß, an jedem kommen höchstens alle bis auf einen weiter */
function nextCount(b: Bracket, n: number): number {
  if (b.size === 2) return Math.ceil(n / 2);
  const t = Math.ceil(n / b.size), small = Math.floor(n / t), big = n % t;
  const at = (len: number) => Math.max(1, Math.min(b.advance, len - 1));
  const next = big * at(small + 1) + (t - big) * at(small);
  return next < n ? next : n - 1;
}

/** Name einer Runde vom Ende her: Finale, Halbfinale, Viertelfinale, Achtelfinale, sonst „Runde n“ */
export function roundName(b: Bracket, i: number, players: number): string {
  if (b.groups) {
    if (i === 0) return tr('Gruppenphase', 'Group stage');
    i--; players = qualifiers(b);
  }
  // Wie viele Runden es insgesamt geben wird, ergibt sich aus Spielerzahl, Tischgröße und Weiterkommenden
  let n = players, total = 1;
  while (n > b.size) { n = nextCount(b, n); total++; if (total > 20) break; }
  const fromEnd = total - 1 - i;
  if (b.size === 2) return [tr('Finale', 'Final'), tr('Halbfinale', 'Semifinal'), tr('Viertelfinale', 'Quarterfinal'), tr('Achtelfinale', 'Round of 16')][fromEnd] ?? tr(`Runde ${i + 1}`, `Round ${i + 1}`);
  return fromEnd === 0 ? tr('Finaltisch', 'Final table') : tr(`Runde ${i + 1}`, `Round ${i + 1}`);
}

/** Erwartete Spielerzahl je Runde (für leere Plätze im Baum): bis einer übrig ist */
export function plannedRounds(b: Bracket, players: number): number[] {
  if (b.groups) { const q = qualifiers(b); return q > 1 ? [players, ...plannedRounds({ ...b, groups: undefined }, q)] : [players]; }
  const out = [players]; let n = players;
  while (n > 1 && out.length < 20) {
    n = n <= b.size ? 1 : nextCount(b, n);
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
 * Best of und Partien je Gruppe sofort, für alle offenen Tische. Offene Tische, die danach schon entschieden sind, werden entschieden.
 */
export function reconfigure(b0: Bracket, p: BracketPatch, uid: () => string): Bracket {
  const size = Math.min(8, Math.max(2, p.size ?? b0.size));
  const advance = size === 2 ? 1 : Math.min(Math.max(1, p.advance ?? b0.advance), size - 1);
  const groups = b0.groups ? { ...b0.groups, games: Math.max(1, p.groupGames ?? b0.groups.games), advance: Math.max(1, p.groupAdvance ?? b0.groups.advance) } : undefined;
  const b: Bracket = { ...b0, size, advance, bestOf: p.bestOf ?? b0.bestOf, ...(groups ? { groups } : {}) };
  const rounds = b.rounds.map(r => ({ matches: r.matches.map(m => {
    if (m.winners) return m;
    if (m.group) return (m.pairs ? m.pairs.every(pairDone) : m.games.length >= b.groups!.games) ? { ...m, winners: groupTable(m).slice(0, advanceOf(b, m)) } : m;
    if (m.players.length === 2) { const w = m.players.find(id => (m.wins[id] ?? 0) >= winsNeeded(b)); return w ? { ...m, winners: [w] } : m; }
    return m;
  }) }));
  return advanceRounds({ ...b, rounds }, uid);
}

/** Wurden alle entschiedenen Tische mit Partien in der App gespielt (sonst sind nur Sieger bekannt) */
export const playedInApp = (b: Bracket) => b.rounds.flatMap(r => r.matches).filter(m => m.winners && !m.bye).every(m => m.games.length > 0);
/**
 * Auszeichnungen aus dem Turnierbaum, auch wenn nur Sieger eingetragen sind:
 * meiste gewonnene Tische, Außenseiter (Siege gegen besser Gesetzte), Glückspilz (die meisten Freilose).
 */
export function bracketAwards(b: Bracket): Award[] {
  const seed: Record<string, number> = {};
  b.rounds[0].matches.flatMap(m => m.players).forEach((id, i) => { seed[id] = i; });
  const won: Record<string, number> = {}, upset: Record<string, number> = {}, byes: Record<string, number> = {};
  for (const m of b.rounds.flatMap(r => r.matches)) {
    if (m.bye) { for (const id of m.players) byes[id] = (byes[id] ?? 0) + 1; continue; }
    if (!m.winners || m.group || m.players.length < 2) continue;
    const losers = m.players.filter(id => !m.winners!.includes(id));
    for (const id of m.winners) {
      won[id] = (won[id] ?? 0) + 1;
      if (losers.some(x => (seed[x] ?? 0) < (seed[id] ?? 0))) upset[id] = (upset[id] ?? 0) + 1;
    }
  }
  const top = (c: Record<string, number>) => { const v = Math.max(0, ...Object.values(c)); return { v, who: Object.keys(c).filter(id => c[id] === v) }; };
  const out: Award[] = [];
  const w = top(won), u = top(upset), y = top(byes);
  if (w.v >= 1) out.push({ key: 'siege', label: tr('Meiste Siege', 'Most wins'), n: w.v, unit: '', who: w.who });
  if (u.v >= 1) out.push({ key: 'aussen', label: tr('Außenseiter', 'Underdog'), n: u.v, unit: u.v === 1 ? tr('Sieg gegen Favoriten', 'win over a favourite') : tr('Siege gegen Favoriten', 'wins over favourites'), who: u.who });
  if (y.v >= 1 && y.who.length < Object.keys(seed).length) out.push({ key: 'glueck', label: tr('Glückspilz', 'Lucky one'), n: y.v, unit: y.v === 1 ? tr('Freilos', 'bye') : tr('Freilose', 'byes'), who: y.who });
  return out;
}

/** Turniere einer Person: Platz, Teilnehmerzahl, ob fertig, gewonnene Tische (auch von Hand eingetragene) */
export interface TournamentLine { eventId: string; place: number; of: number; done: boolean; champ: boolean; won: number; played: number }
export function tournamentLines(evs: { id: string; bracket?: Bracket | null; deletedAt?: string | null }[], pid: string): TournamentLine[] {
  const out: TournamentLine[] = [];
  for (const e of evs) {
    const b = e.bracket; if (!b || e.deletedAt) continue;
    // Im Team zählt der Platz des Teams für jedes Mitglied
    const id = entrantOf(b, pid);
    const st = standings(b), me = st.find(x => x.playerId === id); if (!me) continue;
    const ms = b.rounds.flatMap(r => r.matches).filter(m => m.winners && !m.bye && !m.group && m.players.includes(id) && m.players.length > 1);
    const done = finished(b);
    out.push({ eventId: e.id, place: me.place, of: st.length, done, champ: done && champion(b) === id, won: ms.filter(m => m.winners!.includes(id)).length, played: ms.length });
  }
  return out;
}
