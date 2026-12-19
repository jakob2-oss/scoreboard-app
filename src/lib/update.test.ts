import { describe, expect, it } from 'vitest';
import { newer } from './update';

describe('Versionen vergleichen', () => {
  it('erkennt nur echte neuere Versionen', () => {
    expect(newer('1.2.0', '1.1.9')).toBe(true);
    expect(newer('1.10.0', '1.9.0')).toBe(true);
    expect(newer('1.1.0', '1.1.0')).toBe(false);
    expect(newer('1.0.9', '1.1.0')).toBe(false);
    expect(newer('2', '1.9.9')).toBe(true);
  });
});
