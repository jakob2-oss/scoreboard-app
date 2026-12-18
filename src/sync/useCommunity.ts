import { useEffect, useState } from 'react';
import { communityEnabled } from './config';
import type { AccountApi } from './account';

export interface Friend { id: string; name: string; color: string | null }
/** Freund als Avatar: eigene Farbe, sonst Violett aus der Spielerpalette */
export const friendFace = (f: Friend) => ({ name: f.name, color: f.color ?? '#9a7ad6' });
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
    return { token: 'd'.repeat(64), code: 'K7M 4QPX', link: 'https://jakob2-oss.github.io/scoreboard-app/#/einladung/' + 'd'.repeat(64),
      expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() };
  },
  async acceptInvite() { return { kind: 'friend', friend: 'demo-neu', game_id: null, seat_id: null }; },
  async friends() { return DEMO_FRIENDS; }
};

/** Community-Zustand. Ohne Schalter wird weder Supabase geladen noch irgendetwas abgefragt. */
export function useCommunity(): Community {
  const on = communityEnabled() || isDemo();
  const [state, setState] = useState<Community>(OFF);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    const refresh = () => setTick(t => t + 1);
    (async () => {
      if (isDemo()) { const f = await demoApi!.friends(); if (alive) setState({ userId: 'demo-ich', friends: f, api: demoApi, refresh }); return; }
      const [{ getClient }, { accountApi }] = await Promise.all([import('./client'), import('./account')]);
      const api = accountApi(await getClient());
      const userId = await api.userId();
      const friends = userId ? await api.friends().catch(() => []) : [];
      if (alive) setState({ userId, friends, api: userId ? api : null, refresh });
    })().catch(() => { /* offline: Freunde bleiben, wie sie waren */ });
    return () => { alive = false; };
  }, [on, tick]);
  return state;
}

/** Beim Start: Einladungslink aus der Adresse merken und mit Konto annehmen. Ohne Schalter: nichts. */
export function useInviteLinks(notify: (text: string) => void) {
  useEffect(() => {
    if (!communityEnabled() || isDemo()) return;
    (async () => {
      const { catchInviteFromUrl, acceptPendingInvite, pendingInvite } = await import('./invite');
      catchInviteFromUrl();
      if (!pendingInvite()) return;
      const [{ getClient }, { accountApi }] = await Promise.all([import('./client'), import('./account')]);
      const c = await getClient(); const api = accountApi(c);
      if (!(await api.userId())) return; // nach der Anmeldung erneut
      const name = await acceptPendingInvite(t => api.acceptInvite(t), async id =>
        ((await c.from('profiles').select('name').eq('id', id).maybeSingle()).data as { name: string } | null)?.name ?? null);
      if (name) notify(`Mit ${name} befreundet`);
    })().catch(() => { /* offline: bleibt gemerkt */ });
  }, []);
}
