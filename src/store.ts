import { plural, shown, tr } from './i18n';
import { useMemo, useSyncExternalStore } from 'react';
import type { Category, End, GameEvent, PhotoCrop, Player, Result, Tally, Template } from './model/types';
import { haptic } from './lib/device';
import { singleHidden, entryMode, setEntryMode, playerPages, setPlayerPages, quipLevel, type EntryMode, type QuipLevel } from './lib/modes';
import { quip, type QuipEvent } from './game/quips';
import { roundIdOf, toUuid } from './sync/map';
import { closedRows, isQxFull, qxFehl, qxSettle, qxTap } from './game/qwixx';
import { addFixture, dropFixtureGame, pickFixtureGame, leaguePlaces, leagueTable, migrateEvent, moveFixture, planDone, recordFixture, removeFixture, roundRobin, setFixture, setTwice, swapFixture, type League } from './game/league';
import { champion, entrantOf, correctWinners, createBracket, findMatch, finished, matchOfGame, reconfigure, recordGame, removeGame, resetImpact, resetMatch, setPairResult, setWinners, swapPlayers, type Bracket, type BracketOpts, type BracketPatch } from './game/bracket';
import { addMark, createTally, joinTally, leaveTally, noteLast, noteMark, removeMark, renameTally, settle, undoMark } from './game/tally';
import { eventsOf, inEvent, type HistGame, type SeriesSort, type TimeFilter } from './game/stats';
import { configOf, copyAsOwn, defaultFreeConfig, makeFreeTemplate, updateFreeTemplate, type FreeConfig } from './game/templates';
import { realClock, type Clock } from './lib/id';
import { gameDef } from './game/games';
import { EXTRA_VERSION, resultExtras } from './game/extras';
import { applyImport, buildPacket, isPacket, planImport, type Packet, type Plan, type Source } from './game/share';
import { PLAYER_COLORS, pastel } from './lib/color';
import {
  isRanks, isExtraCat, needsPages, rankIn, setOrder, setEnd, isDoubled, forbiddenBid, restScores, enderOf, skatScores, SKAT_GAMES, dealScores, bockLeft, dealerOf, sendOut, chicLoss, blockEntry, catChoices, gebotOf, zeroWins, bidTurn, isTable, isLives, loseLife, fire, giveTokens, schockOut, returnTokens, tokenState, lifeState, moveSeat, createTeamGame, membersOf, playsIn, isTeamGame, isNoteField, setNotes, bidPhase, fieldsOf, hasFields, isSplit, fieldLabel, restOf, addRound, addCategory, emptyExtras, isCats, phaseIn, hasPhases, removeCategory, setPhase, anyScore, ranking, createGame, isResultOnly, sheetOf, fieldOf, inputOrder, isBids, setField, defaultRef, finish, liveRounds, nextStep, restore, roundFull, roundNumber, scoreOf, seated, setScore, setWin,
  type BidField, type GameState, type RoundRef
} from './game/engine';
import { parseBackup, type Repo } from './db';

/**
 * Turnier fertig gespielt: es endet von selbst und steht unter „Frühere“. Wird ein Ergebnis zurückgenommen,
 * läuft es wieder. Serien ohne Baum bleiben, wie sie sind.
 */
export function tournamentState<E extends { kind?: string; bracket?: Bracket | null; active?: boolean; endedAt?: string | null; deletedAt?: string | null }>(e: E, t: string, reopen = true): E {
  if (e.kind !== 'turnier' || !e.bracket || e.deletedAt) return e;
  const done = finished(e.bracket);
  if (done && (e.active || !e.endedAt)) return { ...e, active: false, endedAt: e.endedAt ?? t };
  if (reopen && !done && !e.active && e.endedAt) return { ...e, active: true, endedAt: null };
  return e;
}

/** Was eine Seite ausmacht (für Zurück) */
const NAV_KEYS = ['screen', 'detail', 'front', 'profile', 'editPlayer', 'series', 'tally', 'histTab', 'editKey', 'setupTemplate', 'setupEditing', 'template'] as const;
type View = Pick<AppState, typeof NAV_KEYS[number]>;
const viewOf = (s: View): View => ({ screen: s.screen, detail: s.detail, front: s.front, profile: s.profile, editPlayer: s.editPlayer, series: s.series, tally: s.tally, histTab: s.histTab,
  editKey: s.editKey, setupTemplate: s.setupTemplate, setupEditing: s.setupEditing, template: s.template });
const sigOf = (s: View) => JSON.stringify([s.screen, s.detail, s.front, s.profile?.id, s.editPlayer, s.series?.id, s.tally, s.histTab, s.editKey, s.setupEditing,
  s.screen === 'gamepage' || s.screen === 'players' ? s.template?.key : null]);
/** Startseite und Reiter: hier beginnt der Weg neu */
const ROOTS: string[] = ['home', 'history', 'events', 'people'];
/** Browser-Verlauf und Wischgeste hören hier mit (src/lib/backnav.ts) */
const navEvent = (kind: 'push' | 'pop') => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('oina:nav', { detail: kind })); };

export type Screen = 'home' | 'history' | 'events' | 'people' | 'profile' | 'playerEdit' | 'setup' | 'gamepage' | 'players' | 'game' | 'series' | 'tally';

/** Filter und Vergleich auf der Profilseite */
export interface ProfileView { id: string; time: TimeFilter; key: string | null; vs: string[] }

/** Aktive Eingabe: Ziel (Runde × Spieler) und der Text im Ziffernblock. */
/** base/typed: nach einer Plus-Schnelltaste tippt man einen weiteren Summanden (+50 +20, dann 3 ergibt 73) */
export interface Edit { ref: RoundRef; playerId: string; buf: string; fresh: boolean; dirty: boolean; field?: BidField; base?: number; typed?: string }

export interface AppState {
  ready: boolean;
  screen: Screen;
  players: Player[];
  template: Template | null;
  /** Neue Vorlage aus dem freien Spiel, die beim Start gespeichert werden soll */
  pendingSave: boolean;
  templates: Template[];
  setup: FreeConfig;
  selected: string[];
  game: GameState | null;
  undo: GameState[];
  /** -1 = Überblick, sonst Index des Spielers */
  page: number;
  /** Qwixx mit ganzem Zettel: welcher Zettel zu sehen ist */
  qxAt: number;
  /** Live-Partie mit eigenen Zetteln, als Mitspielerin: nur dieser Spieler lässt sich hier eintragen */
  ownOnly: string | null;
  /** Live-Partie mit eigenen Zetteln, wo sie geleitet wird: diese Spieler tragen selbst ein, hier gesperrt */
  othersOwn: string[];
  /** Eigene Zettel, wo die Partie geleitet wird: Plätze von Freunden, die hier übernommen wurden (je Partie) */
  taken: { gameId: string; pids: string[] } | null;
  /** Gesperrten Platz angetippt: fragen, ob er hier eingetragen wird */
  takeAsk: string | null;
  edit: Edit | null;
  pad: boolean;
  sheet: 'menu' | 'result' | 'cats' | 'notes' | 'ranks' | 'winner' | 'tokens' | 'tricks' | 'catpick' | 'bidder' | 'ender' | 'deal' | 'skat' | 'rest' | 'xsheet' | 'catturn' | 'seats' | 'take' | null;
  /** Tisch-Modus: Wer bekommt Deckel (Schocken), Feuer-Auswahl aktiv (Schwimmen) */
  tokenTo: string | null;
  fireMode: boolean;
  /** Chic: nächstes Antippen schickt raus bzw. heißt „Chic aus dem Rohr“ */
  chicMode: 'out' | 'loss' | null;
  /** Rang-Spiele: Runde, die gerade verteilt wird */
  rankRef: RoundRef | null;
  /** Wizard im Block: Runde, deren Ansagen gerade unten in der Leiste eingetragen werden */
  bidBar: string | null;
  toast: { text: string; n: number; otter?: boolean } | null;
  history: HistGame[];
  /** Lokal gelöschte Partien, die in ihrer Serie weiter zählen (nur für Serienansichten) */
  kept: HistGame[];
  profile: ProfileView | null;
  /** Spieler auf der Bearbeiten-Seite */
  editPlayer: string | null;
  /** Geöffnete Partie im Verlauf */
  detail: string | null;
  /** Geöffnete Titelseite: Tag des Abends (eveningOf) */
  front: string | null;
  /** Serien und Spieleabende */
  events: GameEvent[];
  /** Strichlisten zwischen zwei Personen; tally: die geöffnete */
  tallies: Tally[];
  tally: string | null;
  /** Spielerseiten zum Wischen statt Eingabe direkt im Zettel */
  pages: boolean;
  /** Turnier: Tisch, für den die nächste gestartete Partie zählt */
  /** teams: Turnier mit Teams, die Teams dieses Tisches */
  pendingMatch: { eventId: string; matchId?: string | null; teams?: import('./game/bracket').BracketTeam[] } | null;
  /** Verlauf: Partien oder Serien */
  histTab: 'games' | 'series';
  /** Geöffnete Serie und ihre Sortierung */
  series: { id: string; sort: SeriesSort } | null;
  /** Eigenes Spiel, das gerade bearbeitet wird */
  editKey: string | null;
  /** Einrichtung als eigene Vorlage (statt Freies Spiel) */
  setupTemplate: boolean;
  /** Eigenes Spiel wird gerade bearbeitet (statt angesehen) */
  setupEditing: boolean;
  /** Gelöschte eigene Spiele */
  goneKeys: string[];
  /** Kniffel: Feld wurde aus dem Überblick geöffnet, danach dorthin zurück */
  fromOverview: boolean;
  /** Gelöschte Spieler: nur für Namen im Verlauf */
  formerPlayers: Player[];
  /** Freunde des angemeldeten Kontos (nur sie sind gesperrt; Freunde eines früheren Kontos lassen sich bearbeiten und löschen) */
  friendIds: string[];
  /** Weitere laufende Partien (geparkt), zuletzt geänderte zuerst */
  parked: GameState[];
  /** Teams bilden: an, Team je gewähltem Spieler (Index) und Anzahl Teams */
  teamMode: boolean;
  teamOf: Record<string, number>;
  teamCount: number;
  /** Lieblingsspiele (Schlüssel), stehen oben auf der Startseite */
  favs: string[];
  /** Empfangene Partien oder Serie: Vorschau und Zuordnung der Spieler, bis übernommen oder verworfen */
  incoming: { packet: Packet; plan: Plan } | null;
}

const initial: AppState = {
  tokenTo: null, fireMode: false, chicMode: null, incoming: null, tallies: [], tally: null, pages: false, pendingMatch: null, favs: [], bidBar: null,
  ready: false, screen: 'home', editPlayer: null, players: [], template: null, pendingSave: false, templates: [], setup: defaultFreeConfig(), selected: [], game: null, undo: [],
  page: -1, qxAt: 0, ownOnly: null, othersOwn: [], taken: null, takeAsk: null, edit: null, pad: false, sheet: null, toast: null, history: [], kept: [], profile: null, detail: null, front: null,
  events: [], histTab: 'games', series: null, editKey: null, setupTemplate: false, setupEditing: false, goneKeys: [], fromOverview: false, parked: [], teamMode: false, teamOf: {}, teamCount: 2, rankRef: null, formerPlayers: [], friendIds: []
};

/** Kleine Einstellungen (letzte Spielerauswahl), austauschbar für Tests. */
export interface Prefs { getLast(): string[]; setLast(ids: string[]): void; getFavs?(): string[]; setFavs?(keys: string[]): void;
  /** Eingabe je Spiel; ohne: einfache Eingabe */
  getMode?(key: string): EntryMode; setMode?(key: string, mode: EntryMode): void;
  /** Wie frech der Otter kommentiert; ohne: brav */
  getQuip?(): QuipLevel; getPages?(): boolean; setPages?(on: boolean): void;
  /** Einzelseiten ausgeblendet (in der App vorerst immer); ohne: sichtbar, damit der Ablauf testbar bleibt */
  singleHidden?(): boolean }
const LAST_KEY = 'pz:lastPlayers';
export const browserPrefs: Prefs = {
  getLast: () => { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '[]'); } catch { return []; } },
  setLast: ids => { try { localStorage.setItem(LAST_KEY, JSON.stringify(ids)); } catch { /* privater Modus */ } },
  getFavs: () => { try { return JSON.parse(localStorage.getItem('pz:favs') || '[]'); } catch { return []; } },
  setFavs: keys => { try { localStorage.setItem('pz:favs', JSON.stringify(keys)); } catch { /* privater Modus */ } },
  getMode: entryMode, setMode: setEntryMode, getQuip: quipLevel, getPages: playerPages, setPages: setPlayerPages, singleHidden
};

/** Teams sind möglich bei normalen Rundenspielen und Endwertungen (nicht Wizard, Kniffel, Phase 10) */
/** Teams gehen bei jedem Spiel: ein Team sitzt am Tisch wie ein Spieler */
export const canTeam = (_t: Template) => true;

export function createStore(repo: Repo, clock: Clock = realClock, prefs: Prefs = browserPrefs) {
  const readLast = prefs.getLast, writeLast = prefs.setLast;
  const modeOf = (key: string): EntryMode => prefs.getMode?.(key) ?? 'simple';
  let state = initial;
  const listeners = new Set<() => void>();
  // ---------- Zurück: Seiten, von denen man gekommen ist (Zurück-Knopf, Wischgeste, Browser-Zurück)
  let stack: (View & { y?: number })[] = [], restoring = false;
  /** Scrollstand der sichtbaren Seite, damit Zurück an dieselbe Stelle führt */
  const scrollY = () => (typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.screen .scroll')?.scrollTop ?? 0 : 0);
  const restoreY = (y?: number) => {
    if (!y || typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') return;
    // zweimal warten: erst rendert React die Seite, dann stehen die Höhen fest
    requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.querySelector<HTMLElement>('.screen .scroll'); if (el) el.scrollTop = y; }));
  };
  let keptAt = 0;
  /** Eigene Zettel: diesen Spieler trägt jemand anderes auf dem eigenen Handy ein */
  const blocked = (pid: string) => (!!state.ownOnly && pid !== state.ownOnly) || state.othersOwn.includes(pid);
  const set = (patch: Partial<AppState>) => {
    // Eigene Zettel: Eingabe nur für den eigenen Platz, ein anderer Spieler öffnet nichts
    if (patch.edit && blocked(patch.edit.playerId)) {
      // Wo die Partie geleitet wird: fragen, ob der Platz des Freundes hier übernommen wird
      const ask = !state.ownOnly && state.othersOwn.includes(patch.edit.playerId) ? patch.edit.playerId : null;
      patch = { ...patch, edit: null, pad: false, ...(ask ? { sheet: 'take' as const, takeAsk: ask } : patch.sheet ? { sheet: null } : {}) };
    }
    const before = state;
    state = { ...state, ...patch };
    // Verlauf neu: auch die in ihren Serien behaltenen Partien neu laden (gebündelt)
    if ('history' in patch && !('kept' in patch)) {
      const n = ++keptAt;
      void Promise.resolve().then(() => repo.loadHistory(true)).then(l => { if (n === keptAt) set({ kept: named(l.filter(h => h.kept), state.templates) }); }).catch(() => undefined);
    }
    if (!restoring && NAV_KEYS.some(k => k in patch)) track(before);
    listeners.forEach(l => l());
    // Ansicht für ein Neuladen merken (nur in diesem Tab)
    if (patch.screen) { try { sessionStorage.setItem('pz:screen', patch.screen); } catch { /* egal */ } }
  };
  const get = () => state;
  /** Neue Seite: die alte merken. Startseite, Reiter und Partie fangen von vorn an; zurück zur gemerkten Seite nimmt sie vom Stapel. */
  function track(before: AppState) {
    const was = sigOf(before), now = sigOf(state); if (was === now) return;
    const root = state.screen === 'game' || (ROOTS.includes(state.screen) && !state.detail && !state.front && state.screen !== before.screen);
    if (root) { stack = []; return; }
    if (stack.length && sigOf(stack[stack.length - 1]) === now) { stack.pop(); navEvent('pop'); return; }
    stack.push({ ...viewOf(before), y: scrollY() }); if (stack.length > 40) stack.shift();
    navEvent('push');
  }
  /** Gemerkte Seite gibt es noch (Partie läuft, Spieler, Serie, Strichliste, Partie im Verlauf nicht gelöscht) */
  const usable = (v: View) => (v.screen !== 'game' || !!state.game)
    && (!v.profile || [...state.players, ...state.formerPlayers].some(p => p.id === v.profile!.id))
    && (!v.editPlayer || state.players.some(p => p.id === v.editPlayer))
    && (!v.series || state.events.some(e => e.id === v.series!.id)) && (!v.tally || state.tallies.some(t => t.id === v.tally))
    && (!v.detail || state.history.some(h => h.id === v.detail)) && (!v.editKey || state.templates.some(t => t.key === v.editKey));
  let toastN = 0;
  const toast = (text: string) => set({ toast: { text, n: ++toastN } });
  /** Otter-Spruch zu einem Moment; brav: die sachliche Meldung (oder nichts) */
  const say = (e: QuipEvent, name: string, plain: string | null) => {
    const level = prefs.getQuip?.() ?? 'brav';
    if (level === 'brav') { if (plain) toast(plain); return; }
    set({ toast: { text: quip(e, level, name), n: ++toastN, otter: true } });
  };
  /** Besonderer Moment, wenn eine Runde voll ist: Rommé raus (0), Skyjo doppelt */
  const roundMoment = (g: GameState, ref: string): { e: QuipEvent; name: string } | null => {
    if (!roundFull(g, ref)) return null;
    const ps = seated(g);
    const dbl = g.game.rules.params?.ender ? ps.find(p => isDoubled(g, ref, p.id)) : undefined;
    if (dbl) return { e: 'skyjoDouble', name: dbl.name };
    const zero = zeroWins(g) ? ps.find(p => scoreOf(g, ref, p.id) === 0) : undefined;
    return zero ? { e: 'roundZero', name: zero.name } : null;
  };

  /** Spiele mit Feldern je Runde oder Rollen brauchen die Spielerseiten immer */
  const pagesOn = (g: GameState) => !prefs.singleHidden?.() && (state.pages || needsPages(g));
  const names = (l: string[]) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + tr(' und ', ' and ') + l[l.length - 1]);
  /** Turnier, zu dem eine Partie gehört (über ihren Tisch) */
  // Turnier- oder Ligapartie: die Serie, zu der ihr Tisch oder ihr Duell gehört
  /** Endergebnis je Spieler: Platz, Punkte und Kennzahlen (Teampartie: jedes Mitglied bekommt die seines Teams) */
  const resultsOf = (f: GameState, rk: ReturnType<typeof ranking>, t: string): Result[] => {
    const ex = resultExtras(f);
    return rk.flatMap(x => {
      const extra: Result['extra'] = ex[x.player.id];
      return membersOf(f, x.player.id).map(pid => ({ id: clock.uid(), createdAt: t, updatedAt: t, gameId: f.game.id, playerId: pid, total: x.total, place: x.place, ...(extra ? { extra: { ...extra, ...(isTeamGame(f) ? { team: 1 } : {}) } } : isTeamGame(f) ? { extra: { team: 1 } } : {}) }));
    });
  };
  const tournamentOf = (g: GameState | null) => (g?.game.matchId ? state.events.find(e => (e.bracket && findMatch(e.bracket, g.game.matchId!)) || e.league?.schedule?.some(f => f.id === g.game.matchId))?.id ?? null : null);
  const persist = (g: GameState) => {
    repo.saveGame(g).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
  };

  /** Vorlage speichern und in der Liste nach vorn holen */
  /** Namen eigener Spiele im Verlauf aktuell halten (die Partie selbst behält ihre eingefrorenen Regeln) */
  const named = (h: HistGame[], tpls: Template[]) => h.map(x => { const t = tpls.find(y => y.key === x.key); return t && t.name !== x.name ? { ...x, name: t.name } : x; });
  const saveTemplate = (t: Template) => {
    const templates = [t, ...state.templates.filter(x => x.key !== t.key)];
    set({ templates, pendingSave: false, history: named(state.history, templates) });
    repo.saveTemplate(t).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
  };

  const numOf = (buf: string): number | null => (buf === '' || buf === '-' ? null : parseInt(buf, 10));
  const valueAt = (g: GameState, ref: RoundRef, playerId: string) => (ref === 'new' ? null : scoreOf(g, ref, playerId));
  const makeEdit = (g: GameState, ref: RoundRef, playerId: string, field?: BidField): Edit => {
    if (isNoteField(field)) {
      const v = ref === 'new' ? null : fieldOf(g, ref, playerId, field!);
      return { ref, playerId, field, buf: v === null ? '' : String(v), fresh: v !== null, dirty: false };
    }
    const fs = fieldsOf(g);
    if (fs && ref === 'new') return { ref, playerId, field: fs[0].key, buf: '', fresh: false, dirty: false };
    if (fs && ref !== 'new') {
      const f = field || (fieldOf(g, ref, playerId, fs[0].key) === null ? fs[0].key : fs[1].key);
      const v = fieldOf(g, ref, playerId, f);
      return { ref, playerId, field: f, buf: v === null ? '' : String(v), fresh: v !== null, dirty: false };
    }
    const v = valueAt(g, ref, playerId);
    return { ref, playerId, buf: v === null ? '' : String(v), fresh: v !== null, dirty: false };
  };

  /** Ziffernblock-Text übernehmen: sofort speichern, ein Rückgängig-Schritt pro Feld. */
  const writeBuf = (edit: Edit) => {
    const g = state.game; if (!g) return;
    const value = numOf(edit.buf);
    if (edit.ref === 'new' && value === null) { set({ edit }); return; }
    if (edit.field) {
      // Neue Runde entsteht erst mit dem ersten Wert
      const base = edit.ref === 'new' ? addRound(g, clock) : { state: g, roundId: edit.ref };
      let ng = setField(base.state, base.roundId, edit.playerId, edit.field, value, clock);
      // Binokel: wer von Hand nachträgt, hebt „abgegangen“ oder „verfehlt“ wieder auf
      if (!isNoteField(edit.field) && fieldOf(ng, base.roundId, edit.playerId, 'res') !== null) ng = setField(ng, base.roundId, edit.playerId, 'res', null, clock);
      const stored = fieldOf(ng, base.roundId, edit.playerId, edit.field);
      set({ game: ng, undo: edit.dirty ? state.undo : [...state.undo.slice(-99), g], edit: { ...edit, ref: base.roundId, dirty: true, buf: stored === null ? edit.buf : String(stored) } });
      persist(ng); return;
    }
    const undo = edit.dirty ? state.undo : [...state.undo.slice(-99), g];
    const r = setScore(g, edit.ref, edit.playerId, value, clock);
    const next: Edit = { ...edit, dirty: true, ref: r.roundId ?? edit.ref };
    set({ game: r.state, undo, edit: next });
    persist(r.state);
  };

  const smallestTeam = (sel: string[]) => {
    const n = Array.from({ length: state.teamCount }, (_, k) => sel.filter(id => state.teamOf[id] === k).length);
    return n.indexOf(Math.min(...n));
  };

  const actions = {
    /** Eine Seite zurück, dorthin, woher man gekommen ist; sonst `fallback` (der feste Weg zurück) */
    goBack(fallback?: () => void): boolean {
      while (stack.length) {
        const { y, ...v } = stack.pop()!; if (!usable(v)) continue;
        restoring = true; set({ ...v, pad: false, sheet: null }); restoring = false;
        restoreY(y);
        navEvent('pop'); return true;
      }
      fallback?.(); return false;
    },
    canGoBack() { return stack.some(usable); },
    async init() {
      try {
        const [loaded, running, templates, hist0, ev0] = await Promise.all([repo.loadPlayers(), repo.loadRunningGames(), repo.loadTemplates(), repo.loadHistory(), repo.loadEvents()]);
        const goneKeys = await repo.loadDeletedTemplateKeys();
        const formerPlayers = await repo.loadDeletedPlayers();
        // Frühere Freitext-Anlässe einmalig zu Serien machen
        // Alte Ligen sind jetzt Serien (mit Spielplan, wenn sie einen hatten)
        const events = ev0.map(e => { const m = tournamentState(migrateEvent(e), e.updatedAt, false); if (m !== e) repo.saveEvent(m).catch(() => undefined); return m; }); let history = hist0;
        const loose = [...new Set(hist0.filter(h => h.occasion && !h.eventId).map(h => h.occasion!))];
        if (loose.length) {
          const t = clock.now();
          for (const name of loose) {
            const e = events.find(x => x.name === name) ?? { id: clock.uid(), name, createdAt: t, updatedAt: t };
            if (!events.includes(e)) { events.push(e); await repo.saveEvent(e); }
          }
          history = hist0.map(h => {
            if (!h.occasion || h.eventId) return h;
            const e = events.find(x => x.name === h.occasion)!;
            repo.setGameEvent(h.id, e.id, t).catch(() => undefined);
            return { ...h, eventId: e.id };
          });
        }
        // Ältere, kräftige Spielerfarben einmalig auf Pastell umstellen
        const players = loaded.map(p => (pastel(p.color) === p.color ? p : { ...p, color: pastel(p.color), updatedAt: clock.now() }));
        players.forEach((p, i) => { if (p !== loaded[i]) repo.savePlayer(p).catch(() => undefined); });
        const soft = (x: GameState) => ({ ...x, players: x.players.map(p => ({ ...p, color: pastel(p.color) })) });
        const [g = null, ...parked] = running.map(soft);
        const tallies = (await repo.loadTallies?.()) ?? [];
        // Nach einem Update mitten in einer Partie gleich wieder in die Partie (main.tsx setzt die Marke vor dem Neuladen)
        let back = false; try { back = sessionStorage.getItem('pz:resumeGame') === '1'; sessionStorage.removeItem('pz:resumeGame'); } catch { /* egal */ }
        set({ ready: true, players, game: g, parked, templates, history: named(history, templates), events, goneKeys, formerPlayers, tallies, favs: prefs.getFavs?.() ?? [], pages: prefs.getPages?.() ?? false, ...(back && g ? { screen: 'game' as const } : {}) });
        // Kennzahlen älterer Partien (für Auszeichnungen) einmalig nachrechnen
        // Leere Zeilen für den Kniffel-Bonus aus früheren Partien weg (Bonus ist inzwischen nur noch auf Wunsch dabei)
        // Einträge ohne Runde (früherer Abgleichfehler) wieder in ihre Zeile, dann das Endergebnis neu rechnen
        Promise.resolve(repo.rehomeOrphans?.(roundIdOf)).then(ids => (ids?.length ? actions.settleRemote() : 0)).catch(() => 0)
          .then(() => repo.dropEmptyExtras?.(emptyExtras)).catch(() => 0).then(() => repo.refreshExtras?.(resultExtras, EXTRA_VERSION)).then(async n => { if (n) set({ history: named(await repo.loadHistory(), state.templates) }); }).catch(() => undefined);
      } catch {
        set({ ready: true });
        toast(tr('Gerätespeicher nicht verfügbar, Daten gehen beim Schließen verloren', 'Device storage unavailable, data will be lost when closing'));
      }
    },
    /** Sicherung als Text (JSON) */
    async exportData(): Promise<string> { return JSON.stringify(await repo.exportAll()); },
    /** Paket zum Senden: eine Partie oder eine Serie mit allen beendeten Partien */
    async packet(pick: { gameId?: string; eventId?: string }): Promise<Packet | null> {
      const t = (await repo.exportAll()).tables as unknown as Source;
      return buildPacket(t, pick, clock.now());
    },
    /** Empfangene Datei: Vorschau mit Zuordnung der Spieler öffnen */
    async receive(text: string): Promise<boolean> {
      let data: unknown; try { data = JSON.parse(text); } catch { return false; }
      if (!isPacket(data)) return false;
      const all = (await repo.exportAll()).tables;
      const games = (all.games ?? []) as { id: string; updatedAt: string; deletedAt?: string | null }[], events = (all.events ?? []) as { id: string; updatedAt: string }[];
      set({ incoming: { packet: data, plan: planImport(data, state.players, games, events) } });
      return true;
    },
    dropIncoming() { set({ incoming: null }); },
    /** Empfangenes übernehmen: match[fremde ID] = eigener Spieler oder null (neu anlegen) */
    async acceptIncoming(match: Record<string, string | null>) {
      const inc = state.incoming; if (!inc) return;
      const all = (await repo.exportAll()).tables as Record<string, { id: string; deletedAt?: string | null }[]>;
      const dead = (t: string) => (all[t] ?? []).filter(r => r.deletedAt).map(r => r.id);
      const rows = applyImport(inc.packet, match, state.players as never, clock.now(), { games: dead('games'), events: dead('events') });
      await repo.importAll({ app: 'punktezettel', version: 1, exportedAt: clock.now(), tables: rows as never });
      set({ incoming: null });
      await actions.init();
      const n = inc.plan.fresh;
      if (inc.plan.eventNew) toast(n ? tr(`Serie mit ${plural(n, 'neuen Partie', 'neuen Partien', 'new game', 'new games')} übernommen`, `Series added with ${plural(n, 'new game', 'new games', 'new game', 'new games')}`) : tr('Serie übernommen', 'Series added'));
      else toast(n ? plural(n, 'Partie übernommen', 'Partien übernommen', 'game added', 'games added') : inc.plan.changed ? plural(inc.plan.changed, 'Partie aktualisiert', 'Partien aktualisiert', 'game updated', 'games updated') : tr('Nichts Neues dabei', 'Nothing new'));
      const ev = inc.packet.eventId;
      if (ev && state.events.some(e => e.id === ev && !e.deletedAt)) actions.openSeries(ev);
    },
    /** Sicherung einlesen und neu laden */
    async importData(text: string) {
      if (await actions.receive(text)) return;
      try {
        const n = await repo.importAll(parseBackup(text));
        await actions.init();
        toast(n ? tr(`${n} Einträge übernommen`, `${n} entries restored`) : tr('Nichts Neues in der Sicherung', 'Nothing new in the backup'));
      } catch (e) {
        toast((e as Error)?.message === 'leer'
          ? tr('Die Datei ist leer, bitte noch einmal wählen', 'The file is empty, please choose it again')
          : tr('Diese Datei ist keine Sicherung', 'This file is not a backup'));
      }
    },
    goHome() { set({ screen: 'home', pad: false, sheet: null, edit: null, editKey: null }); },
    /** Aus der Partie zurück: Turnier-Partien führen zu ihrem Turnier, alle anderen zum Start */
    leaveGame() {
      const id = tournamentOf(state.game);
      // die Partie bleibt nicht auf dem Zurück-Stapel, sonst führt Zurück im Turnier wieder in die Partie
      if (id) { set({ screen: 'series', series: { id, sort: 'perf' }, detail: null, pad: false, sheet: null, edit: null, editKey: null }); stack = stack.filter(v => v.screen !== 'game'); }
      else actions.goHome();
    },

    // ---------- Freies Spiel einrichten
    /** Freies Spiel (Einmal-Partie) oder eigene Vorlage erstellen */
    openSetup(asTemplate = false, mode: 'rounds' | 'result' = 'rounds') { set({ setup: { ...defaultFreeConfig(), save: asTemplate, mode }, screen: 'setup', editKey: null, setupTemplate: asTemplate }); },
    /** Eigenes Spiel öffnen: Einstellungen ansehen, ändern, löschen oder spielen */
    editTemplate(t: Template) {
      const known = new Set(state.players.map(p => p.id));
      set({ setup: configOf(t), screen: 'setup', editKey: t.key, setupTemplate: true, setupEditing: false, template: t, pendingSave: false, selected: readLast().filter(id => known.has(id)) });
    },
    setSetupEditing(on: boolean) { set({ setupEditing: on }); },
    /** Festes Spiel anpassen: als eigenes Spiel kopieren und gleich bearbeiten (das Original bleibt) */
    customizeGame(t: Template) {
      const c = copyAsOwn(t, clock);
      saveTemplate(c);
      actions.editTemplate(c);
      set({ setupEditing: true });
      toast(tr('Als eigenes Spiel gespeichert', 'Saved as your own game'));
    },
    /** Neue eigene Vorlage speichern, ohne gleich zu spielen; danach ihre Seite */
    saveNewTemplate() {
      const t = makeFreeTemplate(state.setup, clock);
      saveTemplate(t);
      actions.editTemplate(t);
      // Der Editor des neuen Spiels ist erledigt: zurück führt dorthin, woher man ihn geöffnet hat
      stack = stack.filter(v => !(v.screen === 'setup' && !v.editKey));
      toast(tr('Gespeichert', 'Saved'));
    },
    /** Änderungen am eigenen Spiel speichern; laufende und beendete Partien behalten ihre Regeln */
    saveSetup(): Template | null {
      const old = state.templates.find(t => t.key === state.editKey); if (!old) return null;
      const t = updateFreeTemplate(old, state.setup, clock);
      if (t !== old) saveTemplate(t);
      return t;
    },
    saveSetupHome() { const t = actions.saveSetup(); if (t) { actions.editTemplate(t); toast(tr('Gespeichert', 'Saved')); } },
    /** Eigenes Spiel löschen: nur als gelöscht markiert, Verlauf und Statistik bleiben */
    deleteTemplate(key: string) {
      const old = state.templates.find(t => t.key === key); if (!old) return;
      const t = clock.now(), gone = { ...old, updatedAt: t, deletedAt: t };
      set({ templates: state.templates.filter(x => x.key !== key), goneKeys: [...state.goneKeys, key], screen: 'home', editKey: null });
      repo.saveTemplate(gone).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      toast(tr(`${old.name} gelöscht`, `${old.name} deleted`));
    },
    updateSetup(patch: Partial<FreeConfig>) { set({ setup: { ...state.setup, ...patch } }); },
    /** Einstellungen übernehmen und weiter zur Spielerauswahl */
    setupNext() {
      const known = new Set(state.players.map(p => p.id));
      if (state.editKey) {
        const t = actions.saveSetup();
        if (t) { set({ template: t, pendingSave: false, selected: readLast().filter(id => known.has(id)), screen: 'players' }); return; }
      }
      set({ template: makeFreeTemplate(state.setup, clock), pendingSave: state.setup.save, selected: readLast().filter(id => known.has(id)), screen: 'players' });
    },
    playersBack() {
      const t = state.template;
      if (t && !t.custom) { set({ screen: 'gamepage' }); return; }
      if (state.editKey) { set({ screen: 'setup' }); return; }
      set({ screen: state.pendingSave || !state.templates.some(x => x.key === t?.key) ? 'setup' : 'home' });
    },

    // ---------- Spielseite eines festen Spiels (Rommé, Skyjo, …)
    openGame(t: Template) {
      const known = new Set(state.players.map(p => p.id));
      set({ teamMode: false, teamOf: {}, template: structuredClone(t), pendingSave: false, selected: readLast().filter(id => known.has(id)), screen: 'gamepage' });
    },
    setTemplateEnd(end: Template['end']) { if (state.template) set({ template: { ...state.template, end } }); },
    /** Einstellung auf der Spielseite, z. B. bei Schwimmen „nur der Erste schwimmt“ */
    setTemplateParam(key: string, value: unknown) { if (state.template) set({ template: { ...state.template, params: { ...state.template.params, [key]: value } } }); },
    toPlayers() { set({ screen: 'players' }); },

    // ---------- Spieler wählen
    pickTemplate(t: Template) {
      const known = new Set(state.players.map(p => p.id));
      set({ template: t, pendingSave: false, selected: readLast().filter(id => known.has(id)), screen: 'players' });
    },
    /** Teams bilden: an oder aus; Vorschlag über Kreuz (1. und 3. gegen 2. und 4.) */
    setTeamMode(on: boolean) {
      set({ teamMode: on, teamCount: 2, teamOf: on ? Object.fromEntries(state.selected.map((id, i) => [id, i % 2])) : {} });
    },
    /** Spieler ins nächste Team schieben */
    cycleTeam(id: string) { set({ teamOf: { ...state.teamOf, [id]: ((state.teamOf[id] ?? 0) + 1) % state.teamCount } }); },
    /** Team dazu oder weg; die Spieler werden reihum neu verteilt */
    setTeamCount(k: number) {
      const count = Math.max(2, Math.min(k, Math.max(2, state.selected.length)));
      set({ teamCount: count, teamOf: Object.fromEntries(state.selected.map((id, i) => [id, i % count])) });
    },
    addTeam() { actions.setTeamCount(state.teamCount + 1); },
    removeTeam() { actions.setTeamCount(state.teamCount - 1); },
    /** Reihenfolge am Tisch ändern (Drag-and-drop) */
    moveSelected(from: number, to: number) {
      const sel = [...state.selected];
      if (from < 0 || from >= sel.length || to < 0 || to >= sel.length || from === to) return;
      const [x] = sel.splice(from, 1); sel.splice(to, 0, x);
      set({ selected: sel });
    },
    toggleSelect(id: string) {
      const sel = state.selected.includes(id) ? state.selected.filter(x => x !== id) : [...state.selected, id];
      set({ selected: sel, teamOf: state.teamMode && state.teamOf[id] === undefined && sel.includes(id) ? { ...state.teamOf, [id]: smallestTeam(sel) } : state.teamOf });
    },
    /** Spieler anlegen; bei der Spielerwahl gleich auswählen, im Reiter „Spieler“ nur anlegen */
    async addPlayer(rawName: string, select = true): Promise<string | undefined> {
      const name = rawName.trim().slice(0, 18);
      if (!name) return;
      const existing = state.players.find(p => p.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        if (!select) { toast(tr(`${existing.name} gibt es schon`, `${existing.name} already exists`)); return; }
        if (!state.selected.includes(existing.id)) set({ selected: [...state.selected, existing.id] });
        return;
      }
      const t = clock.now();
      const p: Player = { id: clock.uid(), name, color: PLAYER_COLORS[state.players.length % PLAYER_COLORS.length], createdAt: t, updatedAt: t };
      set({ players: [...state.players, p], selected: select ? [...state.selected, p.id] : state.selected });
      if (!select) toast(tr(`${name} angelegt`, `${name} added`));
      repo.savePlayer(p).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      return p.id;
    },
    /** Neue Partie starten. Eine laufende wird geparkt (leere werden verworfen) und bleibt unter „Laufende Partien“. */
    start() {
      const t = state.template; if (!t) return;
      const chosen = state.selected.map(id => state.players.find(p => p.id === id)).filter((p): p is Player => !!p).map(({ photo: _p, self: _s, ...p }) => p);
      // Turnier mit Teams: es treten die Teams des Tisches an, gezählt werden Teams statt Spieler
      const tnTeams = state.pendingMatch?.teams?.map(x => ({ id: x.id, name: x.name, color: x.color, members: chosen.filter(p => x.members.includes(p.id)) })).filter(x => x.members.length) ?? null;
      const seats = tnTeams ? tnTeams.length : chosen.length;
      if (seats < t.players.min || seats > t.players.max) return;
      const running = state.game;
      if (running) {
        // Leer heißt: gar nichts eingetragen (auch kein Haken, keine Notiz)
        if (running.entries.some(e => !e.deletedAt)) set({ parked: [running, ...state.parked], game: null });
        else { const parked = state.parked; actions.discardGame(true); set({ parked }); }
      }
      writeLast(state.selected);
      // Vorlage merken bzw. als zuletzt gespielt markieren
      const known = state.templates.some(x => x.key === t.key);
      if (known || state.pendingSave) saveTemplate({ ...t, lastUsedAt: clock.now(), updatedAt: clock.now() });
      const teams = tnTeams ?? (state.teamMode && canTeam(t)
        ? Array.from({ length: state.teamCount }, (_, k) => ({ members: chosen.filter(p => (state.teamOf[p.id] ?? 0) === k) })).filter(x => x.members.length)
        : null);
      if (teams && teams.length < 2) return;
      // Einmal-Partie ohne gespeicherte Vorlage: Mitspieler übernehmen sie nicht in ihre eigenen Spiele
      const tg = known || state.pendingSave || !t.custom ? t : { ...t, saved: false };
      const g1 = teams ? createTeamGame(tg, teams, clock) : createGame(tg, chosen, clock);
      // Kniffel, Qwixx: in einer Live-Partie führt jede Person ihren eigenen Zettel
      const g0 = !teams && (isCats(g1) || sheetOf(g1)) ? { ...g1, game: { ...g1.game, own: true } } : g1;
      // Turnier: die Partie zählt für den gewählten Tisch
      const pm = state.pendingMatch, g = pm ? { ...g0, game: { ...g0.game, eventId: pm.eventId, ...(pm.matchId ? { matchId: pm.matchId } : {}) } } : g0;
      set({ bidBar: null, game: g, undo: [], screen: 'game', page: -1, qxAt: 0, edit: null, pad: false, sheet: null, pendingMatch: null });
      persist(g);
    },
    /** Partie fortsetzen; ohne ID die aktive, sonst eine geparkte (die aktive wird dafür geparkt) */
    resume(id?: string) {
      if (id && state.game?.game.id !== id) {
        const target = state.parked.find(x => x.game.id === id); if (!target) return;
        const parked = [...(state.game ? [state.game] : []), ...state.parked.filter(x => x !== target)];
        set({ bidBar: null, game: target, parked, undo: [] });
      }
      if (state.game) set({ bidBar: null, screen: 'game', page: -1, qxAt: 0, edit: null, pad: false, sheet: null });
    },

    // ---------- Navigation in der Partie
    /** Seite wechseln; optional mit festem Ziel (Runde), sonst Standardziel des Spielers. */
    goPage(i: number, ref?: RoundRef, field?: BidField) {
      const g = state.game; if (!g) return;
      // Kniffel: nur der Zettel, keine Spielerseiten
      if (i < 0 || isCats(g)) { set({ page: -1, edit: null }); return; }
      const p = seated(g)[i]; if (!p) return;
      // Ohne Spielerseiten: Ziffernblock direkt im Zettel
      if (!pagesOn(g)) { set({ page: -1, pad: true, fromOverview: false, edit: makeEdit(g, ref ?? defaultRef(g, p.id), p.id, field) }); return; }
      // Rang-Spiele: Spielerseite zeigt nur Rollen und Verlauf, Eingabe über die Verteilung
      if (isRanks(g)) { set({ page: i, pad: false, edit: null }); return; }
      set({ page: i, pad: false, fromOverview: false, edit: makeEdit(g, ref ?? defaultRef(g, p.id), p.id, field) });
    },
    selectRef(ref: RoundRef) {
      const g = state.game, e = state.edit; if (!g || !e) return;
      set({ edit: makeEdit(g, ref, e.playerId) });
    },
    /** Wizard: zwischen Ansage und Stichen wechseln */
    selectField(field: BidField) {
      const g = state.game, e = state.edit; if (!g || !e) return;
      set({ edit: makeEdit(g, e.ref, e.playerId, field) });
    },
    // ---------- Rang pro Runde (Arschloch)
    openRanks(ref: RoundRef) { set({ sheet: 'ranks', rankRef: ref, pad: false, edit: null }); },
    /** Spieler in der Reihenfolge des Fertigwerdens antippen; erneutes Antippen nimmt ihn (und alle danach) heraus.
     *  Wer als Letzter übrig bleibt, wird automatisch eingetragen. */
    rankTap(playerId: string) {
      haptic('tap');
      const g = state.game, ref = state.rankRef; if (!g || !ref) return;
      const players = seated(g);
      const cur = ref === 'new' ? [] : players.filter(p => rankIn(g, ref, p.id) !== null).sort((a, b) => rankIn(g, ref, a.id)! - rankIn(g, ref, b.id)!).map(p => p.id);
      let order = cur.includes(playerId) ? cur.slice(0, cur.indexOf(playerId)) : [...cur, playerId];
      if (order.length === players.length - 1) order = [...order, players.find(p => !order.includes(p.id))!.id];
      const r = setOrder(g, ref, order, clock);
      set({ game: r.state, undo: [...state.undo.slice(-99), g], rankRef: r.roundId });
      persist(r.state);
      if (order.length === players.length) { set({ sheet: null, rankRef: null }); toast(tr(`Runde ${roundNumber(r.state, r.roundId)} verteilt`, `Round ${roundNumber(r.state, r.roundId)} ranked`)); }
    },
    /** Nur der Sieger zählt (Uno): alle anderen bekommen 0, dann Punkte des Siegers eingeben */
    pickWinner(playerId: string) {
      haptic('tap');
      const g = state.game, ref = state.rankRef; if (!g || !ref) return;
      let ng = g, id: RoundRef = ref;
      for (const p of seated(g)) {
        if (p.id === playerId) continue;
        const r = setScore(ng, id, p.id, 0, clock); ng = r.state; id = r.roundId ?? id;
      }
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, rankRef: null });
      persist(ng);
      // Uno im Block: nur der Sieger trägt ein, direkt unter dem Block
      if (blockEntry(ng) && modeOf(ng.game.rules.key) === 'block') set({ page: -1, pad: true, edit: makeEdit(ng, id, playerId), fromOverview: true });
      else { actions.goPage(seated(ng).findIndex(p => p.id === playerId), id); set({ fromOverview: true }); }
    },
    /** Skat: alle haben gepasst, die Runde zählt für niemanden */
    passRound() {
      const g = state.game, ref = state.rankRef; if (!g || !ref) return;
      haptic('tap');
      let ng = g, id: RoundRef = ref;
      for (const p of seated(g)) { const r = setScore(ng, id, p.id, 0, clock); ng = r.state; id = r.roundId ?? id; }
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, rankRef: null }); persist(ng);
      toast(tr(`Runde ${roundNumber(ng, id)} eingepasst`, `Round ${roundNumber(ng, id)} passed in`));
    },
    /** Skat aus dem Rechner-Blatt: eingepasst für eine bestimmte Runde */
    passRoundRef(ref: RoundRef) { set({ rankRef: ref }); actions.passRound(); },
    rankReset() {
      const g = state.game, ref = state.rankRef; if (!g || !ref || ref === 'new') return;
      const r = setOrder(g, ref, [], clock);
      set({ game: r.state, undo: [...state.undo.slice(-99), g] }); persist(r.state);
    },
    /** Spiel als Favorit markieren oder wieder lösen */
    toggleFav(key: string) {
      const favs = state.favs.includes(key) ? state.favs.filter(k => k !== key) : [...state.favs, key];
      set({ favs }); prefs.setFavs?.(favs);
      toast(favs.includes(key) ? tr('Bei den Favoriten', 'Added to favorites') : tr('Aus den Favoriten entfernt', 'Removed from favorites'));
    },
    // ---------- Tisch-Modus
    /** Schwimmen: Antippen kostet ein Leben; im Feuer-Modus verlieren alle anderen eins */
    tableTap(playerId: string) {
      haptic('tap');
      const g = state.game; if (!g || !isTable(g)) return;
      if (!isLives(g)) {
        const t = tokenState(g);
        // Chic: erst die Sonderknöpfe, sonst gibt jedes Antippen einen Deckel (aus der Mitte bzw. zurück in die Mitte)
        if (g.game.rules.params?.chic) {
          const mode = state.chicMode;
          if (mode) { set({ tokenTo: playerId, chicMode: null }); actions.tableChic(mode); return; }
          if (t.loser || t.gone[playerId] || (t.phase === 2 && !t.hold[playerId])) return;
          set({ tokenTo: playerId }); actions.tableGive(1); return;
        }
        if (t.loser || t.out[playerId] || (t.mode === 'return' && t.phase === 2 && !t.hold[playerId])) return;
        set({ sheet: 'tokens', tokenTo: playerId, pad: false }); return;
      }
      const fm = state.fireMode, ng = fm ? fire(g, playerId, clock) : loseLife(g, playerId, clock);
      set({ fireMode: false });
      if (ng === g) return;
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
      const p = seated(ng).find(x => x.id === playerId)!, ls = lifeState(ng);
      if (ls.alive.length < 2) return;
      if (fm) toast(tr(`Feuer von ${p.name}`, `Feuer from ${p.name}`));
      else if (ls.swimming[playerId]) toast(tr(`${p.name} schwimmt`, `${p.name} is swimming`));
      else if (ls.out[playerId] !== null) toast(tr(`${p.name} ist raus`, `${p.name} is out`));
    },
    setFireMode(on: boolean) { set({ fireMode: on }); },
    setChicMode(mode: 'out' | 'loss' | null) { set({ chicMode: mode }); },
    /** Chic: der Angetippte schickt sich raus (positiv) oder würfelt Chic aus dem Rohr (verliert sofort) */
    tableChic(kind: 'out' | 'loss') {
      const g = state.game, to = state.tokenTo; if (!g || !to) return;
      const ng = kind === 'out' ? sendOut(g, to, clock) : chicLoss(g, to, clock);
      if (ng === g) return;
      haptic(kind === 'out' ? 'success' : 'tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, tokenTo: null }); persist(ng);
      const p = seated(ng).find(x => x.id === to)!, ts = tokenState(ng);
      if (kind === 'loss') say('chicRohr', p.name, tr(`${p.name} zahlt die Runde`, `${p.name} pays the round`));
      else if (ts.loser) toast(tr(`${p.name} ist raus, ${seated(ng).find(x => x.id === ts.loser)!.name} verliert`, `${p.name} is out, ${seated(ng).find(x => x.id === ts.loser)!.name} loses`));
      else say('rausgeschickt', p.name, tr(`${p.name} hat sich rausgeschickt`, `${p.name} sent themselves out`));
    },
    /** Schocken: n Deckel an den Verlierer, aus der Mitte oder vom Sieger (from) */
    tableGive(n: number | 'schock' | 'all', from: string | null = null, wurf?: string) {
      const g = state.game, to = state.tokenTo; if (!g || !to) return;
      const before = tokenState(g);
      // Chic, zweite Phase: der Angetippte spielt Deckel zurück in die Mitte
      const back = before.mode === 'return' && before.phase === 2;
      const ng = back ? returnTokens(g, to, n === 'all' || n === 'schock' ? before.hold[to] : n, clock, wurf)
        : n === 'schock' || n === 'all' ? schockOut(g, to, clock) : giveTokens(g, to, n, from, clock, false, wurf);
      if (ng === g) return;
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, tokenTo: null }); persist(ng);
      const after = tokenState(ng), players = seated(ng);
      haptic(after.half > before.half ? 'success' : 'tap');
      // Wer hat die Hälfte verloren (bei Chic nicht unbedingt der Angetippte)
      const p = players.find(x => after.halves[x.id] > before.halves[x.id]);
      if (p && n === 'schock' && !after.loser) { say('schockAus', p.name, tr(`${p.name} verliert die Hälfte`, `${p.name} loses the half`)); return; }
      if (p && !after.loser) { toast(after.need === 2 && after.half === 3 ? tr(`${p.name} verliert die Hälfte, jetzt das Finale`, `${p.name} loses the half, now the final`) : tr(`${p.name} verliert die Hälfte`, `${p.name} loses the half`)); return; }
      if (after.mode !== 'return' || after.loser) return;
      const gone = players.filter(x => after.out[x.id] && !before.out[x.id]).map(x => x.name);
      if (before.phase === 1 && after.phase === 2) toast(gone.length ? tr(`Mitte leer, ${names(gone)} ${gone.length > 1 ? 'sind' : 'ist'} raus`, `Middle empty, ${names(gone)} ${gone.length > 1 ? 'are' : 'is'} out`) : tr('Mitte leer', 'Middle empty'));
      else if (gone.length) toast(tr(`${names(gone)} ist raus`, `${names(gone)} is out`));
    },
    /** Sitzplatz am Tisch verschieben */
    moveSeat(from: number, to: number) {
      const g = state.game; if (!g) return;
      const ng = moveSeat(g, from, to, clock);
      if (ng === g) return;
      set({ game: ng }); persist(ng);
    },
    /** Notizfelder der laufenden Partie festlegen */
    setGameNotes(labels: string[]) {
      const g = state.game; if (!g) return;
      const ng = setNotes(g, labels, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    /** Phase 10: Haken „Phase geschafft“ umschalten */
    /** Qwixx: Zahl der Kreuze einer Reihe (oder Fehlwürfe) für den gewählten Spieler setzen */
    setSheet(key: string, n: number) {
      const g = state.game, e = state.edit; if (!g || !e || e.ref === 'new') return;
      const row = sheetOf(g)?.find(r => r.key === key); if (!row) return;
      haptic('tap');
      let ng = setField(g, e.ref, e.playerId, key, Math.max(0, Math.min(row.max, n)), clock);
      // Wer Kreuze zählt, rechnet nicht mehr mit direkt eingetragenen Punkten
      if (fieldOf(ng, e.ref, e.playerId, 'pts') !== null) ng = setField(ng, e.ref, e.playerId, 'pts', null, clock);
      // Die anderen Reihen zählen ab der ersten Eingabe als 0, damit das Ergebnis vollständig ist
      for (const r of sheetOf(g)!) if (fieldOf(ng, e.ref, e.playerId, r.key) === null) ng = setField(ng, e.ref, e.playerId, r.key, 0, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] });
      persist(ng);
    },
    /** Qwixx mit ganzem Zettel: anderen Zettel zeigen */
    qxGo(i: number) { if (i !== state.qxAt) set({ qxAt: i }); },
    /** Eigene Zettel, wo die Partie geleitet wird: diese Spieler tragen selbst ein */
    setOthersOwn(pids: string[]) {
      if (pids.join() === state.othersOwn.join()) return;
      set({ othersOwn: pids, ...(state.edit && pids.includes(state.edit.playerId) ? { edit: null, pad: false } : {}) });
    },
    /** Eigene Zettel, wo die Partie geleitet wird: den Platz eines Freundes hier eintragen (er sitzt etwa ohne Handy da) */
    takeOver(pid: string) {
      const g = state.game; if (!g) return;
      const before = state.taken?.gameId === g.game.id ? state.taken.pids : [];
      set({ taken: { gameId: g.game.id, pids: [...new Set([...before, pid])] }, othersOwn: state.othersOwn.filter(x => x !== pid), takeAsk: null, sheet: null });
    },
    /** Eigene Zettel an oder aus (nur wo die Partie geleitet wird) */
    setOwn(on: boolean) {
      const g = state.game; if (!g || state.ownOnly) return;
      const ng = { ...g, game: { ...g.game, own: on || undefined, updatedAt: clock.now() } };
      set({ game: ng }); persist(ng);
    },
    /** Eigene Zettel: nur dieser Spieler (oder null: alle). Qwixx zeigt gleich den eigenen Zettel. */
    setOwnOnly(pid: string | null) {
      if (state.ownOnly === pid) return;
      const i = pid && state.game ? seated(state.game).findIndex(p => p.id === pid) : -1;
      set({ ownOnly: pid, ...(i >= 0 ? { qxAt: i } : {}), ...(pid && state.edit && state.edit.playerId !== pid ? { edit: null, pad: false } : {}) });
    },
    /** Qwixx mit ganzem Zettel: Feld ankreuzen oder das letzte Kreuz der Reihe wieder wegnehmen */
    qxTap(playerId: string, row: string, i: number) {
      const g = state.game; if (!g) return;
      if (blocked(playerId)) { if (!state.ownOnly) set({ sheet: 'take', takeAsk: playerId }); return; }
      // Keine Meldung beim Schließen: sie läge über der Leiste, und die Reihe zeigt es selbst
      const ng = qxTap(g, playerId, row, i, clock); if (ng === g) return;
      haptic(closedRows(ng).length > closedRows(g).length ? 'success' : 'tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    /** Qwixx mit ganzem Zettel: Fehlwurf dazu (+1) oder weg (−1) */
    qxFehl(playerId: string, d: 1 | -1) {
      const g = state.game; if (!g) return;
      if (blocked(playerId)) { if (!state.ownOnly) set({ sheet: 'take', takeAsk: playerId }); return; }
      const ng = qxFehl(g, playerId, d, clock); if (ng === g) return;
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    /** Qwixx, nur Endstand: Punkte direkt eintragen (null: wieder aus den Kreuzen rechnen) */
    setSheetPts(n: number | null) {
      const g = state.game, e = state.edit; if (!g || !e || e.ref === 'new') return;
      haptic('tap');
      const ng = setField(g, e.ref, e.playerId, 'pts', n, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] });
      persist(ng);
    },
    /** Qwixx: weiter zum nächsten Spieler ohne Ergebnis; sind alle fertig, Blatt schließen */
    sheetNext() {
      const g = state.game, e = state.edit; if (!g || !e || e.ref === 'new') return;
      const players = seated(g), i = players.findIndex(p => p.id === e.playerId);
      const next = [...players.slice(i + 1), ...players.slice(0, i)].find(p => scoreOf(g, e.ref as string, p.id) === null);
      if (next) { set({ edit: makeEdit(g, e.ref, next.id) }); return; }
      set({ sheet: null, edit: null });
      if (roundFull(g, e.ref)) toast(tr('Ergebnis komplett', 'Result complete'));
    },
    /** „Raus“: 0 eintragen, bei Phase 10 die Phase abhaken, dann gleich weiter */
    markOut() {
      actions.setValue(0);
      const g = state.game, e = state.edit;
      if (g && e && hasPhases(g) && !(e.ref !== 'new' && phaseIn(g, e.ref, e.playerId))) actions.togglePhase();
      actions.next();
    },
    togglePhase() {
      haptic('tap');
      const g = state.game, e = state.edit; if (!g || !e) return;
      const on = !(e.ref !== 'new' && phaseIn(g, e.ref, e.playerId));
      const r = setPhase(g, e.ref, e.playerId, on, clock);
      set({ game: r.state, undo: [...state.undo.slice(-99), g], edit: { ...e, ref: r.roundId } });
      persist(r.state);
    },
    /** Kniffel: Kategorie hinzufügen oder entfernen */
    addCategory(cat: Category) {
      const g = state.game; if (!g || !cat.label.trim() || state.ownOnly) return;
      const ng = addCategory(g, { ...cat, label: cat.label.trim() }, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    removeCategory(roundId: string) {
      const g = state.game; if (!g || state.ownOnly) return;
      const ng = removeCategory(g, roundId, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g], edit: null, page: -1 }); persist(ng);
    },
    /** Wert setzen und gleich weiter (Wizard-Schnelltasten) */
    pick(n: number) { actions.setValue(n); actions.next(); },
    /** Knopf im Überblick: zum nächsten offenen Feld */
    roundGo() {
      const g = state.game; if (!g) return;
      // Eigene Zettel bei Kniffel: gleich zum nächsten offenen Feld des eigenen Zettels
      if ((state.ownOnly || state.othersOwn.length) && isCats(g)) {
        const st = nextStep(g), turn = st.kind !== 'result' ? seated(g)[st.playerIndex]?.id : undefined;
        const order = seated(g).map(p => p.id).filter(id => !blocked(id));
        for (const pid of turn && !blocked(turn) ? [turn, ...order] : order) {
          const r = liveRounds(g).find(x => !isExtraCat(x) && scoreOf(g, x.id, pid) === null);
          if (r) { set({ sheet: 'catturn', pad: false, page: -1, edit: makeEdit(g, r.id, pid) }); return; }
        }
        if (state.ownOnly) return;
      }
      const step = nextStep(g);
      if (step.kind === 'result') { set({ sheet: 'result', ...(state.toast?.otter ? { toast: null } : {}) }); return; }
      if (isRanks(g)) { actions.openRanks(step.ref); return; }
      if (g.game.rules.params?.skatCalc && modeOf(g.game.rules.key) === 'block') { set({ sheet: 'skat', rankRef: step.ref, pad: false, edit: null, page: -1 }); return; }
      if (g.game.rules.params?.winnerOnly) { set({ sheet: 'winner', rankRef: step.ref, pad: false, edit: null }); return; }
      // Wizard im Block: Ansagen unten in der Leiste, Stiche auf eigenem Blatt
      if (isBids(g) && modeOf(g.game.rules.key) === 'block' && step.ref !== 'new') {
        if (step.field === 'bid') set({ bidBar: step.ref, page: -1, pad: false, edit: null });
        else set({ sheet: 'tricks', rankRef: step.ref, bidBar: null, page: -1, pad: false, edit: null });
        return;
      }
      // Binokel im Block: erst „Wer spielt?“ mit Gebot, dann Meldungen und Stiche im Ziffernblock unter dem Block
      if (isSplit(g) && blockEntry(g) && modeOf(g.game.rules.key) === 'block' && step.field) {
        const fs = fieldsOf(g)!;
        const untouched = step.ref === 'new' || seated(g).every(p => fieldOf(g, step.ref as string, p.id, fs[0].key) === null);
        if (g.game.rules.params?.bidder && step.field === fs[0].key && untouched && !gebotOf(g, step.ref)) {
          set({ sheet: 'bidder', rankRef: step.ref, page: -1, pad: false, edit: null }); return;
        }
        set({ page: -1, pad: true, sheet: null, fromOverview: false, edit: makeEdit(g, step.ref, seated(g)[step.playerIndex].id, step.field) }); return;
      }
      // Kniffel: Kategorien dessen, der dran ist
      if (isCats(g)) { set({ sheet: 'catturn', pad: false, page: -1, edit: makeEdit(g, step.ref, seated(g)[step.playerIndex].id) }); return; }
      // Qwixx: Wertungszettel des ersten Spielers ohne Ergebnis
      if (sheetOf(g) && step.ref !== 'new') { actions.openPad(step.ref, seated(g)[step.playerIndex].id); return; }
      // Doppelkopf und Schafkopf im Block: ein Blatt für die ganze Runde
      if (g.game.rules.params?.deal && modeOf(g.game.rules.key) === 'block') { set({ sheet: 'deal', rankRef: step.ref, page: -1, pad: false, edit: null }); return; }
      // Skyjo: zuerst, wer die Runde beendet hat (für die Verdopplung)
      if (g.game.rules.params?.ender && !enderOf(g, step.ref) && (step.ref === 'new' || seated(g).every(p => scoreOf(g, step.ref as string, p.id) === null))) {
        set({ sheet: 'ender', rankRef: step.ref, page: -1, pad: false, edit: null }); return;
      }
      // Rommé und Co. im Block: Ziffernblock direkt unter der Zeile, Spieler für Spieler
      if (blockEntry(g) && !isBids(g) && !isCats(g) && !step.field && modeOf(g.game.rules.key) === 'block') {
        set({ page: -1 }); actions.openPad(step.ref, seated(g)[step.playerIndex].id); return;
      }
      actions.goPage(step.playerIndex, step.ref, step.field);
    },
    // ---------- Wizard im Block
    /** Ansage für den, der dran ist (oder den angetippten); dann weiter zum Nächsten */
    bidPick(n: number, playerId?: string) {
      const g = state.game, ref = state.bidBar; if (!g || !ref) return;
      const who = playerId ?? bidTurn(g, ref); if (!who) return;
      if (forbiddenBid(g, ref, who) === n) return;
      haptic('tap');
      const ng = setField(g, ref, who, 'bid', n, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
      if (!bidTurn(ng, ref)) { set({ bidBar: null }); toast(tr('Ansagen komplett', 'Bids complete')); }
    },
    /** Letzte Ansage zurücknehmen (der Spieler ist dann wieder dran) */
    bidBack() {
      const g = state.game, ref = state.bidBar; if (!g || !ref) return;
      const players = seated(g), order = inputOrder(g, ref).map(k => players[k].id);
      const done = order.filter(id => fieldOf(g, ref, id, 'bid') !== null);
      const last = done[done.length - 1]; if (!last) { set({ bidBar: null }); return; }
      const ng = setField(g, ref, last, 'bid', null, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    closeBidBar() { set({ bidBar: null }); },
    // ---------- Turnier
    /** Turnier auslosen bzw. in der gesetzten Reihenfolge anlegen */
    bracketCreate(eventId: string, order: string[], o: BracketOpts) {
      const e = state.events.find(x => x.id === eventId); if (!e || order.length < 2) return;
      actions.updateEventRaw({ ...e, bracket: createBracket(order, o, clock.uid), updatedAt: clock.now() });
      haptic('success'); toast(tr('Turnier gestartet', 'Tournament started'));
    },
    /** Partie für einen Tisch starten: Spiel wählen, Spieler sind gesetzt */
    bracketPlay(eventId: string, matchId: string, t: Template, only?: string[]) {
      const e = state.events.find(x => x.id === eventId), m = e?.bracket ? findMatch(e.bracket, matchId) : undefined; if (!e || !m) return;
      if (!e.active) actions.resumeEvent(e.id);
      // Läuft für diesen Tisch schon eine Partie, geht es dort weiter
      // (in der Gruppe mit Duellen nur, wenn es dieselbe Paarung ist)
      const seat = only ?? m.players;
      const running = [state.game, ...state.parked].find(x => x?.game.matchId === matchId && (!only || x!.players.every(p => only.includes(p.id))));
      if (running) { actions.resume(running.game.id); return; }
      // Teams: am Tisch sitzen die Mitglieder, gespielt wird als Team
      const teams = e.bracket!.teams ? seat.map(id => e.bracket!.teams!.find(x => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x) : null;
      const people = teams ? teams.flatMap(x => x.members) : seat;
      set({ template: structuredClone(t), selected: people.filter(id => state.players.some(p => p.id === id)), teamMode: false, teamOf: {}, pendingSave: false, pendingMatch: { eventId, matchId, ...(teams ? { teams } : {}) } });
      actions.start();
    },
    /** Format während des Turniers ändern (Tischgröße, Weiterkommende, Best of, Gruppenphase) */
    bracketFormat(eventId: string, patch: BracketPatch) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const b = reconfigure(e.bracket, patch, clock.uid);
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      actions.bracketToast(e.bracket, b);
    },
    /** Ergebnis eines Tisches zurücknehmen (nur solange keine spätere Runde darauf aufbaut) */
    bracketReset(eventId: string, matchId: string) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const { games } = resetImpact(e.bracket, matchId);
      const b = resetMatch(e.bracket, matchId); if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      actions.unlinkGames(games);
      toast(tr('Ergebnis zurückgenommen', 'Result undone'));
    },
    /** Standardspiel des Turniers setzen oder aufheben */
    /** Paarung ändern: zwei Spieler offener Tische tauschen */
    /** Duell einer Gruppe von Hand eintragen (Sieger oder null für Unentschieden) */
    bracketPair(eventId: string, matchId: string, k: number, w: string | null) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const b = setPairResult(e.bracket, matchId, k, w, clock.uid); if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      haptic(); actions.bracketToast(e.bracket, b);
    },
    bracketSwap(eventId: string, matchId: string, a: string, c: string) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const b = swapPlayers(e.bracket, matchId, a, c); if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
    },
    bracketGame(eventId: string, key: string | null) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const { game: _old, ...rest } = e.bracket;
      actions.updateEventRaw({ ...e, bracket: key ? { ...rest, game: key } : rest, updatedAt: clock.now() });
      try { if (key) localStorage.setItem('pz:tnGame', key); } catch { /* egal */ }
    },
    /** Sieger eines Tisches von Hand (ohne App gespielt) */
    bracketWinners(eventId: string, matchId: string, winners: string[]) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const b = setWinners(e.bracket, matchId, winners, clock.uid); if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      actions.bracketToast(e.bracket, b);
    },
    /** Ergebnis eines entschiedenen Tisches ändern, solange die nächsten Partien seiner Spieler noch offen sind */
    bracketCorrect(eventId: string, matchId: string, winners: string[]) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      const b = correctWinners(e.bracket, matchId, winners); if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      haptic('success'); toast(tr('Ergebnis geändert', 'Result changed'));
    },
    bracketRecord(eventId: string, matchId: string, h: HistGame) {
      const e = state.events.find(x => x.id === eventId); if (!e?.bracket) return;
      // Teampartie: Ergebnisse stehen je Mitglied, der Tisch kennt das Team
      const seen = new Set<string>(), res = h.results.map(r => ({ playerId: entrantOf(e.bracket!, r.playerId), place: r.place })).filter(r => !seen.has(r.playerId) && !!seen.add(r.playerId));
      const b = recordGame(e.bracket, matchId, h.id, res, clock.uid);
      if (b === e.bracket) return;
      actions.updateEventRaw({ ...e, bracket: b, updatedAt: clock.now() });
      actions.bracketToast(e.bracket, b);
    },
    bracketToast(before: Bracket, after: Bracket) {
      const name = (id: string) => state.players.find(p => p.id === id)?.name ?? '';
      const champ = champion(after);
      if (champ && champ !== champion(before)) { toast(tr(`${name(champ)} gewinnt das Turnier`, `${name(champ)} wins the tournament`)); return; }
      const changed = after.rounds.flatMap(r => r.matches).find(m => m.winners && !findMatch(before, m.id)?.winners);
      if (changed?.winners) toast(tr(`${names(changed.winners.map(name))} ${changed.winners.length > 1 ? 'kommen' : 'kommt'} weiter`, `${names(changed.winners.map(name))} ${changed.winners.length > 1 ? 'go' : 'goes'} through`));
    },
    /** Serie vollständig speichern (Turnierbaum) */
    updateEventRaw(e0: GameEvent) {
      // Wieder offen nur, wenn das Turnier vorher fertig war: von Hand beendete Turniere bleiben beendet
      const old = state.events.find(x => x.id === e0.id), wasDone = !!old?.bracket && finished(old.bracket);
      const e = old?.bracket === e0.bracket ? e0 : tournamentState(e0, clock.now(), wasDone);
      set({ events: state.events.map(x => (x.id === e.id ? e : x)) });
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    // ---------- Strichlisten
    /** Neue Strichliste zwischen zwei oder mehr Personen, gleich geöffnet */
    newTally(people: string[], name: string | null) {
      if (new Set(people).size < 2) return;
      const t = createTally(people, name, clock);
      set({ tallies: [t, ...state.tallies], tally: t.id, screen: 'tally' });
      repo.saveTally?.(t).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    openTally(id: string | null) { set({ tally: id, screen: id ? 'tally' : 'home' }); },
    /** Strichliste ändern und speichern (Strich, Notiz, Rückgängig, Ausgleichen, Löschen) */
    tallyDo(kind: number | 'undo' | 'settle' | 'delete'): string | undefined {
      const t = state.tallies.find(x => x.id === state.tally); if (!t) return;
      const nt = typeof kind === 'number' ? addMark(t, kind, clock) : kind === 'undo' ? undoMark(t, clock)
        : kind === 'settle' ? settle(t, clock) : { ...t, deletedAt: clock.now(), updatedAt: clock.now() };
      if (nt === t) return;
      haptic(kind === 'settle' ? 'success' : 'tap');
      repo.saveTally?.(nt).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      if (kind === 'delete') { set({ tallies: state.tallies.filter(x => x.id !== t.id), tally: null, screen: 'home' }); toast(tr('Strichliste gelöscht', 'Tally deleted')); return; }
      set({ tallies: [nt, ...state.tallies.filter(x => x.id !== t.id)] });
      if (kind === 'settle') toast(tr('Ausgeglichen', 'Settled'));
      return typeof kind === 'number' ? nt.marks[nt.marks.length - 1].id : undefined;
    },
    /** Name der Strichliste ändern, eine Person dazunehmen oder herausnehmen */
    tallyEdit(change: { name?: string; join?: string; leave?: string }) {
      const t = state.tallies.find(x => x.id === state.tally); if (!t) return;
      let nt = t;
      if (change.name !== undefined) nt = renameTally(nt, change.name, clock);
      if (change.join) nt = joinTally(nt, change.join, clock);
      if (change.leave) nt = leaveTally(nt, change.leave, clock);
      if (nt === t) return;
      repo.saveTally?.(nt).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      set({ tallies: state.tallies.map(x => (x.id === t.id ? nt : x)) });
    },
    tallyNote(note: string) {
      const t = state.tallies.find(x => x.id === state.tally); if (!t) return;
      const nt = noteLast(t, note, clock); if (nt === t) return;
      repo.saveTally?.(nt).catch(() => undefined);
      set({ tallies: state.tallies.map(x => (x.id === t.id ? nt : x)) });
    },
    /** Notiz zu einem bestimmten Strich (beim Anlegen) */
    tallyNoteMark(markId: string, note: string) {
      const t = state.tallies.find(x => x.id === state.tally); if (!t) return;
      const nt = noteMark(t, markId, note, clock); if (nt === t) return;
      repo.saveTally?.(nt).catch(() => undefined);
      set({ tallies: state.tallies.map(x => (x.id === t.id ? nt : x)) });
    },
    /** Einen Strich streichen, mit optionalem Grund */
    tallyRemove(markId: string, note: string | null) {
      const t = state.tallies.find(x => x.id === state.tally); if (!t) return;
      const nt = removeMark(t, markId, note, clock); if (nt === t) return;
      haptic('tap');
      repo.saveTally?.(nt).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      set({ tallies: [nt, ...state.tallies.filter(x => x.id !== t.id)] });
    },
    /** Scrabble: Schlussrunde mit den Reststeinen; wer zuerst fertig war, bekommt die Summe der anderen */
    setRest(rest: Record<string, number>, finisher: string | null) {
      const g = state.game; if (!g) return;
      const pts = restScores(rest, finisher);
      let ng = g, id: RoundRef = 'new';
      for (const p of seated(g)) { const r = setScore(ng, id, p.id, pts[p.id] ?? 0, clock); ng = r.state; id = r.roundId ?? id; }
      if (id !== 'new') ng = setField(ng, id, seated(g)[0].id, 'restRound', 1, clock);
      haptic('success');
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null }); persist(ng);
      toast(tr('Reststeine verrechnet', 'Unplayed tiles scored'));
    },
    /** Skat: Alleinspieler, Spielart und Wert aus dem Rechner, gewonnen oder verloren */
    setSkat(o: { player: string; game: number; value: number; won: boolean }) {
      const g = state.game, ref = state.rankRef; if (!g || !ref || o.value <= 0) return;
      const pts = skatScores(seated(g).map(p => p.id), o.player, o.value, o.won, !!g.game.rules.params?.seeger);
      let ng = g, id: RoundRef = ref;
      for (const p of seated(g)) { const r = setScore(ng, id, p.id, pts[p.id], clock); ng = r.state; id = r.roundId ?? id; }
      ng = setField(ng, id as string, o.player, 'decl', o.game + 1, clock);
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, rankRef: null }); persist(ng);
      if (o.won) toast(tr(`${SKAT_GAMES[o.game].label} gewonnen`, `${shown(SKAT_GAMES[o.game].label)} won`));
      else say('skatLost', seated(ng).find(p => p.id === o.player)!.name, tr(`${SKAT_GAMES[o.game].label} verloren`, `${shown(SKAT_GAMES[o.game].label)} lost`));
    },
    /** Doppelkopf und Schafkopf: Runde aus Spielern, Art, Wert und Ausgang; die App verteilt die Nullsumme */
    setDeal(o: { declarers: string[]; kind: number; value: number; won: boolean; bockAdd?: boolean }) {
      const g = state.game, ref = state.rankRef; if (!g || !ref || !o.declarers.length || o.value <= 0) return;
      const players = seated(g), index = ref === 'new' ? liveRounds(g).length : liveRounds(g).findIndex(r => r.id === ref);
      // Fünf am Tisch: der Geber setzt aus
      const sitOut = players.length === 5 ? dealerOf(g)?.id : undefined;
      const active = players.filter(p => p.id !== sitOut).map(p => p.id);
      const bock = !!g.game.rules.params?.bock && bockLeft(g, index) > 0;
      const pts = dealScores(active, o.declarers, bock ? o.value * 2 : o.value, o.won);
      let ng = g, id: RoundRef = ref;
      for (const p of players) { const r = setScore(ng, id, p.id, pts[p.id] ?? 0, clock); ng = r.state; id = r.roundId ?? id; }
      for (const p of players) {
        ng = setField(ng, id as string, p.id, 'decl', o.declarers.includes(p.id) ? o.kind + 1 : null, clock);
        ng = setField(ng, id as string, p.id, 'bock', bock ? 1 : null, clock);
        ng = setField(ng, id as string, p.id, 'bockAdd', o.bockAdd && p.id === active[0] ? active.length : null, clock);
      }
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, rankRef: null }); persist(ng);
      toast(tr(`Runde ${roundNumber(ng, id)} eingetragen`, `Round ${roundNumber(ng, id)} entered`));
    },
    /** Skyjo: wer hat die Runde beendet; danach Punkte eintragen (im Block oder pro Spieler) */
    setEnder(playerId: string | null) {
      const g = state.game, ref = state.rankRef; if (!g || !ref) return;
      let ng = g, id: RoundRef = ref;
      if (playerId) {
        if (id === 'new') { const a = addRound(ng, clock); ng = a.state; id = a.roundId; }
        for (const p of seated(ng)) if (fieldOf(ng, id, p.id, 'ender') !== null) ng = setField(ng, id, p.id, 'ender', null, clock);
        ng = setField(ng, id, playerId, 'ender', 1, clock);
        set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
      }
      haptic('tap');
      set({ sheet: null, rankRef: null });
      if (modeOf(ng.game.rules.key) === 'block') set({ page: -1, pad: true, fromOverview: false, edit: makeEdit(ng, id, seated(ng)[0].id) });
      else actions.goPage(0, id);
    },
    /** Endwertung nach Platz (Monopoly …): Antippen vergibt den nächsten freien Platz, nochmal nimmt ihn zurück */
    placeTap(playerId: string) {
      const g = state.game; if (!g) return;
      const ref = liveRounds(g)[0]?.id ?? 'new';
      const players = seated(g);
      const placed = players.filter(p => p.id !== playerId && ref !== 'new' && scoreOf(g, ref, p.id) !== null)
        .sort((a, b) => scoreOf(g, ref, a.id)! - scoreOf(g, ref, b.id)!).map(p => p.id);
      const had = ref !== 'new' && scoreOf(g, ref, playerId) !== null;
      const order = had ? placed : [...placed, playerId];
      // Letzter Platz ergibt sich von selbst
      const rest = players.filter(p => !order.includes(p.id));
      if (!had && rest.length === 1) order.push(rest[0].id);
      let ng = g, id: RoundRef = ref;
      for (const p of players) {
        const k = order.indexOf(p.id), want = k < 0 ? null : k + 1;
        if ((id === 'new' ? null : scoreOf(ng, id, p.id)) === want) continue;
        if (want === null && id === 'new') continue;
        const r = setScore(ng, id, p.id, want, clock); ng = r.state; id = r.roundId ?? id;
      }
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    /** Binokel: wer spielt, mit welchem Gebot; danach Meldungen im Block. Ohne Angabe geht es gleich weiter. */
    setBidder(playerId: string | null, gebot: number | null) {
      const g = state.game, ref = state.rankRef; if (!g || !ref) return;
      let ng = g, id: RoundRef = ref;
      if (playerId && gebot && gebot > 0) {
        if (id === 'new') { const a = addRound(ng, clock); ng = a.state; id = a.roundId; }
        for (const p of seated(ng)) if (fieldOf(ng, id, p.id, 'gebot') !== null) ng = setField(ng, id, p.id, 'gebot', null, clock);
        ng = setField(ng, id, playerId, 'gebot', gebot, clock);
        set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
      }
      haptic('tap');
      const fs = fieldsOf(ng)!;
      set({ sheet: null, rankRef: null, page: -1, pad: true, fromOverview: false, edit: makeEdit(ng, id, seated(ng)[0].id, fs[0].key) });
    },
    /** Binokel: Spielmacher geht ab (Gebot einfach negativ) oder verfehlt (doppelt); die Meldung zählt dann nicht */
    binokelOut(k: 1 | 2) {
      const g = state.game, e = state.edit; if (!g || !e || e.ref === 'new') return;
      const b = gebotOf(g, e.ref); if (!b || b.playerId !== e.playerId) return;
      const fs = fieldsOf(g)!;
      let ng = setField(g, e.ref, e.playerId, fs[0].key, 0, clock);
      ng = setField(ng, e.ref, e.playerId, fs[1].key, -k * b.gebot, clock);
      ng = setField(ng, e.ref, e.playerId, 'res', k, clock);
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g], edit: { ...makeEdit(ng, e.ref, e.playerId, e.field), dirty: true } }); persist(ng);
      if (k === 2) say('verfehlt', seated(ng).find(p => p.id === e.playerId)!.name, null);
      actions.next();
    },
    /** Stiche aller auf einmal eintragen */
    tricksCommit(ref: string, tricks: Record<string, number>) {
      const g = state.game; if (!g) return;
      let ng = g;
      for (const p of seated(g)) if (tricks[p.id] !== undefined) ng = setField(ng, ref, p.id, 'tricks', tricks[p.id], clock);
      haptic('tap');
      set({ game: ng, undo: [...state.undo.slice(-99), g], sheet: null, rankRef: null }); persist(ng);
      toast(tr(`Runde ${roundNumber(ng, ref)} eingetragen`, `Round ${roundNumber(ng, ref)} entered`));
    },
    /** Spielerseiten an oder aus (gilt für alle Spiele, gemerkt auf dem Gerät) */
    togglePages() {
      const on = !state.pages; prefs.setPages?.(on);
      set({ pages: on, page: -1, pad: false, edit: null, sheet: null });
      toast(on ? tr('Spielerseiten an', 'Player pages on') : tr('Eingabe im Zettel', 'Entry on the sheet'));
    },
    /** Umschalten zwischen Block und manueller Eingabe pro Spieler; geht direkt dort weiter, wo man war */
    switchEntry(key: string) {
      const g = state.game; if (!g) return;
      const next: EntryMode = modeOf(key) === 'block' ? 'simple' : 'block';
      actions.setEntryMode(key, next);
      if (g.game.rules.key === key && nextStep(g).kind !== 'result') actions.roundGo();
    },
    /** Eingabe je Spiel: ausführlich im Block oder einfach pro Spieler (gemerkt je Spiel) */
    setEntryMode(key: string, mode: EntryMode) {
      prefs.setMode?.(key, mode);
      set({ bidBar: null, sheet: null, pad: false, edit: null });
      toast(mode === 'block' ? tr('Eintragen im Block', 'Whole round entry') : tr('Eintragen einzeln', 'One by one entry'));
    },
    /** Weiter: nächster Spieler derselben Runde, nach dem letzten zurück zum Überblick. */
    next() {
      haptic('tap');
      // Zweiteilige Runde: leere Meldung zählt als 0
      const e0 = state.edit, g0 = state.game;
      if (g0 && e0 && isSplit(g0) && e0.field === fieldsOf(g0)![0].key && numOf(e0.buf) === null) writeBuf({ ...e0, buf: '0', fresh: true });
      const g = state.game, e = state.edit; if (!g || !e) return;
      // Notizfeld: zurück zum Punktefeld desselben Spielers
      if (isNoteField(e.field)) { set({ edit: makeEdit(g, e.ref, e.playerId) }); return; }
      // Nur der Sieger zählt: nach seiner Eingabe zurück zum Überblick
      if (state.fromOverview && !isCats(g)) {
        const full = e.ref !== 'new' && roundFull(g, e.ref);
        set({ page: -1, edit: null, fromOverview: false, pad: false });
        if (full) toast(tr(`Runde ${roundNumber(g, e.ref)} komplett`, `Round ${roundNumber(g, e.ref)} complete`));
        return;
      }
      const players = seated(g), i = players.findIndex(p => p.id === e.playerId);
      if (e.field && e.ref !== 'new') {
        const order = inputOrder(g, e.ref), pos = order.indexOf(i);
        if (pos < order.length - 1 && !roundFull(g, e.ref)) {
          if (state.pad) set({ edit: makeEdit(g, e.ref, players[order[pos + 1]].id, e.field) });
          else actions.goPage(order[pos + 1], e.ref, e.field);
          return;
        }
        const fs = fieldsOf(g)!, full = roundFull(g, e.ref), firstDone = bidPhase(g, e.ref) === fs[1].key;
        set({ page: -1, edit: null, pad: false });
        if (full) toast(tr(`Runde ${roundNumber(g, e.ref)} komplett`, `Round ${roundNumber(g, e.ref)} complete`));
        else if (e.field === fs[0].key && firstDone) toast(tr(`${fieldLabel(g, fs[0].key, true)} komplett`, `${fieldLabel(g, fs[0].key, true)} complete`));
        return;
      }
      // Kniffel: jeder trägt in ein Feld seiner Wahl ein, dann ist der Nächste dran
      if (isCats(g) && (!state.pad || state.fromOverview)) {
        if (state.fromOverview) {
          const turn = actions.catDone(e);
          set({ page: -1, edit: null, fromOverview: false, pad: false, sheet: null });
          if (turn) toast(turn);
          return;
        }
        if (i < players.length - 1) { actions.goPage(i + 1); return; }
        set({ page: -1, edit: null }); toast(tr('Zug fertig', 'Turn done')); return;
      }
      if (i < players.length - 1) {
        const ref = e.ref;
        if (state.pad) set({ edit: makeEdit(g, ref, players[i + 1].id) });
        else actions.goPage(i + 1, ref);
        return;
      }
      const no = roundNumber(g, e.ref);
      const done = e.ref !== 'new' && roundFull(g, e.ref);
      const moment = done ? roundMoment(g, e.ref as string) : null;
      set(state.pad ? { pad: false, edit: null } : { page: -1, edit: null });
      if (moment) say(moment.e, moment.name, tr(`Runde ${no} komplett`, `Round ${no} complete`));
      else if (done) toast(isResultOnly(g) ? tr('Ergebnis komplett', 'Result complete') : tr(`Runde ${no} komplett`, `Round ${no} complete`));
    },
    openPad(ref: string, playerId: string) {
      const g = state.game; if (!g) return;
      if (isRanks(g)) { actions.openRanks(ref); return; }
      // Qwixx: Kreuze je Reihe und Fehlwürfe auf einem eigenen Blatt
      if (sheetOf(g) && ref !== 'new') { set({ sheet: 'xsheet', pad: false, page: -1, edit: makeEdit(g, ref, playerId) }); return; }
      if (hasFields(g)) {
        if (isSplit(g) && blockEntry(g) && modeOf(g.game.rules.key) === 'block') { set({ pad: true, page: -1, edit: makeEdit(g, ref, playerId), fromOverview: true }); return; }
        actions.goPage(seated(g).findIndex(p => p.id === playerId), ref); return;
      }
      // Kniffel: Auswahl über dem Zettel
      if (isCats(g)) {
        // Auswahl der Werte direkt über dem Zettel; freie Felder (eigene ohne Vorgabe) mit dem Ziffernblock
        const cat = liveRounds(g).find(r => r.id === ref)?.cat;
        if (catChoices(cat)) set({ sheet: 'catpick', pad: false, page: -1, edit: makeEdit(g, ref, playerId), fromOverview: true });
        else set({ sheet: null, pad: true, page: -1, edit: makeEdit(g, ref, playerId), fromOverview: true });
        return;
      }
      set({ pad: true, edit: makeEdit(g, ref, playerId) });
    },
    closePad() { set({ pad: false, edit: null, fromOverview: false, sheet: state.sheet === 'catpick' || state.sheet === 'catturn' ? null : state.sheet }); },
    /** Kniffel im Block: nach einem Eintrag sagen, wer dran ist (nur wenn der Zug gewechselt hat) */
    catDone(e: Edit): string | null {
      const g = state.game; if (!g || !e.dirty) return null;
      const cat = e.ref !== 'new' ? liveRounds(g).find(r => r.id === e.ref)?.cat : undefined;
      if (cat?.fixed === 50 && e.ref !== 'new' && scoreOf(g, e.ref, e.playerId) === 50) { say('kniffel', seated(g).find(p => p.id === e.playerId)!.name, null); if ((prefs.getQuip?.() ?? 'brav') !== 'brav') return null; }
      const st = nextStep(g); if (st.kind === 'result') return null;
      const who = seated(g)[st.playerIndex];
      return who.id !== e.playerId ? tr(`${who.name} ist dran`, `${who.name}'s turn`) : null;
    },

    // ---------- Ziffernblock
    digit(d: number) {
      const e = state.edit; if (!e) return;
      if (e.base !== undefined) {
        const typed = (e.typed ?? '') + d; if (typed.length > 5) return;
        writeBuf({ ...e, typed, buf: String(e.base + parseInt(typed, 10)), fresh: false }); return;
      }
      let buf = e.fresh ? (e.buf.startsWith('-') ? '-' : '') : e.buf;
      if (buf.replace('-', '').length >= 6) return;
      buf = (buf === '0' ? '' : buf === '-0' ? '-' : buf) + d;
      writeBuf({ ...e, buf, fresh: false });
    },
    mul(n: number) { const e = state.edit; if (!e) return; writeBuf({ ...e, buf: String((numOf(e.buf) ?? 0) * n), fresh: false, base: undefined, typed: undefined }); },
    setValue(n: number) { const e = state.edit; if (!e) return; writeBuf({ ...e, buf: String(n), fresh: true, base: undefined, typed: undefined }); },
    /** Nullsumme: Wert so setzen, dass die Runde 0 ergibt */
    rest() { const g = state.game, e = state.edit; if (!g || !e) return; writeBuf({ ...e, buf: String(restOf(g, e.ref, e.playerId)), fresh: true, base: undefined, typed: undefined }); },
    add(n: number) { const e = state.edit; if (!e) return; const v = (numOf(e.buf) ?? 0) + n; writeBuf({ ...e, buf: String(v), fresh: false, base: v, typed: '' }); },
    sign() { const e = state.edit; if (!e) return; writeBuf({ ...e, buf: e.buf.startsWith('-') ? e.buf.slice(1) : '-' + e.buf, fresh: false, base: undefined, typed: undefined }); },
    back() {
      const e = state.edit; if (!e) return;
      if (e.base !== undefined && e.typed) { const typed = e.typed.slice(0, -1); writeBuf({ ...e, typed, buf: String(e.base + (typed ? parseInt(typed, 10) : 0)), fresh: false }); return; }
      writeBuf({ ...e, buf: e.fresh ? '' : e.buf.slice(0, -1), fresh: false, base: undefined, typed: undefined });
    },
    clear() { const e = state.edit; if (!e) return; writeBuf({ ...e, buf: '', fresh: false, base: undefined, typed: undefined }); },

    undo() {
      const g = state.game; if (!g || !state.undo.length) return;
      const prev = state.undo[state.undo.length - 1];
      const restored0 = restore(g, prev, clock);
      // Sitzplätze bleiben, wie sie gerade sind (Verschieben ist kein Spielzug)
      const restored1 = { ...restored0, game: { ...restored0.game, seats: g.game.seats } };
      // Eigene Zettel: nur eigene Felder zurück, was die anderen inzwischen eingetragen haben, bleibt
      const restored = state.ownOnly || state.othersOwn.length
        ? { ...restored1, entries: [...restored1.entries.filter(x => !blocked(x.playerId)), ...g.entries.filter(x => blocked(x.playerId))] } : restored1;
      const e = state.edit;
      const ref = e && e.ref !== 'new' && !liveRounds(restored).some(r => r.id === e.ref) ? 'new' : e?.ref;
      set({ game: restored, undo: state.undo.slice(0, -1), edit: e && ref ? makeEdit(restored, ref, e.playerId, e.field) : null });
      persist(restored);
      toast(tr('Rückgängig gemacht', 'Undone'));
    },

    // ---------- Menü & Ergebnis
    openSheet(sheet: 'menu' | 'result' | 'cats' | 'notes' | 'ranks' | 'winner' | 'rest' | 'seats') {
      // Qwixx mit ganzem Zettel: wer noch nichts angekreuzt hat, steht beim Auswerten mit 0 da
      if (sheet === 'result' && state.game && isQxFull(state.game)) { const ng = qxSettle(state.game, clock); if (ng !== state.game) { set({ game: ng }); persist(ng); } }
      // Auf der Siegerseite spricht der Otter selbst; ein noch sichtbarer Spruch der letzten Runde verschwindet
      set({ sheet, pad: false, fireMode: false, chicMode: null, ...(sheet === 'result' && state.toast?.otter ? { toast: null } : {}) });
    },
    closeSheet() { set({ sheet: null, tokenTo: null, takeAsk: null }); },
    setEnd(end: End) {
      const g = state.game; if (!g) return;
      const ng = setEnd(g, end, clock);
      set({ game: ng, undo: [...state.undo.slice(-99), g] }); persist(ng);
    },
    setWin(win: 'high' | 'low') {
      const g = state.game; if (!g || g.game.rules.win === win) return;
      const ng = setWin(g, win, clock);
      set({ game: ng, undo: [...state.undo, g] }); persist(ng);
    },
    /** Beenden und speichern. Eine noch nicht gespeicherte Vorlage wird automatisch gesichert. */
    /** Beenden und speichern: Platz und Endpunktzahl je Spieler landen im Verlauf. */
    finishGame(eventId: string | null = null, also: string[] = []) {
      const g = state.game; if (!g) return;
      // Eigene Zettel: beendet wird, wo die Partie geleitet wird, die anderen bekommen das Ergebnis
      if (state.ownOnly) { set({ sheet: null }); toast(tr('Beenden kann, wer die Partie leitet', 'The host finishes the game')); return; }
      haptic('success');
      const f0 = finish(g, clock);
      // Turnier-Partie gehört immer zu ihrem Turnier, egal welche Serie gerade gewählt ist
      const byMatch = g.game.matchId ? state.events.find(e => (e.bracket && findMatch(e.bracket, g.game.matchId!)) || e.league?.schedule?.some(x => x.id === g.game.matchId)) : undefined;
      const ev = byMatch ?? (eventId ? state.events.find(e => e.id === eventId) : undefined);
      // Weitere Serien: nur offene Serien ohne Turnierbaum, nicht die Hauptserie
      const more = ev ? also.filter(id => id !== ev.id && state.events.some(e => e.id === id && !e.bracket)) : [];
      const f = ev ? { ...f0, game: { ...f0.game, eventId: ev.id, ...(more.length ? { alsoIn: more } : {}) } } : f0;
      persist(f);
      const t = clock.now(), rk = ranking(f);
      if (anyScore(f)) {
        // Teampartie: jedes Mitglied bekommt Platz, Punkte und Kennzahlen seines Teams
        const results = resultsOf(f, rk, t);
        repo.saveResults(results).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
        const h: HistGame = { id: f.game.id, key: f.game.rules.key, name: shown(f.game.rules.name), finishedAt: t, occasion: ev?.name ?? null, eventId: ev?.id ?? null, ...(more.length ? { alsoIn: more } : {}),
          results: results.map(r => ({ playerId: r.playerId, total: r.total, place: r.place, extra: r.extra })) };
        set({ history: [h, ...state.history] });
        // Turnier: Ergebnis zählt für den Tisch, Sieger rücken vor
        if (f.game.matchId && ev?.kind === 'turnier' && ev.bracket) actions.bracketRecord(ev.id, f.game.matchId, h);
        if (f.game.matchId && ev?.league?.schedule) actions.leagueRecord(ev.id, f.game.matchId, h);
        try { localStorage.setItem('pz:lastEvent', ev?.id ?? ''); } catch { /* egal */ }
      }
            // Freies Spiel ohne Vorlage bleibt eine Einmal-Partie (nur im Verlauf)
      const auto = false;
      const back = byMatch ? { screen: 'series' as const, series: { id: byMatch.id, sort: 'perf' as const }, detail: null } : { screen: 'home' as const };
      set({ bidBar: null, game: null, undo: [], sheet: null, page: -1, edit: null, ...back });
      toast(auto ? tr('Partie und Vorlage gespeichert', 'Game and template saved') : tr('Partie gespeichert', 'Game saved'));
    },
    /** Oina no: Partie speichern und gleich noch eine mit denselben Regeln, Spielern und Plätzen */
    oinaNo(eventId: string | null = null, also: string[] = []) {
      const g = state.game; if (!g) return;
      const rules = structuredClone(g.game.rules), order = seated(g), teams = g.game.teams;
      const person = (id: string) => state.players.find(p => p.id === id);
      const mid = g.game.matchId;
      if (state.ownOnly) { actions.finishGame(eventId, also); return; }
      actions.finishGame(eventId, also);
      let ng = teams?.length
        ? createTeamGame(rules, order.map(tp => { const tm0 = teams.find(t => t.id === tp.id);
          // Turnier: dasselbe Team tritt wieder an (gleiche ID, damit der Tisch es erkennt)
          return { ...(mid && tm0 ? { id: tm0.id, name: tm0.name, color: tm0.color } : {}), members: (tm0?.members ?? []).map(person).filter((p): p is Player => !!p) }; }), clock)
        : createGame(rules, order.map(p => person(p.id)).filter((p): p is Player => !!p), clock);
      if (seated(ng).length < Math.max(1, rules.players.min)) return;
      // Turnier: ist der Tisch noch offen (Best of, Gruppe), zählt die neue Partie gleich wieder für ihn
      const te = mid ? state.events.find(e => e.bracket && findMatch(e.bracket, mid)) : undefined, tm = te && mid ? findMatch(te.bracket!, mid) : undefined;
      if (te && tm && !tm.winners && !tm.pairs) ng = { ...ng, game: { ...ng.game, eventId: te.id, matchId: mid } };
      set({ bidBar: null, game: ng, undo: [], screen: 'game', page: -1, edit: null, pad: false, sheet: null, fireMode: false, chicMode: null, tokenTo: null });
      persist(ng);
      toast(tr('Oina no! Neue Partie läuft', 'Oina no! New game on'));
    },
    // ---------- Verlauf und Spieler
    openTab(screen: 'home' | 'history' | 'events' | 'people') { set({ screen, detail: null, profile: null, series: null }); },
    setHistTab(histTab: 'games' | 'series') { set({ histTab, detail: null }); },
    // ---------- Serien
    /** Neue Serie anlegen; gibt sie zurück (leerer Name: nichts) */
    createEvent(name: string): GameEvent | null {
      const n = name.trim(); if (!n) return null;
      const t = clock.now();
      const e: GameEvent = { id: clock.uid(), name: n, createdAt: t, updatedAt: t };
      set({ events: [...state.events, e] });
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      return e;
    },
    /** Serie starten (Spieleabend, Urlaub …): läuft, bis sie beendet wird; neue Partien gehören dazu */
    startEvent(name: string, kind: GameEvent['kind'] = 'serie', plan = false,
      extra: Partial<Pick<GameEvent, 'members' | 'banner' | 'bannerPhoto' | 'bannerSrc' | 'bannerCrop'>> = {}): GameEvent | null {
      const e0 = actions.createEvent(name); if (!e0) return null;
      const members = extra.members?.length ? extra.members : null;
      // Mit Spielplan: mit mindestens zwei Spielern steht er gleich, sonst wird er auf der Seite der Serie gewählt
      const league: League | null = !plan ? null : members && members.length >= 2
        ? { players: members, schedule: roundRobin(members, false, clock.uid) } : { players: [], schedule: [] };
      const e: GameEvent = { ...e0, ...extra, members, kind, ...(league ? { league } : {}) };
      if (kind !== 'serie' || plan || members || extra.banner != null || extra.bannerPhoto) actions.updateEventRaw(e);
      actions.resumeEvent(e.id);
      return state.events.find(x => x.id === e.id) ?? e;
    },
    /** Serie (wieder) laufen lassen; andere laufende bleiben laufen */
    resumeEvent(id: string) {
      const t = clock.now();
      // Mehrere Serien dürfen gleichzeitig laufen; die passende wählt man beim Beenden einer Partie
      const events = state.events.map(e => (e.id === id ? { ...e, active: true, endedAt: null, updatedAt: t } : e));
      set({ events });
      for (const e of events.filter(x => x.updatedAt === t)) repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      try { localStorage.setItem('pz:lastEvent', id); } catch { /* egal */ }
    },
    // ---------- Spielplan einer Serie (jeder gegen jeden)
    /** Spielplan erstellen: jeder gegen jeden, auf Wunsch mit Rückrunde */
    leagueCreate(eventId: string, players: string[], twice: boolean) {
      const e = state.events.find(x => x.id === eventId); if (!e || players.length < 2) return;
      const l: League = { players, schedule: roundRobin(players, twice, clock.uid), ...(twice ? { twice: true } : {}) };
      actions.updateEventRaw({ ...e, league: l, updatedAt: clock.now() });
      haptic('success'); toast(tr('Spielplan steht', 'Schedule is set'));
    },
    /** Spielplan wieder entfernen; gespielte Partien bleiben in der Serie */
    leagueRemove(eventId: string) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      actions.updateEventRaw({ ...e, league: null, updatedAt: clock.now() });
    },
    leagueTwice(eventId: string, twice: boolean) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const l = setTwice(e.league, twice, clock.uid); if (l === e.league) return;
      actions.saveLeague(e, l);
    },
    /** Gegner tauschen (x aus diesem Duell mit y aus einem anderen offenen Duell des Spieltags) */
    leagueSwap(eventId: string, fixtureId: string, x: string, y: string) {
      const e = state.events.find(x0 => x0.id === eventId); if (!e?.league) return;
      const l = swapFixture(e.league, fixtureId, x, y); if (l === e.league) return;
      actions.saveLeague(e, l); haptic();
    },
    leagueDrop(eventId: string, fixtureId: string) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const l = removeFixture(e.league, fixtureId); if (l === e.league) return;
      actions.saveLeague(e, l);
    },
    leagueAdd(eventId: string, a: string, b: string, day: number) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const l = addFixture(e.league, a, b, day, clock.uid); if (l === e.league) return;
      actions.saveLeague(e, l); haptic();
    },
    /** Partie aus dem Spielplan starten: die beiden des Duells */
    leaguePlay(eventId: string, players: string[], t: Template, fixtureId?: string) {
      const e = state.events.find(x => x.id === eventId); if (!e || players.length < 1) return;
      if (!e.active) actions.resumeEvent(e.id);
      const running = fixtureId ? [state.game, ...state.parked].find(x => x?.game.matchId === fixtureId) : undefined;
      if (running) { actions.resume(running.game.id); return; }
      set({ template: structuredClone(t), selected: players.filter(id => state.players.some(p => p.id === id)), teamMode: false, teamOf: {}, pendingSave: false, pendingMatch: { eventId, matchId: fixtureId ?? null } });
      actions.start();
    },
    /** Duell von Hand eintragen ('a', 'b', 'draw') oder zurücknehmen (null) */
    leagueFixture(eventId: string, fixtureId: string, result: 'a' | 'b' | 'draw' | null) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      actions.saveLeague(e, setFixture(e.league, fixtureId, result));
    },
    /** Offenes Duell auf einen anderen Spieltag verlegen */
    leagueMove(eventId: string, fixtureId: string, day: number) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const l = moveFixture(e.league, fixtureId, day); if (l === e.league) return;
      actions.saveLeague(e, l); haptic();
      const d = l.schedule!.find(f => f.id === fixtureId)!.day;
      toast(tr(`Auf Spieltag ${d} verlegt`, `Moved to matchday ${d}`));
    },
    leagueRecord(eventId: string, fixtureId: string, h: HistGame) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const l = recordFixture(e.league, fixtureId, h.id, h.results.map(r => ({ playerId: r.playerId, place: r.place }))); if (l === e.league) return;
      actions.saveLeague(e, l);
      // Weitere Partie für ein schon entschiedenes Duell: die Leitung wählt auf der Serienseite
      const f = l.schedule?.find(x => x.id === fixtureId);
      if (f?.alt?.includes(h.id)) {
        const n = (id: string) => state.players.find(p => p.id === id)?.name ?? '?';
        toast(tr(`Zweite Partie für ${n(f.a)} gegen ${n(f.b)}`, `Second game for ${n(f.a)} vs. ${n(f.b)}`));
      }
    },
    saveLeague(e: GameEvent, l: League) {
      const next = { ...e, league: l, updatedAt: clock.now() };
      actions.updateEventRaw(next);
      actions.leagueCheckEnd(next.id);
    },
    /** Spielplan durch: die Serie endet, der Sieger steht fest */
    leagueCheckEnd(id: string) {
      const e = state.events.find(x => x.id === id); if (!e?.league || !e.active || !planDone(e.league)) return;
      const rows = leagueTable(e.league), pl = leaguePlaces(rows);
      const champs = rows.filter((_, i) => pl[i] === 1).map(r => state.players.find(p => p.id === r.playerId)?.name ?? '');
      actions.endEvent(id);
      haptic('success');
      toast(champs.length > 1 ? tr(`${names(champs)} gewinnen die Serie`, `${names(champs)} win the series`) : tr(`${champs[0]} gewinnt die Serie`, `${champs[0]} wins the series`));
    },
    /** Serie beenden: sie bekommt ihre Abschlussseite */
    endEvent(id: string) {
      const old = state.events.find(e => e.id === id); if (!old) return;
      const e = { ...old, active: false, endedAt: clock.now(), updatedAt: clock.now() };
      set({ events: state.events.map(x => (x.id === id ? e : x)) });
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    updateEvent(id: string, patch: Partial<Pick<GameEvent, 'name' | 'points' | 'banner' | 'bannerPhoto' | 'bannerSrc' | 'bannerCrop' | 'minGames' | 'bestOf'>>) {
      const old = state.events.find(e => e.id === id); if (!old) return;
      if (patch.name !== undefined && !patch.name.trim()) return;
      const e = { ...old, ...patch, updatedAt: clock.now() };
      set({ events: state.events.map(x => (x.id === id ? e : x)), history: patch.name ? state.history.map(h => (h.eventId === id ? { ...h, occasion: e.name } : h)) : state.history });
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    /** Serie löschen: ihre Partien bleiben im Verlauf, gehören aber zu keiner Serie mehr */
    deleteEvent(id: string) {
      const old = state.events.find(e => e.id === id); if (!old) return;
      const t = clock.now();
      const e = { ...old, active: false, deletedAt: t, updatedAt: t };
      set({
        events: state.events.filter(x => x.id !== id),
        // Partien bleiben; gehören sie noch zu einer weiteren Serie, wird die zur Hauptserie
        history: state.history.map(h => {
          if (!inEvent(h, id)) return h;
          const rest = eventsOf(h).filter(x => x !== id), first = rest[0] ? state.events.find(x => x.id === rest[0]) : undefined;
          const { alsoIn: _x, ...base } = h; void _x;
          return { ...base, eventId: first?.id ?? null, occasion: first?.name ?? null, ...(rest.length > 1 ? { alsoIn: rest.slice(1) } : {}) };
        }),
        screen: state.screen === 'series' ? 'events' : state.screen, series: null,
      });
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      try { if (localStorage.getItem('pz:lastEvent') === id) localStorage.removeItem('pz:lastEvent'); } catch { /* egal */ }
      toast(tr(`${old.name} gelöscht`, `${old.name} deleted`));
    },
    /** Partie im Verlauf einer Serie zuordnen oder lösen */
    /** Partien bleiben im Verlauf, gehören aber zu keiner Serie mehr (nach Zurücknehmen im Turnier) */
    unlinkGames(ids: string[]) {
      const drop = new Set(ids.filter(id => state.history.some(h => h.id === id && h.eventId))); if (!drop.size) return;
      set({ history: state.history.map(h => (drop.has(h.id) ? { ...h, eventId: null, occasion: null } : h)) });
      for (const id of drop) repo.setGameEvent(id, null, clock.now()).catch(() => undefined);
    },
    /** Partie aus einer Serie nehmen (bleibt im Verlauf). Als Leitung einer gemeinsamen Serie mit Vermerk in der Serie,
     *  damit sie auf allen Geräten herausfällt; wer sie eingetragen hat, vermerkt es an der Partie (leftFrom). */
    async removeFromSeries(gameId: string, eventId: string, how: 'local' | 'lead' | 'scorer'): Promise<void> {
      const e = state.events.find(x => x.id === eventId);
      if (how === 'lead' && e) {
        const id = toUuid(gameId);
        if (!e.removed?.includes(id)) actions.updateEventRaw({ ...state.events.find(x => x.id === eventId)!, removed: [...(e.removed ?? []), id], updatedAt: clock.now() });
      }
      if (how === 'scorer') await repo.setLeftFrom?.(gameId, toUuid(eventId), clock.now()).catch(() => undefined);
      await actions.unlinkFrom(gameId, eventId);
    },
    /** Partie gehört nicht mehr zu dieser Serie: Duell oder Tisch wieder offen, weitere Serien bleiben */
    async unlinkFrom(gameId: string, eventId: string): Promise<void> {
      const h = [...state.history, ...state.kept].find(x => x.id === gameId); if (!h || !inEvent(h, eventId)) return;
      const e = state.events.find(x => x.id === eventId);
      if (e?.league?.schedule) { const l = dropFixtureGame(e.league, gameId); if (l !== e.league) actions.saveLeague(e, l); }
      if (h.eventId === eventId) actions.leaveBracket(gameId);
      const rest = eventsOf(h).filter(x => x !== eventId);
      const patch = (x: HistGame): HistGame => { const { alsoIn: _a, ...r } = x; void _a; return { ...r, eventId: rest[0] ?? null, occasion: rest[0] ? state.events.find(v => v.id === rest[0])?.name ?? null : null, ...(rest.length > 1 ? { alsoIn: rest.slice(1) } : {}) }; };
      set({ history: state.history.map(x => (x.id === gameId ? patch(x) : x)), kept: state.kept.filter(x => x.id !== gameId) });
      await repo.setGameEvent(gameId, rest[0] ?? null, clock.now(), rest.slice(1)).catch(() => undefined);
    },
    /** Eigene Spiele anderer, bei denen ich mitgespielt habe, kommen zu meinen eigenen Spielen (außer ich habe sie gelöscht) */
    async adoptTemplates(me: string): Promise<number> {
      // Nur Partien anderer (vom Server, angelegt von einem anderen Konto); eigene Einmal-Partien bleiben Einmal-Partien
      const rules = (await repo.gameRules?.(me).catch(() => [] as Template[])) ?? [];
      const have = new Set([...state.templates.map(t => t.key), ...state.goneKeys]);
      const now = clock.now(), add: Template[] = [];
      for (const r of rules) {
        if (!r?.custom || r.saved === false || have.has(r.key) || gameDef(r.key)) continue;
        const { saved: _s, ...t } = structuredClone(r); void _s;
        add.push({ ...t, createdAt: now, updatedAt: now, lastUsedAt: null }); have.add(r.key);
      }
      for (const t of add) saveTemplate(t);
      return add.length;
    },
    /** Liga: Leitung wählt, welche von mehreren Partien für das Duell zählt */
    leaguePick(eventId: string, fixtureId: string, gameId: string) {
      const e = state.events.find(x => x.id === eventId); if (!e?.league) return;
      const h = withKept(state).find(x => x.id === gameId); if (!h) return;
      const l = pickFixtureGame(e.league, fixtureId, gameId, h.results.map(r => ({ playerId: r.playerId, place: r.place })));
      if (l !== e.league) { actions.saveLeague(e, l); haptic(); }
    },
    /** Partie verlässt ihr Turnier (gelöscht oder umgehängt): Tisch neu rechnen, Abhängiges fällt weg */
    leaveBracket(gameId: string) {
      const h = state.history.find(x => x.id === gameId), e = h?.eventId ? state.events.find(x => x.id === h.eventId) : undefined;
      // Liga: das Duell der Partie ist wieder offen
      if (e?.league?.schedule) { const l = dropFixtureGame(e.league, gameId); if (l !== e.league) actions.saveLeague(e, l); }
      if (!e?.bracket || !matchOfGame(e.bracket, gameId)) return;
      const places = (id: string) => state.history.find(x => x.id === id)?.results.map(r => ({ playerId: r.playerId, place: r.place }));
      const { bracket, games } = removeGame(e.bracket, gameId, places, clock.uid);
      actions.updateEventRaw({ ...e, bracket, updatedAt: clock.now() });
      actions.unlinkGames(games.filter(id => id !== gameId));
    },
    setGameEvent(gameId: string, eventId: string | null, also: string[] = []) {
      const old = state.history.find(h => h.id === gameId);
      if (old?.eventId && old.eventId !== eventId) actions.leaveBracket(gameId);
      const ev = eventId ? state.events.find(e => e.id === eventId) : undefined;
      const more = ev ? [...new Set(also)].filter(id => id !== ev.id && state.events.some(e => e.id === id && !e.bracket)) : [];
      set({ history: state.history.map(h => { if (h.id !== gameId) return h; const { alsoIn: _x, ...rest } = h; void _x; return { ...rest, eventId: ev?.id ?? null, occasion: ev?.name ?? null, ...(more.length ? { alsoIn: more } : {}) }; }) });
      repo.setGameEvent(gameId, ev?.id ?? null, clock.now(), more).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    /** Partie aus dem Verlauf löschen; Statistik rechnet ohne sie. keep: zählt weiter in ihrer Serie */
    deleteHistoryGame(id: string, keep = false) { actions.deleteHistoryGames([id], keep); },
    /** Mehrere Partien löschen (Auswahl im Verlauf); sie landen im Papierkorb */
    deleteHistoryGames(ids: string[], keep = false) {
      const gone = state.history.filter(x => ids.includes(x.id)); if (!gone.length) return;
      // Bleibt sie in der Serie, bleibt auch ihr Ergebnis dort (Liga, Turnier)
      for (const h of gone) if (!keep || !h.eventId) actions.leaveBracket(h.id);
      set({ history: state.history.filter(x => !ids.includes(x.id)), detail: null });
      const t = clock.now();
      // Nach dem Speichern den Verlauf neu setzen: der Papierkorb lädt dann die frisch gelöschten mit
      Promise.all(gone.map(h => repo.deleteGame(h.id, t, keep && !!(h.eventId || h.alsoIn?.length)))).then(() => set({ history: state.history.slice() })).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      toast(gone.length === 1 ? tr(`${gone[0].name} gelöscht`, `${gone[0].name} deleted`) : tr(`${gone.length} Partien gelöscht`, `${gone.length} games deleted`));
    },
    /** Gelöschte Partien (Papierkorb) */
    loadTrash(): Promise<HistGame[]> { return repo.loadHistory(true).then(l => named(l, state.templates)).catch(() => []); },
    /** Partien aus dem Papierkorb zurückholen */
    async restoreHistoryGames(ids: string[]) {
      if (!repo.restoreGame || !ids.length) return;
      const t = clock.now();
      try { for (const id of ids) await repo.restoreGame(id, t); set({ history: named(await repo.loadHistory(), state.templates) }); }
      catch { toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')); return; }
      toast(ids.length === 1 ? tr('Partie zurückgeholt', 'Game restored') : tr(`${ids.length} Partien zurückgeholt`, `${ids.length} games restored`));
    },
    openSeries(id: string) { set({ screen: 'series', series: { id, sort: 'perf' }, detail: null }); },
    setSeriesSort(sort: SeriesSort) { if (state.series) set({ series: { ...state.series, sort } }); },
    closeSeries() { set({ screen: 'events', series: null }); },
    openDetail(id: string | null) { set({ detail: id }); },
    /** Titelseite eines Abends öffnen oder schließen */
    openFront(day: string | null) { set({ front: day }); },
    /** Revanche: dasselbe Spiel mit denselben Spielern */
    rematch(gameId: string) {
      const h = state.history.find(x => x.id === gameId); if (!h) return;
      const t = gameDef(h.key)?.template ?? state.templates.find(x => x.key === h.key); if (!t) return;
      const ids = h.results.map(r => r.playerId).filter(id => state.players.some(p => p.id === id));
      set({ template: structuredClone(t), pendingSave: false, editKey: null, selected: ids, screen: 'players', profile: null });
    },
    openProfile(id: string) { set({ screen: 'profile', profile: { id, time: 'all', key: null, vs: [] } }); },
    setProfile(patch: Partial<ProfileView>) { if (state.profile) set({ profile: { ...state.profile, ...patch } }); },
    discardGame(quiet = false) {
      const g = state.game; if (!g) return;
      const t = clock.now();
      persist({ ...g, game: { ...g.game, status: 'abandoned', updatedAt: t, deletedAt: t } });
      const tn = tournamentOf(g);
      set({ bidBar: null, game: null, undo: [], sheet: null, page: -1, edit: null, ...(tn ? { screen: 'series' as const, series: { id: tn, sort: 'perf' as const }, detail: null } : { screen: 'home' as const }) });
      if (!quiet || anyScore(g)) toast(tr('Partie verworfen', 'Game discarded'));
    },
    /** Kurze Meldung (z. B. aus der Oberfläche) */
    notify(text: string) { toast(text); },
    /** Spieler löschen: verschwindet aus Auswahl und Liste, der Name bleibt im Verlauf */
    deletePlayer(id: string) {
      const p = state.players.find(x => x.id === id); if (!p || isLockedFriend(p, state.friendIds)) return;
      if ([state.game, ...state.parked].some(x => x && playsIn(x, id))) { toast(tr(`${p.name} spielt gerade mit`, `${p.name} is in a running game`)); return; }
      const t = clock.now(), gone = { ...p, updatedAt: t, deletedAt: t };
      const selected = state.selected.filter(x => x !== id);
      writeLast(readLast().filter(x => x !== id));
      set({ players: state.players.filter(x => x.id !== id), formerPlayers: [...state.formerPlayers, gone], selected, screen: 'people', profile: null, editPlayer: null });
      repo.savePlayer(gone).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      toast(tr(`${p.name} gelöscht`, `${p.name} deleted`));
    },
    /** Zwei Spieler zu einem (doppelt angelegt): die Partien von drop zählen danach für keep, drop verschwindet.
     *  Nicht, wenn beide in derselben Partie saßen oder drop gerade mitspielt. */
    async mergePlayer(dropId: string, keepId: string) {
      const drop = state.players.find(x => x.id === dropId), keep = state.players.find(x => x.id === keepId);
      if (!drop || !keep || dropId === keepId || isFriendP(drop) || isFriendP(keep) || drop.self || !repo.mergePlayers) return;
      if ([state.game, ...state.parked].some(x => x && playsIn(x, dropId))) { toast(tr(`${drop.name} spielt gerade mit`, `${drop.name} is in a running game`)); return; }
      if (state.history.some(g => g.results.some(r => r.playerId === dropId) && g.results.some(r => r.playerId === keepId))) {
        toast(tr(`${drop.name} und ${keep.name} haben schon zusammen gespielt`, `${drop.name} and ${keep.name} have played together`)); return;
      }
      writeLast(readLast().filter(x => x !== dropId));
      // Über die Spielerliste ins Profil des Bleibenden: Zurück führt nicht zum verschwundenen Spieler
      set({ selected: state.selected.filter(x => x !== dropId), screen: 'people', profile: null, editPlayer: null, detail: null, front: null });
      set({ screen: 'profile', profile: { id: keepId, time: 'all', key: null, vs: [] } });
      try { await repo.mergePlayers(dropId, keepId, clock.now()); }
      catch { toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')); return; }
      await actions.reloadFromDb();
      toast(tr(`${drop.name} gehört jetzt zu ${keep.name}`, `${drop.name} is now part of ${keep.name}`));
    },
    /** Spieler umbenennen (Name bleibt eindeutig) */
    renamePlayer(id: string, raw: string) {
      const name = raw.trim().slice(0, 18), p = state.players.find(x => x.id === id);
      if (!p || isLockedFriend(p, state.friendIds) || !name || name === p.name) return;
      if (state.players.some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) { toast(tr(`${name} gibt es schon`, `${name} already exists`)); return; }
      const np = { ...p, name, updatedAt: clock.now() };
      const g = state.game && { ...state.game, players: state.game.players.map(x => (x.id === id ? { ...x, name } : x)) };
      set({ players: state.players.map(x => (x.id === id ? np : x)), game: g });
      repo.savePlayer(np).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    openPlayerEdit(id: string) { set({ screen: 'playerEdit', editPlayer: id }); },
    /** Community: Freunde ohne lokalen Spieler bekommen einen, damit man sie wie alle anderen auswählen kann */
    async ensureFriendPlayers(friends: { id: string; name: string; color: string | null }[]) {
      const t = clock.now();
      const ids = friends.map(f => f.id);
      if (ids.join() !== state.friendIds.join()) set({ friendIds: ids });
      // Auch in der Datenbank nachsehen: eine gerade empfangene Partie kann den Freund schon verknüpft haben (Mitspielen per QR)
      const stored = await repo.loadPlayers().catch(() => [] as Player[]);
      const known = (id: string) => state.players.some(p => p.linkedUserId === id) || stored.some(p => !p.deletedAt && p.linkedUserId === id);
      const add = friends.filter(f => !known(f.id)).map((f, i): Player => ({
        id: clock.uid(), name: f.name.slice(0, 18), color: f.color ?? PLAYER_COLORS[(state.players.length + i) % PLAYER_COLORS.length], linkedUserId: f.id, createdAt: t, updatedAt: t }));
      // Name und Farbe bestimmt der Freund selbst (sein Profil), nicht dieses Gerät
      const upd = state.players.flatMap(p => {
        const f = isFriendP(p) ? friends.find(x => x.id === p.linkedUserId) : undefined;
        const name = f?.name.trim().slice(0, 18), color = f?.color ?? p.color;
        return f && name && (name !== p.name || color !== p.color) ? [{ ...p, name, color, updatedAt: t }] : [];
      });
      if (upd.length) {
        set({ players: state.players.map(p => upd.find(u => u.id === p.id) ?? p) });
        await Promise.all(upd.map(p => repo.savePlayer(p).catch(() => undefined)));
      }
      if (!add.length) return;
      set({ players: [...state.players, ...add] });
      // Erst gespeichert, dann abholen: sonst legte eine ankommende Partie denselben Freund ein zweites Mal an
      await Promise.all(add.map(p => repo.savePlayer(p).catch(() => undefined)));
    },
    /** Community: neuen Stand einer gemeinsamen Partie aus der Spieldatenbank übernehmen (src/sync/live.ts) */
    async applyShared(gameId: string, discarded = false) {
      const [running, players] = await Promise.all([repo.loadRunningGames(), repo.loadPlayers()]);
      const gs = running.find(x => x.game.id === gameId);
      if (!gs) {
        // Auf einem anderen Gerät beendet: hier nicht weiter eintragen können
        const wasOpen = state.game?.game.id === gameId;
        if (wasOpen) set({ game: null, undo: [], sheet: null, edit: null, bidBar: null, screen: 'home' });
        if (state.parked.some(x => x.game.id === gameId)) set({ parked: state.parked.filter(x => x.game.id !== gameId) });
        if (wasOpen) toast(discarded ? tr('Partie verworfen', 'Game discarded') : tr('Partie beendet', 'Game finished'));
        await actions.settleRemote();
        await actions.resettle(gameId);
        set({ players, history: named(await repo.loadHistory(), state.templates) });
        // Turnier- oder Ligapartie, die auf einem anderen Gerät zu Ende ging: Ergebnis hier eintragen
        // (doppelt schadet nicht; bei der Leitung geht der neue Stand dann an alle)
        const h = state.history.find(x => x.id === gameId), ev = h?.matchId ? state.events.find(e => e.id === h.eventId) : undefined;
        if (h?.matchId && ev?.kind === 'turnier' && ev.bracket) actions.bracketRecord(ev.id, h.matchId, h);
        if (h?.matchId && ev?.league?.schedule) actions.leagueRecord(ev.id, h.matchId, h);
        // Aus der Serie genommen (von wer eingetragen hat oder von der Leitung): ihr Duell ist wieder offen
        const hk = h ?? state.kept.find(x => x.id === gameId);
        for (const e of state.events) {
          if (!hk || !e.league?.schedule?.some(f => f.games?.includes(gameId) || f.alt?.includes(gameId)) || inEvent(hk, e.id)) continue;
          const l = dropFixtureGame(e.league, gameId); if (l !== e.league) actions.saveLeague(e, l);
        }
        return;
      }
      // Eigene Zettel: die eigenen Felder aus dem Stand hier (eine gerade gemachte Eingabe ist vielleicht noch nicht gespeichert)
      const cur = state.game?.game.id === gameId ? state.game : null;
      const mix = cur && (state.ownOnly || state.othersOwn.length)
        ? { ...gs, entries: [...cur.entries.filter(x => !blocked(x.playerId)), ...gs.entries.filter(x => blocked(x.playerId))] } : gs;
      if (cur) set({ players, game: mix });
      else if (state.parked.some(x => x.game.id === gameId)) set({ players, parked: state.parked.map(x => (x.game.id === gameId ? gs : x)) });
      else if (!state.game) set({ players, game: gs });
      else set({ players, parked: [...state.parked, gs] });
    },
    /** Fertige Partien von anderen Geräten bekommen hier ihr Endergebnis, damit sie im Verlauf und in der Statistik zählen */
    async settleRemote(): Promise<number> {
      const open = (await repo.loadUnsettled?.()) ?? [];
      // Zeitpunkt der Partie bleibt, der Zeitstempel ist jetzt: sonst übergeht die Kontosicherung diese Ergebnisse
      const now = clock.now();
      const results = open.filter(anyScore).flatMap(f => resultsOf(f, ranking(f), f.game.finishedAt || f.game.updatedAt)).map(r => ({ ...r, updatedAt: now }));
      if (!results.length) return 0;
      await repo.saveResults(results);
      set({ history: named(await repo.loadHistory(), state.templates) });
      return open.length;
    },
    /** Fertige Partie kam vom Server vollständiger an: Endergebnis neu rechnen, falls sich Punkte oder Plätze ändern */
    async resettle(gameId: string): Promise<boolean> {
      const f = await repo.loadFinished?.(gameId);
      if (!f || !f.results.length || !anyScore(f.state)) return false;
      const t = f.state.game.finishedAt || f.state.game.updatedAt;
      const fresh = resultsOf(f.state, ranking(f.state), t);
      const key = (l: Result[]) => l.map(r => `${r.playerId}:${r.total}:${r.place}`).sort().join('|');
      if (key(fresh) === key(f.results)) return false;
      await repo.replaceResults?.(gameId, fresh, clock.now());
      return true;
    },
    /** Community: Serie vom Server übernehmen (src/sync/seriesSync.ts), samt neu angelegter Spieler */
    /** Kontosicherung (src/sync/backup.ts): Stand eines anderen Geräts ist in der Datenbank, alles neu laden.
     *  Die offene Partie bleibt offen, außer sie wurde inzwischen beendet. */
    async reloadFromDb() {
      // Fertige Partien ohne Endergebnis (ein anderes Gerät war noch nicht so weit) hier abrechnen
      await actions.settleRemote().catch(() => 0);
      const [players, running, templates, hist, events, goneKeys, formerPlayers, tallies] = await Promise.all([
        repo.loadPlayers(), repo.loadRunningGames(), repo.loadTemplates(), repo.loadHistory(), repo.loadEvents(),
        repo.loadDeletedTemplateKeys(), repo.loadDeletedPlayers(), repo.loadTallies?.() ?? Promise.resolve([])]);
      const history = named(hist, templates);
      const open = state.game?.game.id;
      const g = open ? running.find(x => x.game.id === open) ?? null : null;
      const done = !!open && !g && history.some(h => h.id === open);
      set({ players, templates, history, events, goneKeys, formerPlayers, tallies,
        game: open && !done ? g ?? state.game : null,
        parked: running.filter(x => x.game.id !== open),
        ...(done ? { screen: 'home' as const, undo: [], sheet: null, edit: null, bidBar: null } : {}) });
    },
    applySharedEvent(e: GameEvent, created: Player[]) {
      const known = state.events.some(x => x.id === e.id);
      set({ players: created.length ? [...state.players, ...created] : state.players,
        events: known ? state.events.map(x => (x.id === e.id ? e : x)) : [...state.events, e] });
      created.forEach(p => repo.savePlayer(p).catch(() => undefined));
      repo.saveEvent(e).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      // Von der Leitung aus der Serie genommen: hier auch lösen (bleibt im Verlauf)
      const out = new Set(e.removed ?? []);
      if (out.size) for (const h of [...state.history, ...state.kept]) if (inEvent(h, e.id) && out.has(toUuid(h.id))) actions.unlinkFrom(h.id, e.id);
    },
    /** Lokalen Spieler mit dem Konto eines Freundes verbinden (Community, docs/KONTO.md) */
    linkPlayer(id: string, userId: string | null) {
      // Ein Freund mit Konto gehört sich selbst: nicht weiter übertragen oder lösen
      const p = state.players.find(x => x.id === id); if (!p || isFriendP(p)) return;
      const np = { ...p, linkedUserId: userId, updatedAt: clock.now() };
      set({ players: state.players.map(x => (x.id === id ? np : x)) });
      repo.savePlayer(np).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    /** Farbe ändern (auch in der laufenden Partie) */
    setPlayerColor(id: string, color: string) {
      const p = state.players.find(x => x.id === id); if (!p || isLockedFriend(p, state.friendIds) || p.color === color) return;
      const np = { ...p, color, updatedAt: clock.now() };
      const g = state.game && { ...state.game, players: state.game.players.map(x => (x.id === id ? { ...x, color } : x)) };
      set({ players: state.players.map(x => (x.id === id ? np : x)), game: g });
      repo.savePlayer(np).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
      if (g) persist(g);
    },
    /** Tier-Avatar wählen ('none' = Buchstabe) */
    setPlayerAnimal(id: string, animal: string) {
      const p = state.players.find(x => x.id === id); if (!p || isLockedFriend(p, state.friendIds) || p.animal === animal) return;
      const np = { ...p, animal, updatedAt: clock.now() };
      set({ players: state.players.map(x => (x.id === id ? np : x)) });
      repo.savePlayer(np).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    /** Foto setzen oder entfernen */
    setPlayerPhoto(id: string, photo: string | null, src: string | null = null, crop: PhotoCrop | null = null) {
      const p = state.players.find(x => x.id === id); if (!p || isLockedFriend(p, state.friendIds)) return;
      const np = { ...p, photo, photoSrc: photo ? src : null, photoCrop: photo ? crop : null, updatedAt: clock.now() };
      set({ players: state.players.map(x => (x.id === id ? np : x)) });
      repo.savePlayer(np).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device')));
    },
    /** Sich selbst als Spieler markieren (null: niemand) */
    setSelf(id: string | null) {
      const t = clock.now();
      const changed = state.players.filter(p => !!p.self !== (p.id === id)).map(p => ({ ...p, self: p.id === id, updatedAt: t }));
      if (!changed.length) return;
      set({ players: state.players.map(p => changed.find(c => c.id === p.id) ?? p) });
      changed.forEach(p => repo.savePlayer(p).catch(() => toast(tr('Speichern auf dem Gerät nicht möglich', 'Could not save on this device'))));
    },
    /** Neuen Spieler anlegen und gleich als „Das bin ich“ markieren */
    async addSelf(rawName: string) {
      const name = rawName.trim().slice(0, 18); if (!name) return;
      const existing = state.players.find(p => p.name.toLowerCase() === name.toLowerCase());
      if (!existing) await actions.addPlayer(name, false);
      const p = state.players.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (p) actions.setSelf(p.id);
    }
  };

  return {
    get, actions,
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
  };
}

export type Store = ReturnType<typeof createStore>;

let current: Store | null = null;
export function setAppStore(s: Store) { current = s; }
export function useApp(): AppState {
  const s = current!;
  return useSyncExternalStore(s.subscribe, s.get);
}
export const act = () => current!.actions;
/** Verlauf für Serienansichten: samt lokal gelöschter Partien, die in ihrer Serie weiter zählen
 *  (außer die Leitung hat sie inzwischen aus der Serie genommen) */
export function withKept(s: Pick<AppState, 'history' | 'kept' | 'events'>): HistGame[] {
  if (!s.kept.length) return s.history;
  const out = s.kept.filter(k => !s.events.some(e => inEvent(k, e.id) && e.removed?.includes(toUuid(k.id))));
  return out.length ? [...s.history, ...out].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)) : s.history;
}
export function useSeriesHistory(): HistGame[] {
  const s = useApp();
  return useMemo(() => withKept(s), [s.history, s.kept, s.events]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Aktueller Zustand außerhalb von React (Community-Abgleich) */
export const appState = () => current!.get();

/** Nur die ID von „Das bin ich“: rendert neu, wenn sie sich ändert, nicht bei jeder Eingabe */
/** Freund mit eigenem Konto: nur er selbst ändert Name, Farbe und Bild */
export const isFriendP = (p: Pick<Player, 'linkedUserId' | 'self'>) => !!p.linkedUserId && !p.self;
/** Gesperrt: Freund des angemeldeten Kontos. Name, Farbe und Bild bestimmt er selbst. */
export const isLockedFriend = (p: Pick<Player, 'linkedUserId' | 'self'>, friendIds: string[]) => isFriendP(p) && friendIds.includes(p.linkedUserId!);

/** Gewähltes Tier eines Spielers aus der aktuellen Liste (Partien speichern nur Kopien der Spieler) */
export function usePlayerAnimal(id: string | undefined): string | null | undefined {
  const s = current!;
  return useSyncExternalStore(s.subscribe, () => (id ? s.get().players.find(p => p.id === id)?.animal : undefined));
}

export function useSelfId(): string | undefined {
  const s = current!;
  return useSyncExternalStore(s.subscribe, () => s.get().players.find(p => p.self)?.id);
}
