import { useSyncExternalStore } from 'react';

/** Stand des Abgleichs für den kleinen Punkt: noch nicht gesendet (pending), gerade unterwegs (busy), ohne Netz (offline). */
export interface SyncState { pending: boolean; busy: boolean; offline: boolean }
let st: SyncState = { pending: false, busy: false, offline: false };
const subs = new Set<() => void>();
export function setSync(next: Partial<SyncState>) {
  const n = { ...st, ...next };
  if (n.pending === st.pending && n.busy === st.busy && n.offline === st.offline) return;
  st = n; subs.forEach(f => f());
}
export const syncState = () => st;
export const useSyncState = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => st);
/** Punkt zeigen: es gibt noch etwas abzugleichen */
export const syncOpen = (s: SyncState) => s.pending || s.busy;
