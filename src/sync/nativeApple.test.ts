import { describe, expect, it, vi } from 'vitest';
import { appleCodeForDelete, newNonce, signInWithAppleNative } from './nativeApple';

describe('Apple-Anmeldung in der iPhone-App', () => {
  it('erzeugt eine Nonce aus Hex-Zeichen', () => {
    expect(newNonce(4, a => a.fill(171))).toBe('abababab');
    expect(newNonce()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('meldet sich mit Token und derselben Nonce an und merkt sich den Namen', async () => {
    let sent = '';
    const plugin = { signIn: vi.fn(async ({ nonce }: { nonce: string }) => { sent = nonce; return { idToken: 'tok', name: 'Jakob S' }; }) };
    const auth = { signInWithIdToken: vi.fn(async () => ({ error: null })), updateUser: vi.fn(async () => ({ error: null })) };
    expect(await signInWithAppleNative({ auth } as never, plugin)).toBe(true);
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'tok', nonce: sent });
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { full_name: 'Jakob S' } });
  });

  it('Abbrechen ist kein Fehler', async () => {
    const plugin = { signIn: async () => { throw Object.assign(new Error('x'), { code: 'canceled' }); } };
    const auth = { signInWithIdToken: vi.fn() };
    expect(await signInWithAppleNative({ auth } as never, plugin)).toBe(false);
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('holt vor dem Löschen den Einmal-Code, Abbrechen liefert null', async () => {
    expect(await appleCodeForDelete({ signIn: async () => ({ idToken: 't', name: '', code: 'c1' }) })).toBe('c1');
    expect(await appleCodeForDelete({ signIn: async () => { throw Object.assign(new Error('x'), { code: 'canceled' }); } })).toBeNull();
  });
});
