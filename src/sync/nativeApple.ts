import { Capacitor, registerPlugin } from '@capacitor/core';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Apple-Anmeldung in der iPhone-App: eigenes Plugin (ios/App/App/AppleSignInPlugin.swift) liefert das ID-Token,
 *  Supabase prüft es (Client ID de.oinano.app) samt Nonce. Kein Umweg über Safari, keine oinano://-Adresse nötig. */
interface AppleSignInPlugin { signIn(o: { nonce: string }): Promise<{ idToken: string; name: string; code?: string }> }
const AppleSignIn = registerPlugin<AppleSignInPlugin>('AppleSignIn');

export const isNativeIos = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

/** Zufällige Nonce (roh). Apple bekommt ihren SHA-256-Wert, Supabase die rohe zum Vergleich. */
export function newNonce(bytes = 32, rnd: (a: Uint8Array) => Uint8Array = a => crypto.getRandomValues(a)): string {
  return [...rnd(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Liefert false, wenn die Person abgebrochen hat. */
export async function signInWithAppleNative(c: SupabaseClient, plugin: AppleSignInPlugin = AppleSignIn): Promise<boolean> {
  const nonce = newNonce();
  let res: { idToken: string; name: string };
  try { res = await plugin.signIn({ nonce }); }
  catch (e) { if ((e as { code?: string }).code === 'canceled') return false; throw e; }
  const { error } = await c.auth.signInWithIdToken({ provider: 'apple', token: res.idToken, nonce });
  if (error) throw error;
  // Den Namen gibt Apple nur beim ersten Mal heraus; er landet im Profil (ensureProfile)
  if (res.name.trim()) await c.auth.updateUser({ data: { full_name: res.name.trim() } }).catch(() => undefined);
  return true;
}

/** Vor dem Löschen: Apple noch einmal fragen und den Einmal-Code holen, mit dem der Server die Anmeldung widerruft.
 *  null heißt abgebrochen. */
export async function appleCodeForDelete(plugin: AppleSignInPlugin = AppleSignIn): Promise<string | null> {
  try { return (await plugin.signIn({ nonce: newNonce() })).code ?? ''; }
  catch (e) { if ((e as { code?: string }).code === 'canceled') return null; throw e; }
}
