/** Anmeldung mit Benutzername und Passwort. Supabase braucht eine E-Mail-Adresse, deshalb wird aus dem Namen
 *  eine erfundene Adresse unter `nutzer.oinano.app`. Es wird nie eine Mail verschickt (Bestätigung ist aus). */
export const NAME_DOMAIN = 'nutzer.oinano.app';

/** Kleinbuchstaben, Ziffern, Punkt, Strich und Unterstrich, 3 bis 24 Zeichen, Leerzeichen am Rand egal */
export function cleanName(raw: string): string { return raw.trim().toLowerCase(); }
export function validName(raw: string): boolean {
  const n = cleanName(raw);
  return n.includes('@') ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(n) : /^[a-z0-9._-]{3,24}$/.test(n) && !/^[._-]|[._-]$/.test(n);
}
/** Mit @ ist es schon eine Adresse (Testkonto), sonst die erfundene */
export function nameToEmail(raw: string): string {
  const n = cleanName(raw);
  return n.includes('@') ? n : `${n}@${NAME_DOMAIN}`;
}
/** Für die Anzeige: erfundene Adresse wieder als Benutzername */
export function emailToName(email: string | null | undefined): string | null {
  if (!email) return null;
  const suffix = `@${NAME_DOMAIN}`;
  return email.toLowerCase().endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}
export const MIN_PASSWORD = 6;
