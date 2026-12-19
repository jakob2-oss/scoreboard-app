import { tokenFromLink } from './account';

/** Einladungslink (`#/einladung/<token>`): Token merken und den Link aus der Adresse nehmen.
 *  Angenommen wird erst mit Konto (`acceptPendingInvite`), so geht ohne Anmeldung nichts verloren. */
const KEY = 'oinano.invite';
export function catchInviteFromUrl(loc: { href: string; hash: string } = location, hist: Pick<History, 'replaceState'> = history): string | null {
  const token = tokenFromLink(loc.href);
  if (!token) return null;
  try { localStorage.setItem(KEY, token); } catch { /* privater Modus */ }
  hist.replaceState(null, '', loc.href.replace(/#\/einladung\/[0-9a-f]{64}.*/, ''));
  return token;
}
/** iPhone-App über oinano://einladung/<token> geöffnet: Token merken */
export function rememberInvite(url: string): boolean {
  const token = tokenFromLink(url); if (!token) return false;
  try { localStorage.setItem(KEY, token); } catch { /* privater Modus */ }
  return true;
}
export const pendingInvite = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const clearPendingInvite = () => { try { localStorage.removeItem(KEY); } catch { /* egal */ } };

/** Mit Konto: gemerkte Einladung annehmen. Liefert den Namen des neuen Freundes oder null. */
export async function acceptPendingInvite(accept: (t: string) => Promise<{ friend: string }>,
  nameOf: (id: string) => Promise<string | null>): Promise<string | null> {
  const t = pendingInvite(); if (!t) return null;
  try {
    const r = await accept(t);
    clearPendingInvite();
    return await nameOf(r.friend);
  } catch (e) {
    // abgelaufen oder schon benutzt: verwerfen; offline: für später behalten
    if (!/fetch|network|load failed/i.test(String((e as Error)?.message))) clearPendingInvite();
    return null;
  }
}
