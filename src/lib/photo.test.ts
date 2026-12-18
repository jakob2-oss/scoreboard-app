import { describe, expect, it } from 'vitest';
import { cropRect } from './photo';

describe('Foto zuschneiden', () => {
  it('Zoom 1: größter Ausschnitt im Seitenverhältnis, mittig', () => {
    const r = cropRect({ x: 0.5, y: 0.5, z: 1 }, 4000, 3000, 1);
    expect([r.sx, r.sy, r.sw, r.sh]).toEqual([500, 0, 3000, 3000]);
    const b = cropRect({ x: 0.5, y: 0.5, z: 1 }, 3000, 4000, 1170 / 840);
    expect(b.sw).toBe(3000); expect(Math.round(b.sh)).toBe(2154);
  });
  it('Zoom 2 halbiert den Ausschnitt', () => {
    const r = cropRect({ x: 0.5, y: 0.5, z: 2 }, 4000, 3000, 1);
    expect([r.sw, r.sh]).toEqual([1500, 1500]);
    expect([r.sx, r.sy]).toEqual([1250, 750]);
  });
  it('Mitte bleibt im Bild, kein freier Rand', () => {
    const r = cropRect({ x: 0, y: 1, z: 2 }, 4000, 3000, 1);
    expect([r.sx, r.sy]).toEqual([0, 1500]);
    expect(r.crop.x).toBeCloseTo(750 / 4000); expect(r.crop.y).toBeCloseTo(2250 / 3000);
  });
  it('Zoom begrenzt auf 1 bis 4', () => {
    expect(cropRect({ x: 0.5, y: 0.5, z: 0.2 }, 100, 100, 1).crop.z).toBe(1);
    expect(cropRect({ x: 0.5, y: 0.5, z: 9 }, 100, 100, 1).crop.z).toBe(4);
  });
});
