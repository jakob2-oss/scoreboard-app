import { shown } from './i18n';
import Dexie, { type Table } from 'dexie';
import type { Entry, Game, GameEvent, Player, Result, Round, Tally, Template } from './model/types';
import type { HistGame } from './game/stats';
import type { GameState } from './game/engine';

/** Lokale Datenbank auf dem Gerät (IndexedDB). Tabellen entsprechen docs/DATENMODELL.md. */
export class PzDb extends Dexie {
  players!: Table<Player, string>;
  games!: Table<Game, string>;
  rounds!: Table<Round, string>;
  entries!: Table<Entry, string>;
  templates!: Table<Template, string>;
  results!: Table<Result, string>;
  events!: Table<GameEvent, string>;
  tallies!: Table<Tally, string>;
  constructor(name = 'punktezettel') {
    super(name);
    this.version(1).stores({
      players: 'id, name, updatedAt',
      games: 'id, status, updatedAt',
      rounds: 'id, gameId, updatedAt',
      entries: 'id, gameId, roundId, playerId, updatedAt'
    });
    // v2: eigene Vorlagen (freie Spiele)
    this.version(2).stores({ templates: 'key, updatedAt, lastUsedAt' });
    // v3: Endergebnisse abgeschlossener Partien (Platz und Endpunktzahl je Spieler)
    this.version(3).stores({ results: 'id, gameId, playerId' });
    // v4: Serien und Spieleabende
    this.version(4).stores({ events: 'id, updatedAt' });
    // v5: Strichlisten zwischen zwei Personen
    this.version(5).stores({ tallies: 'id, updatedAt' });
  }
}

/** Sicherung aller Daten als Datei */
export interface Backup { app: 'punktezettel'; version: 1; exportedAt: string; tables: Record<string, Record<string, unknown>[]> }

/** Sicherung aus dem Dateitext lesen: duldet BOM, Leerraum und Text um das JSON herum.
 *  Leere Datei (z. B. noch nicht aus iCloud geladen) wirft 'leer', alles andere ohne Sicherung 'keine'. */
export function parseBackup(text: string): Backup {
  const t = text.replace(/^\uFEFF/, '').trim();
  if (!t) throw new Error('leer');
  const a = t.indexOf('{'), z = t.lastIndexOf('}');
  let b: unknown;
  try { b = JSON.parse(a >= 0 && z > a ? t.slice(a, z + 1) : t); } catch { throw new Error('keine'); }
  if (!b || typeof b !== 'object' || (b as Backup).app !== 'punktezettel' || !(b as Backup).tables) throw new Error('keine');
  return b as Backup;
}
const TABLES = ['players', 'games', 'rounds', 'entries', 'templates', 'results', 'events', 'tallies'] as const;

export interface Repo {
  exportAll(): Promise<Backup>;
  /** Sicherung einlesen: zusammenführen, bei gleicher ID gewinnt der neuere Stand. Liefert die Zahl übernommener Einträge. */
  importAll(b: Backup): Promise<number>;
  loadPlayers(): Promise<Player[]>;
  /** Gelöschte Spieler (nur für Namen im Verlauf) */
  loadDeletedPlayers(): Promise<Player[]>;
  savePlayer(p: Player): Promise<void>;
  loadRunningGame(): Promise<GameState | null>;
  /** Alle laufenden Partien, zuletzt geänderte zuerst */
  loadRunningGames(): Promise<GameState[]>;
  /** Fertige Partien ohne Endergebnis (von einem anderen Gerät empfangen), samt Runden und Eingaben */
  loadUnsettled?(): Promise<GameState[]>;
  /** Fertige Partie samt geltender Ergebnisse (zum Nachrechnen, wenn sie vom Server vollständiger ankommt) */
  loadFinished?(gameId: string): Promise<{ state: GameState; results: Result[] } | null>;
  /** Ergebnisse einer Partie ersetzen: alte als gelöscht markieren, neue speichern */
  replaceResults?(gameId: string, results: Result[], at: string): Promise<void>;
  loadTemplates(): Promise<Template[]>;
  saveResults(r: Result[]): Promise<void>;
  /** Abgeschlossene Partien mit Ergebnissen, neueste zuerst */
  /** Abgeschlossene Partien; mit deleted: nur die gelöschten (Papierkorb), zuletzt gelöschte zuerst */
  loadHistory(deleted?: boolean): Promise<HistGame[]>;
  saveTemplate(t: Template): Promise<void>;
  /** Schlüssel gelöschter eigener Vorlagen (damit sie beim Beenden nicht neu entstehen) */
  loadDeletedTemplateKeys(): Promise<string[]>;
  saveGame(s: GameState): Promise<void>;
  loadEvents(): Promise<GameEvent[]>;
  saveEvent(e: GameEvent): Promise<void>;
  /** Abgeschlossene Partie einer Serie zuordnen (null löst sie) */
  setGameEvent(gameId: string, eventId: string | null, at: string, alsoIn?: string[]): Promise<void>;
  /** Abgeschlossene Partie löschen (als gelöscht markiert, samt Ergebnissen) */
  deleteGame(gameId: string, at: string): Promise<void>;
  /** Gelöschte Partie zurückholen, samt der mit ihr gelöschten Ergebnisse */
  restoreGame?(gameId: string, at: string): Promise<void>;
  /** Zwei Spieler zu einem: alle Verweise auf drop zeigen danach auf keep, drop ist gelöscht */
  mergePlayers?(dropId: string, keepId: string, at: string): Promise<void>;
  /** Strichlisten (ohne gelöschte) */
  loadTallies?(): Promise<Tally[]>;
  /** Kennzahlen älterer Ergebnisse nachberechnen (fehlt die aktuelle Version). Liefert die Zahl geänderter Partien. */
  /** Leere Zeilen für den Kniffel-Bonus aus beendeten Partien entfernen; liefert die Zahl geänderter Partien */
  dropEmptyExtras?(find: (s: GameState) => string[]): Promise<number>;
  refreshExtras?(compute: (s: GameState) => Record<string, Record<string, number | boolean>>, version: number): Promise<number>;
  saveTally?(t: Tally): Promise<void>;
}

export function createRepo(db: PzDb): Repo {
  /** Partie samt Runden, Eingaben und Spielern */
  const stateOf = async (game: Game): Promise<GameState> => {
    const [rounds, entries, players] = await Promise.all([
      db.rounds.where('gameId').equals(game.id).toArray(),
      db.entries.where('gameId').equals(game.id).toArray(),
      db.players.bulkGet(game.seats.map(s => s.playerId))
    ]);
    // Teampartie: Teams sind keine gespeicherten Spieler, sie stehen in der Partie selbst
    const seated = game.teams?.length
      ? game.teams.map(x => ({ id: x.id, name: x.name, color: x.color, createdAt: game.createdAt, updatedAt: game.updatedAt }))
      : players.filter((p): p is Player => !!p);
    return { game, rounds, entries, players: seated };
  };
  return {
    async exportAll() {
      const tables: Backup['tables'] = {};
      for (const t of TABLES) tables[t] = (await db.table(t).toArray()) as Record<string, unknown>[];
      return { app: 'punktezettel', version: 1, exportedAt: new Date().toISOString(), tables };
    },
    async importAll(b) {
      if (!b || b.app !== 'punktezettel' || !b.tables) throw new Error('Keine Sicherung');
      let n = 0;
      await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
        for (const t of TABLES) {
          const rows = Array.isArray(b.tables[t]) ? b.tables[t] : [];
          const pk = t === 'templates' ? 'key' : 'id';
          for (const row of rows) {
            const id = row[pk]; if (typeof id !== 'string') continue;
            const old = await db.table(t).get(id) as Record<string, unknown> | undefined;
            if (!old || String(row.updatedAt ?? '') > String(old.updatedAt ?? '')) { await db.table(t).put(row); n++; }
          }
        }
      });
      return n;
    },
    async loadPlayers() {
      return (await db.players.toArray()).filter(p => !p.deletedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async savePlayer(p) { await db.players.put(p); },
    async loadDeletedPlayers() { return (await db.players.toArray()).filter(p => !!p.deletedAt); },
    /** Eigene Vorlagen, zuletzt gespielte zuerst */
    async loadTemplates() {
      const key = (t: Template) => t.lastUsedAt || t.createdAt || '';
      return (await db.templates.toArray()).filter(t => !t.deletedAt).sort((a, b) => key(b).localeCompare(key(a)));
    },
    async saveTemplate(t) { await db.templates.put(t); },
    async loadDeletedTemplateKeys() { return (await db.templates.toArray()).filter(t => t.deletedAt).map(t => t.key); },
    async saveResults(r) { await db.results.bulkPut(r); },
    async loadHistory(deleted = false) {
      const games = (await db.games.where('status').equals('finished').toArray()).filter(g => !!g.deletedAt === deleted);
      const [results, events] = await Promise.all([db.results.toArray(), db.events.toArray()]);
      const live = new Map(events.filter(e => !e.deletedAt).map(e => [e.id, e.name]));
      return games.map(g => {
        // Serien der Partie, nur bestehende; die erste ist die Hauptserie
        const evs = [...new Set([g.eventId, ...(g.alsoIn ?? [])].filter((x): x is string => !!x && live.has(x)))];
        return {
        id: g.id, key: g.rules.key, name: shown(g.rules.name), finishedAt: g.finishedAt || g.updatedAt,
        eventId: evs[0] ?? null,
        ...(evs.length > 1 ? { alsoIn: evs.slice(1) } : {}),
        ...(g.matchId ? { matchId: g.matchId } : {}),
        occasion: (evs[0] && live.get(evs[0])) || g.place || null,
        ...(deleted ? { deletedAt: g.deletedAt } : {}),
        results: results.filter(r => r.gameId === g.id && (deleted ? r.deletedAt === g.deletedAt : !r.deletedAt)).sort((a, b) => a.place - b.place)
          .map(r => ({ playerId: r.playerId, total: r.total, place: r.place, extra: r.extra }))
        };
      }).filter(h => h.results.length).sort((a, b) => deleted ? String(b.deletedAt).localeCompare(String(a.deletedAt)) : b.finishedAt.localeCompare(a.finishedAt));
    },
    async loadEvents() { return (await db.events.toArray()).filter(e => !e.deletedAt); },
    async loadTallies() { return (await db.tallies.toArray()).filter(t => !t.deletedAt).sort((x, y) => y.updatedAt.localeCompare(x.updatedAt)); },
    async saveTally(t) { await db.tallies.put(t); },
    async saveEvent(e) { await db.events.put(e); },
    async deleteGame(gameId, at) {
      await db.transaction('rw', db.games, db.results, async () => {
        await db.games.update(gameId, { deletedAt: at, updatedAt: at });
        await db.results.where('gameId').equals(gameId).modify({ deletedAt: at, updatedAt: at });
      });
    },
    async restoreGame(gameId, at) {
      await db.transaction('rw', db.games, db.results, async () => {
        const g = await db.games.get(gameId); if (!g?.deletedAt) return;
        await db.results.where('gameId').equals(gameId).filter(r => r.deletedAt === g.deletedAt).modify({ deletedAt: null, updatedAt: at });
        await db.games.update(gameId, { deletedAt: null, updatedAt: at });
      });
    },
    async mergePlayers(dropId, keepId, at) {
      const [drop, keep] = await Promise.all([db.players.get(dropId), db.players.get(keepId)]);
      if (!drop || !keep) return;
      const aliases = [...new Set([...(keep.aliases ?? []), dropId, ...(drop.aliases ?? [])])];
      await db.players.bulkPut([{ ...drop, self: undefined, deletedAt: at, updatedAt: at, mergedIntoId: keepId },
        { ...keep, aliases, photo: keep.photo ?? drop.photo ?? null, updatedAt: at }]);
      const { mergeDuplicates } = await import('./sync/backup');
      await mergeDuplicates(db, at);
    },
    async setGameEvent(gameId, eventId, at, alsoIn = []) { await db.games.update(gameId, { eventId, alsoIn: eventId ? alsoIn.filter(x => x !== eventId) : [], updatedAt: at }); },
    async loadUnsettled() {
      const done = (await db.games.where('status').equals('finished').toArray()).filter(g => !g.deletedAt);
      const has = new Set((await db.results.toArray()).filter(r => !r.deletedAt).map(r => r.gameId));
      return Promise.all(done.filter(g => !has.has(g.id)).map(stateOf));
    },
    async loadFinished(gameId) {
      const g = await db.games.get(gameId);
      if (!g || g.status !== 'finished' || g.deletedAt) return null;
      const results = (await db.results.where('gameId').equals(gameId).toArray()).filter(r => !r.deletedAt);
      return { state: await stateOf(g), results };
    },
    async replaceResults(gameId, results, at) {
      await db.transaction('rw', db.results, async () => {
        const old = (await db.results.where('gameId').equals(gameId).toArray()).filter(r => !r.deletedAt);
        await db.results.bulkPut([...old.map(r => ({ ...r, deletedAt: at, updatedAt: at })), ...results.map(r => ({ ...r, updatedAt: at }))]);
      });
    },
    async loadRunningGames() {
      const running = (await db.games.where('status').equals('running').toArray())
        .filter(g => !g.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return Promise.all(running.map(stateOf));
    },
    async dropEmptyExtras(find) {
      const games = (await db.games.where('status').equals('finished').toArray()).filter(g => !g.deletedAt && g.rules.scoring === 'categories');
      const t = new Date().toISOString();
      let n = 0;
      for (const game of games) {
        const ids = find(await stateOf(game));
        if (!ids.length) continue;
        const rounds = await db.rounds.bulkGet(ids);
        await db.rounds.bulkPut(rounds.filter((r): r is Round => !!r).map(r => ({ ...r, deletedAt: t, updatedAt: t })));
        n++;
      }
      return n;
    },
    async refreshExtras(compute, version) {
      const games = (await db.games.where('status').equals('finished').toArray()).filter(g => !g.deletedAt);
      const results = (await db.results.toArray()).filter(r => !r.deletedAt);
      let n = 0;
      for (const game of games) {
        const mine = results.filter(r => r.gameId === game.id);
        if (!mine.length || mine.every(r => r.extra?.v === version)) continue;
        try {
          const [rounds, entries, players] = await Promise.all([
            db.rounds.where('gameId').equals(game.id).toArray(),
            db.entries.where('gameId').equals(game.id).toArray(),
            db.players.bulkGet(game.seats.map(s => s.playerId))
          ]);
          const seated = game.teams?.length
            ? game.teams.map(x => ({ id: x.id, name: x.name, color: x.color, createdAt: game.createdAt, updatedAt: game.updatedAt }))
            : players.filter((p): p is Player => !!p);
          const ex = compute({ game, rounds, entries, players: seated });
          const seatOf = (pid: string) => game.teams?.find(x => x.members.includes(pid))?.id ?? pid;
          // Neuer Zeitstempel, damit die Kontosicherung die nachgerechneten Ergebnisse mitnimmt
          const t = new Date().toISOString();
          const next = mine.map(r => { const e = ex[seatOf(r.playerId)]; return e ? { ...r, extra: { ...(r.extra ?? {}), ...e, ...(game.teams?.length ? { team: 1 } : {}) }, updatedAt: t } : r; });
          await db.results.bulkPut(next); n++;
        } catch { /* Partie bleibt wie sie ist */ }
      }
      return n;
    },
    async loadRunningGame() { return (await this.loadRunningGames())[0] ?? null; },
    /** Speichert den kompletten Stand einer Partie. Gelöschtes bleibt als Markierung erhalten. */
    async saveGame(s) {
      // Spieler werden separat gespeichert (savePlayer), damit eine Partie sie nie überschreibt.
      await db.transaction('rw', db.games, db.rounds, db.entries, async () => {
        await db.games.put(s.game);
        await db.rounds.bulkPut(s.rounds);
        await db.entries.bulkPut(s.entries);
      });
    }
  };
}

let repo: Repo | null = null;
/** Beispiel-Modus (localStorage 'oinano.community' = 'demo'): eigene Datenbank, die echten Daten bleiben unberührt */
export const demoDb = () => { try { return globalThis.localStorage?.getItem('oinano.community') === 'demo'; } catch { return false; } };
/** Gemeinsame Instanz für die App. Fehler (z. B. gesperrter Speicher) meldet der Store als Hinweis. */
export function appRepo(): Repo {
  if (!repo) repo = createRepo(new PzDb(demoDb() ? 'oinano-beispiel' : 'punktezettel'));
  return repo;
}
