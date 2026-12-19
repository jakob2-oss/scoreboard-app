import type { Backup, Repo } from '../db';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/** Alle Zeitpunkte um ganze Tage verschieben: die Beispiel-Welt spielt immer bis gestern */
export function shiftDates<T>(v: T, ms: number): T {
  if (typeof v === 'string') return (ISO.test(v) ? new Date(Date.parse(v) + ms).toISOString() : v) as T;
  if (Array.isArray(v)) return v.map(x => shiftDates(x, ms)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shiftDates(x, ms)])) as T;
  return v;
}

/** Beispiel-Welt einspielen, wenn die Beispiel-Datenbank noch leer ist (scripts/beispiel.ts erzeugt sie) */
export async function seedDemo(repo: Repo, now = Date.now()) {
  if ((await repo.loadPlayers()).length) return;
  const b = (await import('./beispiel.json')).default as unknown as Backup;
  const days = Math.floor((now - Date.parse(b.exportedAt)) / 864e5);
  await repo.importAll(shiftDates(b, days * 864e5));
}
