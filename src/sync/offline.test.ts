import { describe, expect, it } from 'vitest';
import { forgetAll, isNetError, onReconnect } from './offline';

describe('Offline', () => {
  it('erkennt Netzfehler, aber keinen abgelehnten Code', () => {
    expect(isNetError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetError(new TypeError('Load failed'))).toBe(true);
    expect(isNetError({ message: 'Einladung ungültig' })).toBe(false);
    expect(isNetError({ message: 'Einladung ungültig' }, false)).toBe(true);
  });
  it('vergisst beim Abmelden nur die eigenen Zwischenstände', () => {
    const store = { 'oinano.c.stats:x': '1', 'oinano.theme': 'dark' } as Record<string, string>;
    Object.defineProperty(store, 'removeItem', { value: (k: string) => { delete store[k]; } });
    forgetAll(store as unknown as Storage);
    expect(Object.keys(store)).toEqual(['oinano.theme']);
  });

  it('meldet sich bei Netz und beim Zurückkehren in die App, nicht beim Verlassen', () => {
    const on: Record<string, () => void> = {};
    const win = { addEventListener: (t: string, f: () => void) => { on[t] = f; }, removeEventListener: (t: string) => { delete on[t]; } };
    const doc = { ...win, addEventListener: (t: string, f: () => void) => { on[t] = f; }, visibilityState: 'hidden' as DocumentVisibilityState };
    let n = 0;
    const off = onReconnect(() => { n++; }, win as never, doc as never);
    on.online(); on.visibilitychange(); doc.visibilityState = 'visible'; on.visibilitychange();
    expect(n).toBe(2);
    off(); expect(Object.keys(on)).toEqual([]);
  });
});
