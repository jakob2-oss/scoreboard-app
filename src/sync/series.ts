import type { GameEvent, Player } from '../model/types';
import { inEvent, type HistGame } from '../game/stats';
import { toUuid, uuidFrom } from './map';

/** Gemeinsame Serien und Turniere (docs/KONTO.md, Schritt 6). Reine Umrechnung, keine Datenbank.
 *  Spieler-IDs sind je Gerät verschieden. Darum stehen in der Serie statt lokaler IDs Personen-Referenzen,
 *  dazu eine Liste der Personen mit Konto (user_id) oder Name. Fotos bleiben auf dem Gerät. */

export interface SeriesPerson { ref: string; user_id: string | null; name: string; color: string | null }
export interface RemoteSeries {
  id: string; name: string; game_key: string | null; kind: 'series' | 'tournament';
  settings: { event: Record<string, unknown>; people: SeriesPerson[] }; updated_at: string;
  owner_id?: string | null;
}

const LOCAL_ONLY = ['bannerPhoto', 'bannerSrc', 'bannerCrop'] as const;

/** Alle Spieler der Serie: deren ID in der Serie vorkommt (Teilnehmer, Turnierbaum, Liga) oder die in ihren Partien
 *  mitgespielt haben. Eine einfache Serie nennt ihre Spieler nicht selbst, sie ergeben sich nur aus den Partien. */
export function peopleOf(ev: GameEvent, players: Player[], history: HistGame[] = []): Player[] {
  const json = JSON.stringify(ev);
  const played = new Set(history.filter(g => inEvent(g, ev.id)).flatMap(g => g.results.map(r => r.playerId)));
  return players.filter(p => played.has(p.id) || json.includes(`"${p.id}"`));
}

/** Ersetzt ganze JSON-Strings: "alt" wird zu "neu", Teilstücke bleiben unberührt. */
function swapIds(json: string, map: Map<string, string>): string {
  return json.replace(/"((?:[^"\\]|\\.)*)"/g, (m, s: string) => (map.has(s) ? `"${map.get(s)}"` : m));
}

/** `banner`: verkleinertes Titelbild für die Mitglieder (null: keins, undefined: nicht mitschicken) */
export function eventToRemote(ev: GameEvent, players: Player[], userOf: (p: Player) => string | null, history: HistGame[] = [],
  banner?: string | null): RemoteSeries {
  const sid = toUuid(ev.id);
  const people = peopleOf(ev, players, history);
  const map = new Map(people.map(p => [p.id, uuidFrom('person', sid, p.id)]));
  const plain: Record<string, unknown> = { ...ev };
  for (const k of LOCAL_ONLY) delete plain[k];
  delete plain.id;
  // Läuft die Serie? Geht immer mit, damit sie bei allen oben unter den laufenden steht
  plain.active = !!ev.active;
  if (banner !== undefined) plain.sharedBanner = banner;
  const event = JSON.parse(swapIds(JSON.stringify(plain), map)) as Record<string, unknown>;
  return {
    id: sid, name: (ev.name || '?').slice(0, 80), game_key: null, kind: ev.kind === 'turnier' ? 'tournament' : 'series',
    settings: { event, people: people.map(p => ({ ref: map.get(p.id)!, user_id: userOf(p), name: p.name.slice(0, 40), color: p.color ?? null })) },
    updated_at: ev.updatedAt
  };
}

/** Konten der Mitglieder: alle Personen mit Konto, außer mir. */
export const membersOf = (r: RemoteSeries, me: string) =>
  [...new Set(r.settings.people.map(p => p.user_id).filter((u): u is string => !!u && u !== me))];

/** Serie vom Server zurück. `playerFor` ordnet eine Person einem lokalen Spieler zu (oder legt ihn an). */
export function remoteToEvent(r: RemoteSeries, playerFor: (p: SeriesPerson) => string, old?: GameEvent): GameEvent {
  const map = new Map(r.settings.people.map(p => [p.ref, playerFor(p)]));
  const ev = JSON.parse(swapIds(JSON.stringify(r.settings.event), map)) as GameEvent;
  const keep: Partial<GameEvent> = {};
  if (old) for (const k of LOCAL_ONLY) if (old[k] !== undefined) (keep as Record<string, unknown>)[k] = old[k];
  // Läuft: beendet die Leitung, endet sie hier auch. Neu empfangen oder wieder geöffnet läuft sie (steht beim Beenden
  // einer Partie zur Wahl), außer die Leitung hat sie pausiert. Sonst gilt der Wert der Leitung, nur hier von Hand
  // pausiert bleibt pausiert. Ältere Fassungen schicken den Wert nicht: dann bleibt der eigene Stand.
  const sent = (r.settings.event as { active?: unknown }).active;
  const active = ev.endedAt ? false : !old || old.endedAt ? sent !== false : sent === undefined ? old.active : !!sent && old.active !== false;
  // Titelbild der Leitung (verkleinert). Ältere Fassungen schicken keins: dann bleibt das eigene
  const shared = ev as GameEvent & { sharedBanner?: string | null };
  if ('sharedBanner' in shared) {
    const b = shared.sharedBanner ?? null; delete shared.sharedBanner;
    Object.assign(keep, { bannerPhoto: b, bannerSrc: null, bannerCrop: null });
  }
  return { ...ev, ...keep, active, id: old?.id ?? r.id, name: r.name, updatedAt: r.updated_at };
}
