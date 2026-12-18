/**
 * Partien und Serien übertragen, ohne Server: ein Paket als Datei (*.oinano), verschickt über das Teilen-Menü.
 * Reine Logik ohne Oberfläche und ohne Datenbank: Paket bauen, Empfang planen, Spieler umschreiben.
 *
 * Grundsätze:
 * - Nur beendete Partien, ohne Spielerfotos, damit die Datei klein bleibt. Das Titelbild der Serie reist als fertiger Ausschnitt mit.
 * - IDs bleiben erhalten. Schickt jemand dieselbe Serie noch einmal, kommen nur neue oder geänderte Partien dazu.
 * - Fremde Spieler werden einem eigenen Spieler zugeordnet oder neu angelegt (mit der ID des Absenders).
 *   Die Zuordnung merkt sich der eigene Spieler in `aliases`, beim nächsten Mal ist sie vorgewählt.
 */

export type Row = Record<string, unknown> & { id?: string; updatedAt?: string };
export const SHARE_TABLES = ['players', 'games', 'rounds', 'entries', 'results', 'events', 'templates'] as const;
export type ShareTable = typeof SHARE_TABLES[number];

export interface Packet {
  app: 'oinano'; kind: 'share'; v: 1; sentAt: string;
  /** Anzeige beim Empfang: Name der Serie oder des Spiels */
  title: string;
  /** Gesendete Serie (fehlt bei einer einzelnen Partie) */
  eventId?: string | null;
  tables: Partial<Record<ShareTable, Row[]>>;
}

/** Alles, was zum Bauen eines Pakets gebraucht wird (aus der Datenbank gelesen) */
export interface Source { players: Row[]; games: Row[]; rounds: Row[]; entries: Row[]; results: Row[]; events: Row[]; templates: Row[] }

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const live = (r: Row) => !r.deletedAt;

/** Partien einer Serie (als erste oder weitere Serie) */
const inEvent = (g: Row, id: string) => g.eventId === id || (Array.isArray(g.alsoIn) && (g.alsoIn as string[]).includes(id));

/** Spieler-IDs, auf die eine Partie verweist: Sitzplätze, Teammitglieder, Ergebnisse, Einträge */
function playerIds(games: Row[], results: Row[], entries: Row[]): Set<string> {
  const ids = new Set<string>();
  for (const g of games) {
    const teams = (g.teams as { id: string; members: string[] }[] | undefined) ?? [];
    const teamIds = new Set(teams.map(t => t.id));
    for (const s of (g.seats as { playerId: string }[] | undefined) ?? []) if (!teamIds.has(s.playerId)) ids.add(s.playerId);
    for (const t of teams) t.members.forEach(m => ids.add(m));
  }
  for (const r of results) ids.add(str(r.playerId));
  for (const e of entries) ids.add(str(e.playerId));
  return ids;
}

/**
 * Paket bauen: eine einzelne Partie (gameId) oder eine ganze Serie (eventId) mit allen beendeten Partien.
 * Gelöschte Partien einer Serie gehen nur als Markierung mit, damit das Löschen beim Nachschicken ankommt.
 */
/** Fotos bleiben auf dem Gerät: Spielerfotos und eigene Bilder (auch tief in Regeln und Aussehen) werden geleert; Ausnahme siehe Serie */
const PHOTO_KEYS = new Set(['photo', 'photoSrc', 'photoCrop', 'bannerPhoto', 'bannerSrc', 'bannerCrop']);
function noPhotos<T>(v: T): T {
  if (Array.isArray(v)) return v.map(noPhotos) as T;
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, PHOTO_KEYS.has(k) ? null : noPhotos(x)])) as T;
}

export function buildPacket(src: Source, pick: { gameId?: string; eventId?: string }, now: string): Packet | null {
  const ev = pick.eventId ? src.events.find(e => e.id === pick.eventId && live(e)) : undefined;
  if (pick.eventId && !ev) return null;
  const all = src.games.filter(g => g.status === 'finished' && (pick.gameId ? g.id === pick.gameId : inEvent(g, pick.eventId!)));
  const games = all.filter(live);
  if (!games.length && !ev) return null;
  const gone = all.filter(g => !live(g)).map(g => ({ id: g.id, status: g.status, deletedAt: g.deletedAt, updatedAt: g.updatedAt, createdAt: g.createdAt, rules: g.rules, startedAt: g.startedAt, seats: [] }));
  const ids = new Set(games.map(g => g.id));
  const rounds = src.rounds.filter(r => ids.has(str(r.gameId)) && live(r));
  const entries = src.entries.filter(e => ids.has(str(e.gameId)) && live(e));
  const results = src.results.filter(r => ids.has(str(r.gameId)) && live(r));
  const pids = playerIds(games, results, entries);
  // Liga und Turnier verweisen ebenfalls auf Spieler
  if (ev) JSON.stringify([ev.league, ev.bracket]).replace(/"([0-9a-z-]{8,})"/gi, (m, id) => { if (src.players.some(p => p.id === id)) pids.add(id); return m; });
  const players = src.players.filter(p => pids.has(str(p.id))).map(p => ({ id: p.id, name: p.name, color: p.color, createdAt: p.createdAt, updatedAt: p.updatedAt }));
  // eigene Spiele: Vorlage mitschicken, damit das Spiel beim Empfänger einen Namen und ein Bild hat
  const keys = new Set(games.map(g => str((g.rules as Row | undefined)?.key)));
  const templates = src.templates.filter(t => keys.has(str(t.key)) && live(t)).map(t => noPhotos({ ...t, lastUsedAt: null }));
  // Das Titelbild der Serie reist mit (nur der fertige Ausschnitt, nicht das Original)
  const event = ev ? [{ ...noPhotos({ ...ev }), bannerPhoto: ev.bannerPhoto ?? null }] : [];
  const title = ev ? str(ev.name) : str((games[0].rules as Row | undefined)?.name) || 'Partie';
  return {
    app: 'oinano', kind: 'share', v: 1, sentAt: now, title, eventId: ev ? str(ev.id) : null,
    tables: { players, games: [...games, ...gone].map(noPhotos), rounds, entries, results, events: event, templates }
  };
}

/** Prüft, ob ein eingelesenes Objekt ein Paket ist */
export function isPacket(x: unknown): x is Packet {
  const p = x as Packet;
  return !!p && p.app === 'oinano' && p.kind === 'share' && p.v === 1 && !!p.tables && typeof p.title === 'string';
}

export interface LocalPlayer { id: string; name: string; aliases?: string[] | null; deletedAt?: string | null }
export interface Guess { remote: { id: string; name: string; color: string }; games: number; match: string | null }
export interface Plan {
  title: string; isEvent: boolean;
  /** Partien im Paket (ohne gelöschte), davon hier noch nicht vorhandene (fresh) und vorhandene, die sich geändert haben (changed) */
  games: number; fresh: number; changed: number;
  /** Serie gibt es hier noch nicht (oder älter) */
  eventNew: boolean;
  players: Guess[];
}

const norm = (s: string) => s.trim().toLocaleLowerCase('de');

/**
 * Empfang planen: Spieler zuordnen (gleiche ID, früher gemerkte Zuordnung, gleicher Name) und zählen, was neu ist.
 * localGames: vorhandene Partien mit updatedAt, um Neues von Bekanntem zu trennen.
 */
export function planImport(p: Packet, players: LocalPlayer[], localGames: { id: string; updatedAt: string; deletedAt?: string | null }[], localEvents: { id: string; updatedAt: string; deletedAt?: string | null }[] = []): Plan {
  const games = (p.tables.games ?? []).filter(live);
  const results = p.tables.results ?? [];
  // hier gelöschte Partien zählen als neu: wer sie noch einmal einliest, will sie zurück
  const known = new Map(localGames.filter(g => !g.deletedAt).map(g => [g.id, g.updatedAt]));
  // Neu ist nur, was hier fehlt; eine bekannte Partie mit neuerem Stand (z. B. anderer Serie) wird nur aktualisiert
  const fresh = games.filter(g => !known.has(str(g.id))).length;
  const changed = games.filter(g => { const t = known.get(str(g.id)); return !!t && str(g.updatedAt) > t; }).length;
  const mine = players.filter(x => !x.deletedAt);
  const taken = new Set<string>();
  const guesses = (p.tables.players ?? []).map(r => {
    const id = str(r.id), name = str(r.name);
    const byId = mine.find(x => x.id === id) ?? mine.find(x => x.aliases?.includes(id));
    const byName = byId ?? mine.find(x => norm(x.name) === norm(name) && !taken.has(x.id));
    const match = byName?.id ?? null;
    if (match) taken.add(match);
    return { remote: { id, name, color: str(r.color) }, games: new Set(results.filter(x => x.playerId === id).map(x => x.gameId)).size, match };
  }).sort((a, b) => b.games - a.games || a.remote.name.localeCompare(b.remote.name));
  const ev = (p.tables.events ?? []).find(e => e.id === p.eventId), local = localEvents.find(e => e.id === p.eventId);
  const eventNew = !!ev && (!local || !!local.deletedAt || str(ev.updatedAt) > local.updatedAt);
  return { title: p.title, isEvent: !!p.eventId, games: games.length, fresh, changed, eventNew, players: guesses };
}

/** Ersetzt jede Zeichenkette, die eine fremde Spieler-ID ist, durch die eigene (auch in Liga und Turnier) */
function remap<T>(v: T, map: Map<string, string>): T {
  if (typeof v === 'string') return (map.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map(x => remap(x, map)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remap(x, map)])) as T;
  return v;
}

/**
 * Zeilen zum Speichern: Spieler-IDs umgeschrieben. match[remoteId] = eigene ID oder null (neu anlegen).
 * Neue Spieler behalten die ID des Absenders; zugeordnete bekommen die fremde ID als Alias dazu.
 */
export function applyImport(p: Packet, match: Record<string, string | null>, players: (LocalPlayer & Row)[], now: string, gone: { games?: string[]; events?: string[] } = {}): Record<ShareTable, Row[]> {
  const map = new Map(Object.entries(match).filter((e): e is [string, string] => !!e[1] && e[0] !== e[1]));
  // Hier gelöschte Partien und Serien kommen zurück: frischer Zeitstempel, damit das Einlesen die Löschung überschreibt
  const deadGames = new Set(gone.games ?? []), deadEvents = new Set(gone.events ?? []);
  const revive = (t: ShareTable, r: Row): Row => {
    const hit = t === 'games' ? deadGames.has(str(r.id)) && live(r) : t === 'events' ? deadEvents.has(str(r.id)) : ['rounds', 'entries', 'results'].includes(t) && deadGames.has(str(r.gameId));
    return hit ? { ...r, updatedAt: now } : r;
  };
  const out = {} as Record<ShareTable, Row[]>;
  for (const t of SHARE_TABLES) out[t] = t === 'players' ? [] : (p.tables[t] ?? []).map(r => revive(t, remap(r, map)));
  for (const r of p.tables.players ?? []) {
    const id = str(r.id), to = match[id];
    if (!to) { out.players.push({ id, name: r.name, color: r.color, createdAt: r.createdAt ?? now, updatedAt: now }); continue; }
    const own = players.find(x => x.id === to);
    if (own && to !== id && !own.aliases?.includes(id)) out.players.push({ ...own, aliases: [...(own.aliases ?? []), id], updatedAt: now });
  }
  return out;
}

/** Dateiname für das Paket: Titel ohne Sonderzeichen */
export const packetName = (title: string) => `${title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'Oina-no'}.oinano`;
