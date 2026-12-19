import { describe, expect, it } from 'vitest';
import { AUTH_KEY, formatCode, inviteLink, normalizeCode, sessionUser, tokenFromLink } from './account';

describe('Einladungscodes', () => {
  it('nimmt Kleinschreibung und Leerzeichen hin, lehnt Verwechselbares ab', () => {
    expect(normalizeCode('k7m 4qpx')).toBe('K7M4QPX');
    expect(normalizeCode('K7M-4QPX')).toBe('K7M4QPX');
    expect(normalizeCode('K7M 4QP')).toBeNull();      // zu kurz
    expect(normalizeCode('K0M 4QPX')).toBeNull();     // 0 kommt nicht vor
    expect(formatCode('K7M4QPX')).toBe('K7M 4QPX');
  });
  it('Link hin und zurück', () => {
    const tok = 'a'.repeat(64);
    expect(tokenFromLink(inviteLink(tok))).toBe(tok);
    expect(tokenFromLink('https://example.org/#/einladung/kurz')).toBeNull();
  });
});

describe('Community per Adresse einschalten', () => {
  it('setzt den Schalter und entfernt den Zusatz aus der Adresse', async () => {
    const { communityFromUrl } = await import('./config');
    const m = new Map<string, string>();
    const store = { setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) } as unknown as Storage;
    let url = '';
    communityFromUrl({ search: '?community=1', href: 'https://x.de/scoreboard-app/?community=1#/spieler' }, store, u => { url = u; });
    expect(m.get('oinano.community')).toBe('1');
    expect(url).toBe('https://x.de/scoreboard-app/#/spieler');
    communityFromUrl({ search: '?community=0', href: 'https://x.de/?community=0' }, store, () => {});
    expect(m.has('oinano.community')).toBe(false);
  });
});

describe('Sitzung ohne Netz', () => {
  const fake = (r: unknown) => ({ auth: { getSession: async () => r } }) as unknown as Parameters<typeof sessionUser>[0];
  const store = (v: unknown) => ({ getItem: (k: string) => (k === AUTH_KEY ? JSON.stringify(v) : null) });
  it('abgelaufener Zugang offline: gespeicherte Person bleibt angemeldet', async () => {
    const u = await sessionUser(fake({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }), store({ user: { id: 'u1' } }));
    expect(u?.id).toBe('u1');
  });
  it('ohne Fehler und ohne Sitzung: abgemeldet', async () => {
    expect(await sessionUser(fake({ data: { session: null }, error: null }), store({ user: { id: 'u1' } }))).toBeNull();
  });
  it('mit Sitzung: die Person der Sitzung', async () => {
    expect((await sessionUser(fake({ data: { session: { user: { id: 'u2' } } }, error: null }), store(null)))?.id).toBe('u2');
  });
});
