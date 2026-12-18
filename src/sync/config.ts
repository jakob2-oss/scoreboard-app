/** Verbindung zum Supabase-Projekt „Oinano“ (docs/KONTO.md).
 *  Beide Werte sind öffentlich: geschützt wird alles durch die Zugriffsregeln in supabase/migrations. */
export const SUPABASE_URL = 'https://jvtgopmzkywarmipiazo.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_R_949cjbtdls34p3wescKA_wjGX9jTe';

/** Zum Testen auf dem iPhone ohne Entwicklerwerkzeuge: Adresse mit ?community=1 schaltet ein, ?community=0 aus,
 *  ?community=demo zeigt die Vorschau ohne Server. Der Zusatz verschwindet danach aus der Adresse. */
export function communityFromUrl(loc: { search: string; href: string } | undefined = globalThis.location,
  store: Storage | undefined = globalThis.localStorage, replace = (u: string) => globalThis.history?.replaceState(globalThis.history.state, '', u)) {
  if (!loc || !store) return;
  const v = new URLSearchParams(loc.search).get('community');
  if (v === null) return;
  if (v === '1' || v === 'demo') store.setItem('oinano.community', v); else store.removeItem('oinano.community');
  const u = new URL(loc.href); u.searchParams.delete('community'); replace(u.toString());
}
try { communityFromUrl(); } catch { /* kein Browser */ }

/** Community (Konto, Freunde, gemeinsam spielen): seit 1.1 in den echten Builds an (VITE_COMMUNITY=1 in deploy.yml
 *  und ios.yml). Lokale Builds und Klicktests bleiben ohne; dort schaltet localStorage 'oinano.community' = '1' ein. */
export function communityEnabled(): boolean {
  if (import.meta.env?.VITE_COMMUNITY === '1') return true;
  try { return globalThis.localStorage?.getItem('oinano.community') === '1'; } catch { return false; }
}
