import type { Category, Entry, EntryValues, Game, Player, Round } from '../model/types';

/** Umrechnung zwischen lokaler Partie (src/model/types.ts) und den Server-Tabellen games, seats, entries
 *  (supabase/migrations/001_gemeinsam.sql). Reine Funktionen, keine Datenbank. */

type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Feste UUID aus Teilen (FNV-1a, 4 × 32 Bit). Gleiche Teile ergeben auf jedem Gerät dieselbe ID. */
export function uuidFrom(...parts: string[]): string {
  const s = parts.join('\u0000');
  const h = [0x811c9dc5, 0x01000193 ^ 0x5bd1e995, 0x27d4eb2f, 0x165667b1].map((seed, k) => {
    let x = seed >>> 0;
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i) + k; x = Math.imul(x, 0x01000193) >>> 0; }
    return x.toString(16).padStart(8, '0');
  }).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${(8 + (parseInt(h[16], 16) & 3)).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
/** Lokale ID als UUID für den Server (ältere Geräte erzeugten teils andere IDs). */
export const toUuid = (id: string) => UUID.test(id) ? id.toLowerCase() : uuidFrom('id', id);
export const seatIdOf = (gameId: string, playerId: string) => uuidFrom('seat', toUuid(gameId), playerId);
export const roundIdOf = (gameId: string, index: number) => uuidFrom('round', gameId, String(index));

export interface RemoteGame { game: Row; seats: Row[]; entries: Row[] }

/** Der ganze Zettel einer Live-Partie in einem Stück (in games.settings.sheet). Wer einträgt, schickt ihn bei jeder
 *  Änderung neu; alle anderen spiegeln ihn genau. Kommt ganz an oder gar nicht, einzelne Felder können nichts blockieren.
 *  rev zählt hoch, by ist das sendende Gerät. Zelle: Eintrag-ID, Platz-ID, Runde (Nummer, -1 ohne Runde), Kategorie, Werte. */
export interface Sheet {
  v: 1; rev: number; by: string;
  rounds: { i: number; cat?: Category }[];
  cells: [string, string, number, string, EntryValues][];
}
export const isSheet = (x: unknown): x is Sheet =>
  !!x && typeof x === 'object' && (x as Sheet).v === 1 && Array.isArray((x as Sheet).rounds) && Array.isArray((x as Sheet).cells);

/** Ein Feld nur einmal (Platz, Runde, Feld), der neueste Wert gewinnt: der Server nimmt jedes Feld nur einmal an */
function newestPerSlot(entries: Entry[], roundIndex: Map<string, number>, none: number): Entry[] {
  const slot = (e: Entry) => `${e.playerId}|${e.roundId ? (roundIndex.get(e.roundId) ?? none) : none}|${e.categoryKey ?? ''}`;
  const newest = new Map<string, Entry>();
  for (const e of entries) if (!e.deletedAt) { const k = slot(e), o = newest.get(k); if (!o || e.updatedAt > o.updatedAt) newest.set(k, e); }
  return [...newest.values()];
}

export function sheetOf(g: Game, rounds: Round[], entries: Entry[], rev: number, by: string): Sheet {
  const live = rounds.filter(r => !r.deletedAt).sort((a, b) => a.index - b.index);
  const roundIndex = new Map(live.map(r => [r.id, r.index]));
  const seat = (pid: string) => g.seatIds?.[pid] ?? seatIdOf(g.id, pid);
  // Einträge in gelöschten Runden zählen nicht
  const kept = entries.filter(e => !e.roundId || roundIndex.has(e.roundId));
  return {
    v: 1, rev, by,
    rounds: live.map(r => (r.cat ? { i: r.index, cat: r.cat } : { i: r.index })),
    cells: newestPerSlot(kept, roundIndex, -1).map(e => [toUuid(e.id), seat(e.playerId), e.roundId ? roundIndex.get(e.roundId)! : -1, e.categoryKey ?? '', e.values])
  };
}

/** Lokale Partie zum Server. `userOf` liefert das Konto eines Spielers (Freund oder ich), sonst null. */
export function gameToRemote(g: Game, rounds: Round[], entries: Entry[], players: Player[],
  userOf: (p: Player) => string | null, seriesId: string | null = null, sheet: Sheet | null = null): RemoteGame {
  const gid = toUuid(g.id);
  // Aus der Serie genommen: series_id bleibt, damit die Leitung die Partie weiter sieht und den Vermerk bekommt
  const left = !!g.leftFrom;
  const byId = new Map(players.map(p => [p.id, p]));
  const roundIndex = new Map(rounds.map(r => [r.id, r.index]));
  const game: Row = {
    id: gid, game_key: g.rules.key, title: g.rules.name, series_id: left ? g.leftFrom : seriesId,
    // left: aus ihrer Serie genommen (von wer eingetragen hat). Die Partie behält ihre series_id, damit die Leitung es sieht.
    settings: { rules: g.rules, teams: g.teams ?? null, matchId: g.matchId ?? null, place: g.place ?? null, ...(g.own ? { own: true } : {}), ...(sheet ? { sheet } : {}), ...(left ? { left: true } : {}) },
    status: g.status === 'finished' ? 'finished' : 'running',
    started_at: g.startedAt, finished_at: g.finishedAt ?? null, updated_at: g.updatedAt
  };
  const seats: Row[] = g.seats.map(s => {
    const p = byId.get(s.playerId);
    return { id: g.seatIds?.[s.playerId] ?? seatIdOf(g.id, s.playerId), game_id: gid, position: s.seat, name: (p?.name ?? '?').slice(0, 40),
      color: p?.color ?? null, user_id: p ? userOf(p) : null, updated_at: g.updatedAt };
  });
  // Einträge zu gelöschten oder fehlenden Runden zählen nirgends. Früher landeten sie in Runde 0 und blockierten
  // dort den echten Eintrag (ein Feld je Platz und Runde), samt dem ganzen Paket in der Warteschlange.
  const rows: Row[] = newestPerSlot(entries.filter(e => !e.roundId || roundIndex.has(e.roundId)), roundIndex, 0).map(e => ({
    id: toUuid(e.id), game_id: gid, seat_id: g.seatIds?.[e.playerId] ?? seatIdOf(g.id, e.playerId),
    round: e.roundId ? (roundIndex.get(e.roundId) ?? 0) : 0, field: e.categoryKey ?? '',
    value: e.values, updated_at: e.updatedAt
  }));
  return { game, seats, entries: rows };
}

export interface LocalGame { game: Game; rounds: Round[]; entries: Entry[]; seatPlayers: { seatId: string; name: string; color: string | null; userId: string | null }[] }

/** Partie vom Server ins lokale Format. `playerFor` ordnet einen Platz einem lokalen Spieler zu
 *  (Freund, ich oder lokaler Spieler „Von Lena“) und liefert dessen ID. */
export function remoteToGame(r: RemoteGame, playerFor: (seat: Row) => string): LocalGame {
  const g = r.game; const gid = String(g.id);
  const settings = (g.settings ?? {}) as { rules: Game['rules']; teams?: Game['teams']; matchId?: string | null; place?: string | null; left?: boolean; own?: boolean };
  const seats = [...r.seats].sort((a, b) => Number(a.position) - Number(b.position));
  const playerOfSeat = new Map(seats.map(s => [String(s.id), playerFor(s)]));
  const rounds = new Map<number, Round>();
  const entries: Entry[] = r.entries.map(e => {
    const idx = Number(e.round);
    if (!rounds.has(idx)) rounds.set(idx, { id: roundIdOf(gid, idx), gameId: gid, index: idx,
      createdAt: String(e.updated_at), updatedAt: String(e.updated_at) });
    return { id: String(e.id), gameId: gid, roundId: roundIdOf(gid, idx), categoryKey: e.field ? String(e.field) : null,
      playerId: playerOfSeat.get(String(e.seat_id)) ?? String(e.seat_id), values: e.value as EntryValues,
      updatedBy: (e.updated_by as string) ?? null, createdAt: String(e.updated_at), updatedAt: String(e.updated_at) };
  });
  const game: Game = {
    id: gid, rules: settings.rules, status: g.status === 'finished' ? 'finished' : 'running',
    startedAt: String(g.started_at), finishedAt: (g.finished_at as string) ?? null,
    seats: seats.map(s => ({ playerId: playerOfSeat.get(String(s.id))!, seat: Number(s.position) })),
    teams: settings.teams ?? undefined, matchId: settings.matchId ?? null, place: settings.place ?? null, own: settings.own ? true : undefined,
    seatIds: Object.fromEntries(seats.map(s => [playerOfSeat.get(String(s.id))!, String(s.id)])),
    ownerId: (g.owner_id as string | null | undefined) ?? null, scorerId: (g.scorer_id as string | null | undefined) ?? null,
    createdAt: String(g.started_at), updatedAt: String(g.updated_at)
  };
  // Kniffel ohne Zettel (beendete Partie, ältere Version): Kategorie der Zeile aus der Vorlage der Partie.
  // Ohne sie fehlt hier die Zuordnung oben/unten und damit der Bonus.
  const cats = settings.rules?.scoring === 'categories' ? settings.rules.params?.categories ?? [] : [];
  for (const rd of rounds.values()) if (cats[rd.index]) rd.cat = { ...cats[rd.index] };
  return { game, rounds: [...rounds.values()].sort((a, b) => a.index - b.index), entries,
    seatPlayers: seats.map(s => ({ seatId: String(s.id), name: String(s.name), color: (s.color as string) ?? null, userId: (s.user_id as string) ?? null })) };
}
