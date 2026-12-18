import { describe, expect, it } from 'vitest';
import { encode } from 'uqr';
import { qrShape } from './qrShape';

describe('qrShape', () => {
  it('trennt Ecken und Datenpunkte', () => {
    const link = 'https://jakob2-oss.github.io/scoreboard-app/#/einladung/0123456789abcdef0123456789abcdef';
    const s = qrShape(encode, link);
    const raw = encode(link, { ecc: 'M', border: 0 });
    expect(s.size).toBe(raw.size);
    expect(s.finders).toEqual([[0, 0], [s.size - 7, 0], [0, s.size - 7]]);
    // jeder dunkle Punkt außerhalb der Ecken ist genau einmal dabei
    let dark = 0;
    raw.data.forEach((row, y) => row.forEach((d, x) => {
      const corner = (x < 7 && y < 7) || (x >= s.size - 7 && y < 7) || (x < 7 && y >= s.size - 7);
      if (d && !corner) dark++;
    }));
    expect(s.dots.length).toBe(dark);
    expect(s.dots.every(([x, y]) => raw.data[y][x])).toBe(true);
  });
});
