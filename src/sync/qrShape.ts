import type { encode } from 'uqr';

export type QrShape = { size: number; dots: [number, number][]; finders: [number, number][] };

/** Zerlegt einen QR-Code in Punkte (Daten) und die drei Ecken zum Ausrichten, die als Quadrate gezeichnet werden. */
export function qrShape(enc: typeof encode, text: string): QrShape {
  const r = enc(text, { ecc: 'M', border: 0 });
  const n = r.size;
  const finders: [number, number][] = [[0, 0], [n - 7, 0], [0, n - 7]];
  const inFinder = (x: number, y: number) => finders.some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  const dots: [number, number][] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (r.data[y][x] && !inFinder(x, y)) dots.push([x, y]);
  return { size: n, dots, finders };
}
