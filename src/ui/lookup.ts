import { shown, LOCALE, tr } from '../i18n';
import type { Player } from '../model/types';
import { GAMES } from '../game/games';
import { inEvent } from '../game/stats';
import { GAME_ART, ownArt } from './art';

/** Gewähltes Aussehen eigener Spiele (aus den Vorlagen, von der App gesetzt) */
let looks: Record<string, { look?: { color: string; pattern: string }; base?: string } | undefined> = {};
export function registerLooks(tpls: { key: string; params?: { look?: { color: string; pattern: string }; base?: string } }[]) {
  looks = Object.fromEntries(tpls.map(t => [t.key, t.params]));
}
/** Icon und Farbton eines Spiels; eigene Spiele bekommen ihr eigenes Icon */
export function iconFor(key: string, name = ''): { icon: string; tint: string } {
  const def = GAMES.find(g => g.template.key === key);
  if (def && GAME_ART[key]) return { icon: GAME_ART[key].icon, tint: def.tint };
  const c = ownArt(key, name, looks[key]);
  return { icon: c.icon, tint: c.tint };
}

/** Gelöschte Spieler, damit ihr Name im Verlauf bleibt (von der App gesetzt) */
let former: Player[] = [];
export const registerFormer = (list: Player[]) => { former = list; };
/** Turnier-Teams: treten wie Spieler an, Name und Farbe kommen aus dem Turnier */
const teams = new Map<string, { id: string; name: string; color: string }>();
export const registerTeams = (list: { id: string; name: string; color: string }[]) => { for (const t of list) teams.set(t.id, t); };
export const playerOf = (players: Player[], id: string): Pick<Player, 'name' | 'color' | 'photo' | 'self'> & { id?: string } =>
  players.find(p => p.id === id) ?? former.find(p => p.id === id) ?? teams.get(id) ?? { name: tr('Unbekannt', 'Unknown'), color: '#c9c6dc' };

export const dateLong = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
export const dateShort = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
export const monthOf = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });

/** Serien, zuletzt bespielte oder angelegte zuerst */
export function recentEvents<E extends { id: string; createdAt: string }>(events: E[], history: { eventId?: string | null; finishedAt: string }[]): E[] {
  const last = (e: E) => history.filter(h => inEvent(h, e.id)).reduce((m, h) => (h.finishedAt > m ? h.finishedAt : m), e.createdAt);
  return [...events].sort((a, b) => last(b).localeCompare(last(a)));
}

/** Zeitraum einer Serie, z. B. „Mai bis Juni 2026“ oder „12. März 2026“ */
export function spanOf(dates: string[]): string {
  if (!dates.length) return '';
  const s = [...dates].sort(), a = new Date(s[0]), b = new Date(s[s.length - 1]);
  if (a.toDateString() === b.toDateString()) return dateLong(s[0]);
  const m = (d: Date, y: boolean) => d.toLocaleDateString(LOCALE, y ? { month: 'long', year: 'numeric' } : { month: 'long' });
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return m(a, true);
  return `${m(a, a.getFullYear() !== b.getFullYear())}${tr(' bis ', ' to ')}${m(b, true)}`;
}

/** Leistung als Faktor der Erwartung, z. B. „1,6×“ */
export const fmtPerf = (x: number) => x.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×';

/** Namen als Aufzählung: „Anna“, „Anna und Ben“, „Anna, Ben und Clara“ (ohne Doppelte) */
export function nameList(list: string[]): string {
  const l = [...new Set(list)];
  return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + tr(' und ', ' and ') + l[l.length - 1];
}

/** Einheit zum Anzeigen (gespeichert wird der deutsche Name, z. B. „Platz“) */
export const unitName = (u: string): string => shown(u);
