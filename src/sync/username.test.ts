import { describe, expect, it } from 'vitest';
import { emailToName, nameToEmail, validName } from './username';

describe('Benutzername', () => {
  it('prüft Namen', () => {
    expect(validName('jakob')).toBe(true);
    expect(validName(' Jakob.S ')).toBe(true);
    expect(validName('ja')).toBe(false);
    expect(validName('jakob steck')).toBe(false);
    expect(validName('.jakob')).toBe(false);
    expect(validName('jakob-')).toBe(false);
    expect(validName('ä')).toBe(false);
    expect(validName('test@oinano.app')).toBe(true);
    expect(validName('a@b')).toBe(false);
  });
  it('macht daraus eine Adresse und zurück', () => {
    expect(nameToEmail(' Jakob ')).toBe('jakob@nutzer.oinano.app');
    expect(nameToEmail('Test@Oinano.app')).toBe('test@oinano.app');
    expect(emailToName('jakob@nutzer.oinano.app')).toBe('jakob');
    expect(emailToName('test@oinano.app')).toBe('test@oinano.app');
    expect(emailToName(null)).toBe(null);
  });
});
