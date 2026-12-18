import { describe, expect, it } from 'vitest';
import { formatCode, inviteLink, normalizeCode, tokenFromLink } from './account';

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
