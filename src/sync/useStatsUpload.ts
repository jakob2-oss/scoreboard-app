import { useEffect, useState } from 'react';
import { onReconnect, recall, remember } from './offline';
import { useApp } from '../store';
import { communityEnabled } from './config';
import { isDemo } from './useCommunity';
import { friendStats, toServerRow } from './stats';

/** Eigene Kennzahlen hochladen, wenn sich der Verlauf ändert (nach jeder Partie).
 *  Nur mit Schalter, Konto und „Das bin ich“; Statistik-Freigabe steuert das Profil (share_stats). */
export function useStatsUpload() {
  const { history, players } = useApp();
  const me = players.find(p => p.self)?.id ?? null;
  const n = history.length;
  // Offline gescheitert: beim nächsten Netz noch einmal, aber nur, wenn dieser Stand noch nicht oben ist
  const [retry, setRetry] = useState(0);
  useEffect(() => onReconnect(() => setRetry(r => r + 1)), []);
  useEffect(() => {
    if (!communityEnabled() || isDemo() || !me) return;
    const t = setTimeout(async () => {
      const [{ getClient }, { sessionUser }] = await Promise.all([import('./client'), import('./account')]);
      const c = await getClient();
      const uid = (await sessionUser(c))?.id;
      if (!uid) return;
      const mark = `v4:${uid}:${me}:${n}`; // v4: mit Siegen und Partien (in klass)
      if (retry && recall<string>('statsSent') === mark) return;
      const self = players.find(p => p.id === me)!;
      const pr = await c.from('profiles').upsert({ id: uid, name: self.name.slice(0, 40), color: self.color });
      if (pr.error) return;
      const share = ((await c.from('profiles').select('share_stats').eq('id', uid).maybeSingle()).data as { share_stats: boolean } | null)?.share_stats;
      if (share === false) return;
      const rows = friendStats(history, me).map(r => ({ ...toServerRow(r), user_id: uid }));
      const up = await c.from('profile_stats').upsert(rows);
      if (!up.error) remember('statsSent', mark);
    }, 3000); // erst wenn Ruhe ist, nicht bei jedem Zwischenstand
    return () => clearTimeout(t);
  }, [me, n, retry]);
}

/** Eigenes Profilbild klein ins Profil, damit Freunde es sehen. Nur wenn es sich geändert hat. */
export function useProfilePhoto() {
  const { players } = useApp();
  const self = players.find(p => p.self);
  const photo = self?.photo ?? null;
  const [retry, setRetry] = useState(0);
  useEffect(() => onReconnect(() => setRetry(r => r + 1)), []);
  useEffect(() => {
    if (!communityEnabled() || isDemo() || !self) return;
    const t = setTimeout(async () => {
      const { getClient } = await import('./client');
      const c = await getClient();
      const uid = (await c.auth.getSession()).data.session?.user.id;
      if (!uid) return;
      const mark = `${uid}:${photo ? photo.length + photo.slice(-32) : '-'}`;
      if (recall<string>('photoSent') === mark) return;
      const small = photo ? await (await import('../lib/photo')).smallPhoto(photo).catch(() => null) : null;
      if (photo && !small) return;
      // Profil fehlt noch (erste Anmeldung): beim nächsten Mal
      const r = await c.from('profiles').update({ photo: small }).eq('id', uid).select('id');
      if (!r.error && r.data?.length) remember('photoSent', mark);
    }, 2000);
    return () => clearTimeout(t);
  }, [photo, !!self, retry]); // eslint-disable-line react-hooks/exhaustive-deps
}

