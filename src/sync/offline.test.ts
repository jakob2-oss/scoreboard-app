import { describe, expect, it } from 'vitest';
import { forgetAll, isNetError } from './offline';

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
});
