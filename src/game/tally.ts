/** Strichliste zwischen zwei oder mehr Personen. Reine Funktionen, keine Oberfläche. */
import type { Tally } from '../model/types';
import type { Clock } from '../lib/id';

/** Striche seit dem letzten Ausgleichen (ohne gelöschte) */
export function liveMarks(t: Tally) {
  const since = t.settled?.length ? t.settled[t.settled.length - 1] : '';
  return t.marks.filter(m => !m.deletedAt && m.at > since);
}
/** Personen der Liste in fester Reihenfolge */
export const peopleOf = (t: Tally) => (t.people?.length ? t.people : [t.a, t.b]);
/** Stand: Striche je Person seit dem letzten Ausgleichen */
export function tallyCount(t: Tally): number[] {
  const m = liveMarks(t);
  return peopleOf(t).map((_, i) => m.filter(x => x.side === i).length);
}
export function createTally(people: string[], name: string | null, clock: Clock): Tally {
  const at = clock.now(), ids = [...new Set(people)];
  return { id: clock.uid(), createdAt: at, updatedAt: at, a: ids[0], b: ids[1], ...(ids.length > 2 ? { people: ids } : {}), name: name?.trim() || null, marks: [], settled: [] };
}
/** Name ändern (leer: Namen der Personen) */
export function renameTally(t: Tally, name: string, clock: Clock): Tally {
  const n = name.trim() || null; if (n === (t.name ?? null)) return t;
  return { ...t, updatedAt: clock.now(), name: n };
}
/** Weitere Person dazunehmen; bisherige Striche bleiben, wo sie sind */
export function joinTally(t: Tally, pid: string, clock: Clock): Tally {
  const ps = peopleOf(t); if (ps.includes(pid)) return t;
  return { ...t, updatedAt: clock.now(), people: [...ps, pid] };
}
/** Person herausnehmen (mindestens zwei bleiben); ihre Striche fallen weg, die der anderen rücken nach */
export function leaveTally(t: Tally, pid: string, clock: Clock): Tally {
  const ps = peopleOf(t), i = ps.indexOf(pid); if (i < 0 || ps.length <= 2) return t;
  const rest = ps.filter(x => x !== pid);
  const marks = t.marks.filter(m => m.side !== i).map(m => (m.side > i ? { ...m, side: m.side - 1 } : m));
  return { ...t, updatedAt: clock.now(), a: rest[0], b: rest[1], people: rest, marks };
}
/** Wer vorn liegt und mit wie viel Abstand zum Nächsten; null bei Gleichstand an der Spitze */
export function tallyLead(t: Tally): { index: number; by: number } | null {
  const c = tallyCount(t), top = Math.max(...c), first = c.indexOf(top);
  if (c.filter(n => n === top).length > 1) return null;
  return { index: first, by: top - Math.max(...c.filter((_, i) => i !== first)) };
}
export function addMark(t: Tally, side: number, clock: Clock, note: string | null = null): Tally {
  const at = clock.now();
  return { ...t, updatedAt: at, marks: [...t.marks, { id: clock.uid(), at, side, note: note?.trim() || null }] };
}
/** Notiz eines Strichs setzen (leer entfernt sie) */
export function noteMark(t: Tally, id: string, note: string, clock: Clock): Tally {
  if (!t.marks.some(m => m.id === id)) return t;
  return { ...t, updatedAt: clock.now(), marks: t.marks.map(m => (m.id === id ? { ...m, note: note.trim() || null } : m)) };
}
/** Einen Strich streichen, optional mit Grund; er bleibt im Verlauf sichtbar */
export function removeMark(t: Tally, id: string, note: string | null, clock: Clock): Tally {
  const m0 = t.marks.find(m => m.id === id); if (!m0 || m0.deletedAt) return t;
  const at = clock.now();
  return { ...t, updatedAt: at, marks: t.marks.map(m => (m.id === id ? { ...m, deletedAt: at, deleteNote: note?.trim() || null } : m)) };
}
/** Gestrichene Striche seit dem letzten Ausgleichen, zuletzt gestrichene zuerst */
export function struckMarks(t: Tally) {
  const since = t.settled?.length ? t.settled[t.settled.length - 1] : '';
  return t.marks.filter(m => m.deletedAt && m.at > since).sort((x, y) => y.deletedAt!.localeCompare(x.deletedAt!));
}
/** Notiz an den letzten Strich hängen (leer entfernt sie) */
export function noteLast(t: Tally, note: string, clock: Clock): Tally {
  const last = liveMarks(t).slice(-1)[0]; if (!last) return t;
  return { ...t, updatedAt: clock.now(), marks: t.marks.map(m => (m.id === last.id ? { ...m, note: note.trim() || null } : m)) };
}
/** Letzten Strich zurücknehmen (als gelöscht markiert) */
export function undoMark(t: Tally, clock: Clock): Tally {
  const last = liveMarks(t).slice(-1)[0]; if (!last) return t;
  const at = clock.now();
  return { ...t, updatedAt: at, marks: t.marks.map(m => (m.id === last.id ? { ...m, deletedAt: at } : m)) };
}
export function settle(t: Tally, clock: Clock): Tally {
  const at = clock.now();
  return { ...t, updatedAt: at, settled: [...(t.settled ?? []), at] };
}
/** Bilanz aus Sicht einer Person: positiv heißt vorn (gegenüber dem Stärksten der anderen) */
export function leadFor(t: Tally, pid: string): number {
  const c = tallyCount(t), i = peopleOf(t).indexOf(pid);
  return i < 0 ? 0 : c[i] - Math.max(...c.filter((_, k) => k !== i));
}
