import { useSyncExternalStore } from 'react';
import { nativeStatusBar } from './lib/native';

type Theme = 'light' | 'dark';
const KEY = 'pz:theme';
const listeners = new Set<() => void>();
// iPhone-App: Statusleiste folgt dem Design
listeners.add(() => nativeStatusBar(current() === 'dark'));

function stored(): Theme | null {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null; } catch { return null; }
}
function current(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
/** Beim Start gespeicherte Wahl anwenden; ohne Wahl folgt die App dem System. */
export function applyStoredTheme() {
  const t = stored(); if (t) document.documentElement.dataset.theme = t;
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => listeners.forEach(l => l()));
  nativeStatusBar(current() === 'dark');
}
export function toggleTheme() {
  const next: Theme = current() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(KEY, next); } catch { /* privater Modus */ }
  listeners.forEach(l => l());
}
export function useTheme(): Theme {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, current);
}

/** Wahl im Einstellungsblatt: hell, dunkel oder wie das System (null) */
export function setTheme(t: Theme | null) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* privater Modus */ }
  listeners.forEach(l => l());
}
export function useThemeChoice(): Theme | null {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, stored);
}
