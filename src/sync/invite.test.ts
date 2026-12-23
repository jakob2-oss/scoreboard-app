import { beforeEach, describe, expect, it } from 'vitest';
import { acceptPendingInvite, catchInviteFromUrl, pendingInvite, rememberInvite } from './invite';
import { inviteLink, tokenFromLink } from './account';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: k => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: k => { store.delete(k); },
    clear: () => store.clear(), key: () => null, length: 0
  };
});
const tok = 'ab'.repeat(32);

describe('Einladungslink', () => {
  it('merkt den Token und nimmt ihn aus der Adresse', () => {
    let replaced = '';
    const href = `https://jakob2-oss.github.io/scoreboard-app/#/einladung/${tok}`;
    expect(catchInviteFromUrl({ href, hash: '' }, { replaceState: (_d, _t, u) => { replaced = String(u); } })).toBe(tok);
    expect(pendingInvite()).toBe(tok);
    expect(replaced).toBe('https://jakob2-oss.github.io/scoreboard-app/');
  });
  it('ohne Einladung passiert nichts', () => {
    expect(catchInviteFromUrl({ href: 'https://x/scoreboard-app/', hash: '' }, { replaceState: () => { throw new Error('nein'); } })).toBeNull();
  });
  it('angenommen: vergessen; offline: behalten; ungültig: vergessen', async () => {
    store.set('oinano.invite', tok);
    expect(await acceptPendingInvite(async () => { throw new Error('Failed to fetch'); }, async () => null)).toBeNull();
    expect(pendingInvite()).toBe(tok);
    expect(await acceptPendingInvite(async () => ({ friend: 'u1' }), async () => 'Lena')).toBe('Lena');
    expect(pendingInvite()).toBeNull();
    store.set('oinano.invite', tok);
    await acceptPendingInvite(async () => { throw new Error('Einladung ungültig'); }, async () => null);
    expect(pendingInvite()).toBeNull();
  });
  it('Einladungsseite, Web-Version und App-Link liefern denselben Token', () => {
    expect(inviteLink(tok)).toBe(`https://jakob2-oss.github.io/scoreboard-app/einladung.html#${tok}`);
    expect(tokenFromLink(inviteLink(tok))).toBe(tok);
    expect(tokenFromLink(`https://jakob2-oss.github.io/scoreboard-app/#/einladung/${tok}`)).toBe(tok);
    expect(tokenFromLink(`oinano://einladung/${tok}`)).toBe(tok);
    expect(tokenFromLink('oinano://einladung/kurz')).toBeNull();
    // Fester Freundeslink mit Code hinter dem Token
    expect(inviteLink(tok, 'K7M4QPX')).toBe(`https://jakob2-oss.github.io/scoreboard-app/einladung.html#${tok}/K7M4QPX`);
    expect(tokenFromLink(inviteLink(tok, 'K7M4QPX'))).toBe(tok);
    expect(rememberInvite(inviteLink(tok, 'K7M4QPX'))).toBe(true);
    expect(pendingInvite()).toBe(tok);
    localStorage.removeItem('oinano.invite');
  });
  it('App über oinano:// geöffnet: Token gemerkt', () => {
    expect(rememberInvite('oinano://andere/sache')).toBe(false);
    expect(pendingInvite()).toBeNull();
    expect(rememberInvite(`oinano://einladung/${tok}`)).toBe(true);
    expect(pendingInvite()).toBe(tok);
  });
});
