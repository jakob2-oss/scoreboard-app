import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { communityEnabled } from './config';
import type { AccountApi } from './account';
import { forgetAll } from './offline';

export interface Friend { id: string; name: string; color: string | null; photo?: string | null }
/** Freund als Avatar: eigene Farbe, sonst Violett aus der Spielerpalette */
export const friendFace = (f: Friend) => ({ name: f.name, color: f.color ?? '#9a7ad6', photo: f.photo ?? null });
/** Profilbild eines Freundes (vom Server, im Gerät zwischengespeichert) */
export const useFriendPhoto = (userId: string | null | undefined) =>
  useSyncExternalStore(subscribe, () => (userId ? snap.friends.find(f => f.id === userId)?.photo ?? null : null));
export interface Community {
  /** Schalter an und angemeldet: nur dann zeigt die App Freunde & Co. */
  userId: string | null;
  friends: Friend[];
  api: Pick<AccountApi, 'createFriendInvite' | 'acceptInvite' | 'friends'> | null;
  refresh: () => void;
}
const OFF: Community = { userId: null, friends: [], api: null, refresh: () => {} };

/** Vorschau ohne Server (Screenshots, Klicktest): localStorage 'oinano.community' = 'demo'. */
export const isDemo = () => { try { return globalThis.localStorage?.getItem('oinano.community') === 'demo'; } catch { return false; } };
export const DEMO_FRIENDS: Friend[] = [
  { id: 'demo-lena', name: 'Lena', color: '#e2709a' },
  { id: 'demo-tom', name: 'Tom', color: '#3fb39b' },
  { id: 'demo-mia', name: 'Mia', color: '#9a7ad6' }
];
const demoApi: Community['api'] = {
  async createFriendInvite() {
    return { token: 'd'.repeat(64), code: 'K7M 4QPX', link: 'https://jakob2-oss.github.io/scoreboard-app/einladung.html#' + 'd'.repeat(64),
      expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() };
  },
  async acceptInvite() { return { kind: 'friend', friend: 'demo-neu', game_id: null, seat_id: null }; },
  async friends() { return DEMO_FRIENDS; }
};

/** Letzter bekannter Stand (angemeldet, Freunde) im Gerät: die Seiten zeigen ihn sofort, auch offline,
 *  und der Abgleich mit dem Server läuft dahinter. Alle Ansichten teilen sich einen Stand und eine Abfrage. */
const CACHE = 'oinano.community.cache';
type Snap = { userId: string | null; friends: Friend[]; share?: boolean };
const EMPTY: Snap = { userId: null, friends: [] };
function readCache(): Snap {
  try { const v = JSON.parse(globalThis.localStorage?.getItem(CACHE) ?? 'null'); if (v && typeof v === 'object' && 'userId' in v) return v as Snap; }
  catch { /* kaputt oder kein Speicher */ }
  return EMPTY;
}
let snap: Snap = readCache();
const listeners = new Set<() => void>();
export function setSnap(next: Snap) {
  snap = next;
  try { globalThis.localStorage?.setItem(CACHE, JSON.stringify(next)); } catch { /* voll oder privat */ }
  listeners.forEach(f => f());
}
export const communitySnap = () => snap;
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let apiP: Promise<AccountApi> | null = null;
const getApi = () => apiP ??= (async () => {
  const [{ getClient }, { accountApi }] = await Promise.all([import('./client'), import('./account')]);
  const c = await getClient();
  // Abmelden und Löschen leeren den Stand sofort, Anmelden lädt neu
  c.auth.onAuthStateChange(ev => {
    if (ev === 'SIGNED_OUT') { setSnap(EMPTY); forgetAll(); }
    else if (ev === 'SIGNED_IN') setTimeout(() => { void loadCommunity(); }, 0);
  });
  return accountApi(c);
})();
/** Knöpfe funktionieren sofort, auch bevor Supabase geladen ist */
const lazyApi: NonNullable<Community['api']> = {
  createFriendInvite: async (renew?: boolean) => (await getApi()).createFriendInvite(renew),
  acceptInvite: async t => (await getApi()).acceptInvite(t),
  friends: async () => (await getApi()).friends()
};

let loading: Promise<void> | null = null;
/** Mit dem Server abgleichen. Offline bleibt der letzte Stand stehen. */
export function loadCommunity(): Promise<void> {
  if (!communityEnabled() || isDemo()) return Promise.resolve();
  return loading ??= (async () => {
    const api = await getApi();
    const userId = await api.userId();
    if (!userId) { if (snap.userId) setSnap(EMPTY); return; }
    const friends = await api.friends().catch(() => null);
    setSnap({ ...snap, userId, friends: friends ?? (snap.userId === userId ? snap.friends : []) });
  })().catch(() => { /* offline */ }).finally(() => { loading = null; });
}

const DEMO: Community = { userId: 'demo-ich', friends: DEMO_FRIENDS, api: demoApi, refresh: () => {} };

/** Community-Zustand. Ohne Schalter wird weder Supabase geladen noch irgendetwas abgefragt. */
export function useCommunity(): Community {
  const on = communityEnabled() && !isDemo();
  const s = useSyncExternalStore(subscribe, () => snap);
  useEffect(() => { if (on) void loadCommunity(); }, [on]);
  return useMemo(() => {
    if (isDemo()) return DEMO;
    if (!on) return OFF;
    return { userId: s.userId, friends: s.friends, api: s.userId ? lazyApi : null, refresh: () => { void loadCommunity(); } };
  }, [on, s]);
}

/** Beim Start: Einladungslink aus der Adresse merken und mit Konto annehmen. Ohne Schalter: nichts. */
export function useInviteLinks(notify: (text: string) => void) {
  useEffect(() => {
    if (!communityEnabled() || isDemo()) return;
    let off: (() => void) | undefined, alive = true;
    const run = async () => {
      const { acceptPendingInvite, pendingInvite } = await import('./invite');
      if (!pendingInvite()) return;
      const [{ getClient }, { accountApi }] = await Promise.all([import('./client'), import('./account')]);
      const c = await getClient(); const api = accountApi(c);
      if (!(await api.userId())) return; // nach der Anmeldung erneut
      const name = await acceptPendingInvite(t => api.acceptInvite(t), async id =>
        ((await c.from('profiles').select('name').eq('id', id).maybeSingle()).data as { name: string } | null)?.name ?? null);
      if (name) { notify(`Mit ${name} befreundet`); void loadCommunity(); }
    };
    (async () => {
      const inv = await import('./invite');
      inv.catchInviteFromUrl();
      await run().catch(() => { /* offline: bleibt gemerkt */ });
      // iPhone-App: Einladungsseite „In der App öffnen“ (oinano://einladung/…)
      const { onOpenLink } = await import('../lib/native');
      if (!alive) return;
      off = onOpenLink(url => { if (inv.rememberInvite(url)) void run().catch(() => undefined); });
    })().catch(() => undefined);
    return () => { alive = false; off?.(); };
  }, []);
}
