/** Umgang mit fehlender Verbindung: zuletzt geladene Serverdaten im Gerät, Netzfehler erkennen. */
const PREFIX = 'oinano.c.';

export function recall<T>(key: string): T | undefined {
  try { const v = globalThis.localStorage?.getItem(PREFIX + key); return v ? JSON.parse(v) as T : undefined; } catch { return undefined; }
}
export function remember<T>(key: string, value: T) {
  try { globalThis.localStorage?.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* voll oder privat */ }
}
/** Beim Abmelden: nichts vom alten Konto stehen lassen */
export function forgetAll(store: Storage | undefined = globalThis.localStorage) {
  if (!store) return;
  for (const k of Object.keys(store)) if (k.startsWith(PREFIX)) store.removeItem(k);
}
/** Fehler wegen fehlender Verbindung (nicht etwa ein abgelehnter Code) */
export function isNetError(e: unknown, online = globalThis.navigator?.onLine ?? true): boolean {
  if (!online) return true;
  const m = String((e as { message?: string })?.message ?? e);
  return /failed to fetch|network|load failed|fetch failed|internet connection/i.test(m);
}
