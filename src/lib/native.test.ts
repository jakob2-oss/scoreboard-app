import { describe, expect, it } from 'vitest';
import { isAppLink } from './native';

describe('Links für die App', () => {
  it('nimmt eigenes Schema und Einladungsseite, sonst nichts', () => {
    expect(isAppLink('oinano://einladung/abc')).toBe(true);
    expect(isAppLink('https://jakob2-oss.github.io/scoreboard-app/einladung.html#abc/K7M4QPX')).toBe(true);
    expect(isAppLink('https://jakob2-oss.github.io/scoreboard-app/')).toBe(false);
    expect(isAppLink('https://example.org/scoreboard-app/einladung.html')).toBe(false);
    expect(isAppLink('file:///tmp/partie.json')).toBe(false);
  });
});
