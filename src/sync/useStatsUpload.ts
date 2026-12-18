import { useEffect } from 'react';
import { useApp } from '../store';
import { communityEnabled } from './config';
import { friendStats } from './stats';

/** Eigene Kennzahlen hochladen, wenn sich der Verlauf ändert (nach jeder Partie).
 *  Nur mit Schalter, Konto und „Das bin ich“; Statistik-Freigabe steuert das Profil (share_stats). */
export function useStatsUpload() {
  const { history, players } = useApp();
  const me = players.find(p => p.self)?.id ?? null;
  const n = history.length;
  useEffect(() => {
    if (!communityEnabled() || !me) return;
    const t = setTimeout(async () => {
      const [{ getClient }] = await Promise.all([import('./client')]);
      const c = await getClient();
      const uid = (await c.auth.getSession()).data.session?.user.id;
      if (!uid) return;
      const self = players.find(p => p.id === me)!;
      await c.from('profiles').upsert({ id: uid, name: self.name.slice(0, 40), color: self.color });
      const share = ((await c.from('profiles').select('share_stats').eq('id', uid).maybeSingle()).data as { share_stats: boolean } | null)?.share_stats;
      if (share === false) return;
      const rows = friendStats(history, me).map(r => ({ ...r, user_id: uid }));
      await c.from('profile_stats').upsert(rows);
    }, 3000); // erst wenn Ruhe ist, nicht bei jedem Zwischenstand
    return () => clearTimeout(t);
  }, [me, n]);
}
