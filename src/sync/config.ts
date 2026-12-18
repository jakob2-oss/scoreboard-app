/** Verbindung zum Supabase-Projekt „Oinano“ (docs/KONTO.md).
 *  Beide Werte sind öffentlich: geschützt wird alles durch die Zugriffsregeln in supabase/migrations. */
export const SUPABASE_URL = 'https://jvtgopmzkywarmipiazo.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_R_949cjbtdls34p3wescKA_wjGX9jTe';

/** Community (Konto, Freunde, gemeinsam spielen) ist eingebaut, aber aus, bis sie fertig ist.
 *  An: Build mit VITE_COMMUNITY=1 (TestFlight) oder auf dem Gerät localStorage 'oinano.community' = '1'. */
export function communityEnabled(): boolean {
  if (import.meta.env?.VITE_COMMUNITY === '1') return true;
  try { return globalThis.localStorage?.getItem('oinano.community') === '1'; } catch { return false; }
}
