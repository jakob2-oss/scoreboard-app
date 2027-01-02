import { describe, expect, it } from 'vitest';
import { ANIMALS, NO_ANIMAL, accent, animalName, animalOf, animalSvg, defaultAnimal } from './animals';

describe('Tier-Avatare', () => {
  it('mindestens 50 Tiere, jedes mit Namen und gültigem SVG', () => {
    expect(ANIMALS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(ANIMALS).size).toBe(ANIMALS.length);
    for (const k of ANIMALS) {
      expect(animalName(k).length).toBeGreaterThan(1);
      const s = animalSvg(k, '#f3a98f');
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/NaN|undefined/);
      // Gruppen geschlossen, keine halben Tags
      expect((s.match(/<g[ >]/g) ?? []).length).toBe((s.match(/<\/g>/g) ?? []).length);
      expect((s.match(/</g) ?? []).length).toBe((s.match(/>/g) ?? []).length);
    }
  });
  it('Standardtier bleibt für dieselbe ID gleich, Wahl und Buchstabe haben Vorrang', () => {
    expect(defaultAnimal('abc')).toBe(defaultAnimal('abc'));
    expect(ANIMALS).toContain(animalOf({ id: 'x1', name: 'Anna' }));
    expect(animalOf({ id: 'x1', name: 'Anna', animal: 'eule' })).toBe('eule');
    expect(animalOf({ id: 'x1', name: 'Anna', animal: NO_ANIMAL })).toBeNull();
    expect(animalOf({ id: 'x1', name: 'Anna', animal: 'gibtsnicht' })).toBe(animalOf({ id: 'x1', name: 'Anna' }));
  });
  it('Standardtiere verteilen sich über viele Arten', () => {
    const seen = new Set(Array.from({ length: 400 }, (_, i) => defaultAnimal('spieler-' + i)));
    expect(seen.size).toBeGreaterThan(ANIMALS.length * .8);
  });
  it('Accessoire-Farbe ist dunkler als die Pastellfarbe', () => {
    const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (n >> 16) + ((n >> 8) & 255) + (n & 255); };
    for (const c of ['#f3a98f', '#86cbb8', '#f2cf86', '#eda7bf', '#97c4e3', '#bba8e6', '#b2d59a', '#f4bf91']) expect(lum(accent(c))).toBeLessThan(lum(c));
  });
});
