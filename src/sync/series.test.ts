import { describe, expect, it } from 'vitest';
import type { GameEvent, Player } from '../model/types';
import { eventToRemote, membersOf, peopleOf, remoteToEvent } from './series';

const t = '2026-12-18T10:00:00.000Z';
const P = (id: string, name: string, extra: Partial<Player> = {}): Player => ({ id, name, color: '#123456', createdAt: t, updatedAt: t, ...extra });
const players = [P('p-ich', 'Jakob', { self: true }), P('p-lena', 'Lena', { linkedUserId: 'u-lena' }), P('p-karl', 'Opa Karl'), P('p-x', 'Unbeteiligt')];
const ev = {
  id: '0f8fad5b-d9cb-469f-a165-70867728950e', name: 'Weihnachtsturnier', kind: 'turnier', createdAt: t, updatedAt: t,
  bannerPhoto: 'data:image/jpeg;base64,xyz', active: true,
  bracket: { rounds: [[{ a: 'p-ich', b: 'p-lena' }, { a: 'p-karl', b: null }]], note: 'p-ich spielt' }
} as unknown as GameEvent;

describe('Serien teilen', () => {
  it('ersetzt Spieler-IDs durch Personen und lässt Fotos weg', () => {
    expect(peopleOf(ev, players).map(p => p.id)).toEqual(['p-ich', 'p-lena', 'p-karl']);
    const r = eventToRemote(ev, players, p => (p.self ? 'u-ich' : p.linkedUserId ?? null));
    const json = JSON.stringify(r);
    expect(json).not.toMatch(/p-ich"|p-lena|p-karl|base64/);
    expect(json).toContain('p-ich spielt'); // nur ganze Werte werden ersetzt
    expect(r.kind).toBe('tournament');
    expect(r.settings.people.map(p => [p.name, p.user_id])).toEqual([['Jakob', 'u-ich'], ['Lena', 'u-lena'], ['Opa Karl', null]]);
    expect(membersOf(r, 'u-ich')).toEqual(['u-lena']);
  });

  it('kommt auf einem anderen Gerät mit dessen Spielern an', () => {
    const r = eventToRemote(ev, players, p => (p.self ? 'u-ich' : p.linkedUserId ?? null));
    // Lenas Gerät: sie selbst ist q-ich, Jakob ist q-jakob, Karl wird angelegt
    const back = remoteToEvent(r, p => (p.user_id === 'u-lena' ? 'q-ich' : p.user_id === 'u-ich' ? 'q-jakob' : 'q-neu'));
    expect((back as unknown as { bracket: unknown }).bracket).toEqual({ rounds: [[{ a: 'q-jakob', b: 'q-ich' }, { a: 'q-neu', b: null }]], note: 'p-ich spielt' });
    expect(back.id).toBe(ev.id);
    expect(back.bannerPhoto).toBeUndefined();
    expect(back.active).toBe(true); // läuft auch bei Lena
  });

  it('nimmt „läuft“ von der Leitung, auch wenn die Serie hier schon lag', () => {
    const r = eventToRemote(ev, players, () => null);
    const withoutFlag = { ...ev, active: undefined } as unknown as GameEvent; // lag schon da, früher ohne „läuft“
    expect(remoteToEvent(r, () => 'x', withoutFlag).active).toBe(true);
    const paused = eventToRemote({ ...ev, active: false } as GameEvent, players, () => null);
    expect(remoteToEvent(paused, () => 'x', ev).active).toBe(false);
    const old = { ...r, settings: { ...r.settings, event: Object.fromEntries(Object.entries(r.settings.event).filter(([k]) => k !== 'active')) } };
    expect(remoteToEvent(old, () => 'x', withoutFlag).active).toBeUndefined(); // ältere Fassung: eigener Stand
  });

  it('behält eigene Fotos beim Abholen', () => {
    const r = eventToRemote(ev, players, () => null);
    const back = remoteToEvent(r, () => 'x', ev);
    expect(back.bannerPhoto).toBe(ev.bannerPhoto);
    expect(back.active).toBe(true);
  });

  it('läuft bei den anderen, solange die Leitung sie nicht beendet', () => {
    const r = eventToRemote(ev, players, () => null);
    const fresh = remoteToEvent(r, () => 'x');
    expect(fresh.active).toBe(true); // neu empfangen: steht beim Beenden einer Partie zur Wahl
    expect(remoteToEvent(r, () => 'x', { ...fresh, active: false }).active).toBe(false); // hier von Hand pausiert: bleibt so
    const ended = eventToRemote({ ...ev, endedAt: t }, players, () => null);
    expect(remoteToEvent(ended, () => 'x', fresh).active).toBe(false);
    const back = remoteToEvent(r, () => 'x', { ...fresh, active: false, endedAt: t });
    expect(back.active).toBe(true); // wieder geöffnet
  });
});

describe('Titelbild der Serie', () => {
  it('geht verkleinert an die Mitglieder, ohne Bild bleibt das eigene', () => {
    const small = 'data:image/jpeg;base64,klein';
    const r = eventToRemote(ev, players, () => null, [], small);
    expect(JSON.stringify(r)).not.toContain('xyz'); // das Original bleibt auf dem Gerät
    const back = remoteToEvent(r, () => 'x', { ...ev, bannerPhoto: 'data:image/jpeg;base64,alt', bannerCrop: { x: 0.5, y: 0.5, z: 1 } } as unknown as GameEvent);
    expect(back.bannerPhoto).toBe(small);
    expect(back.bannerCrop).toBeNull();
    expect(back).not.toHaveProperty('sharedBanner');
    // Leitung hat das Bild entfernt
    expect(remoteToEvent(eventToRemote(ev, players, () => null, [], null), () => 'x', ev).bannerPhoto).toBeNull();
    // ältere Fassung ohne Bild: eigenes bleibt
    expect(remoteToEvent(eventToRemote(ev, players, () => null), () => 'x', ev).bannerPhoto).toBe(ev.bannerPhoto);
  });
});

describe('Leitung', () => {
  it('nur Mitglied, wenn die Serie auf dem Server jemand anderem gehört', async () => {
    const { sharedSeries, isMemberOnly } = await import('./seriesSync');
    expect(isMemberOnly(ev, 'u-ich')).toBe(false); // noch nicht geteilt
    sharedSeries.set(ev.id, 'u-ich');
    expect(isMemberOnly(ev, 'u-ich')).toBe(false);
    sharedSeries.set(ev.id, 'u-lena');
    expect(isMemberOnly(ev, 'u-ich')).toBe(true);
    sharedSeries.set(ev.id, null); // Leitung frei: Übernehmen statt Bearbeiten
    expect(isMemberOnly(ev, 'u-ich')).toBe(true);
    sharedSeries.clear();
  });
});
