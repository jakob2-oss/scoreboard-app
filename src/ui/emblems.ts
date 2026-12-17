/**
 * Gold-Abzeichen je Spiel: schlichte Scheibe mit hellem Feld und in der Mitte das Zeichen des Spiels. Nur Flächen, keine Konturen. Koordinaten in -20..20.
 */
const GOLD = '#f0b13e', LIGHT = '#f8d27a', INK = '#8a5a14';
const H = `fill="${LIGHT}"`, F = `fill="${INK}"`;

const rot = (a: number, inner: string) => `<g transform="rotate(${a})">${inner}</g>`;
const card = (x = 0, a = 0, hole = '') => rot(a, `<rect x="${x - 4.5}" y="-6.5" width="9" height="13" rx="2" ${F}/>${hole}`);

const SIGNS: Record<string, string> = {
  kniffel: `<rect x="-6.5" y="-6.5" width="13" height="13" rx="3" ${F}/>${[[-3, -3], [3, 3], [0, 0], [3, -3], [-3, 3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" ${H}/>`).join('')}`,
  wizard: `<circle cx="-1.5" cy="0.5" r="7" ${F}/><circle cx="1.8" cy="-1.8" r="5.6" ${H}/><path d="M4.2-4.6l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3L.9-2.2l2.3-.3z" ${F}/>`,
  romme: card(-3.5, -20) + card(3.5, 18, `<circle cx="3.5" cy="0" r="1.8" ${H}/>`),
  uno: rot(-12, `<rect x="-5" y="-7" width="10" height="14" rx="2" ${F}/><ellipse rx="3.2" ry="5" transform="rotate(30)" ${H}/>`),
  skyjo: card(0, -8, `<circle r="3" ${H}/><circle r="1.5" ${F}/>`),
  phase10: `<rect x="-7" y="1" width="3.6" height="6" rx="1.2" ${F}/><rect x="-1.8" y="-3" width="3.6" height="10" rx="1.2" ${F}/><rect x="3.4" y="-7" width="3.6" height="14" rx="1.2" ${F}/>`,
  arschloch: `<path d="M-7.5 5l-1.8-9 4.6 3.2L0-7l4.7 6.2 4.6-3.2-1.8 9z" ${F}/><rect x="-7.5" y="5.8" width="15" height="2" rx="1" ${F}/>`,
  qwixx: `${rot(45, `<rect x="-1.7" y="-8" width="3.4" height="16" rx="1.7" ${F}/>`)}${rot(-45, `<rect x="-1.7" y="-8" width="3.4" height="16" rx="1.7" ${F}/>`)}`,
  schocken: `<path d="M-6-6h12l-2 13h-8z" ${F}/><rect x="-7" y="-8" width="14" height="3" rx="1.5" ${F}/>`,
  chic: `<path d="M0-8l7 6-7 10-7-10z" ${F}/><path d="M-3.5-5h7l-3.5 3z" ${H}/>`,
  scrabble: `<rect x="-6.5" y="-6.5" width="13" height="13" rx="2.5" ${F}/><rect x="-3.5" y="-3.5" width="7" height="2" rx="1" ${H}/><rect x="-1" y="-3.5" width="2" height="7.5" rx="1" ${H}/>`,
  siedler: `<path d="M0-8l7 4v8L0 8l-7-4v-8z" ${F}/><circle r="2" ${H}/>`,
  monopoly: `<path d="M-7 0L0-7 7 0v7h-14z" ${F}/><rect x="-1.6" y="2" width="3.2" height="5" rx="1" ${H}/>`,
  skat: `<path d="M0-8C-6.5-1.5-7.5 2-4.5 4c1.7 1.1 3.4 0 4-1l-1.6 5h4.2l-1.6-5c.6 1 2.3 2.1 4 1 3-2 2-5.5-4.5-12z" ${F}/>`,
  schwimmen: `<path d="M-8-2c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0v3.4c-2.7 2.6-5.3 2.6-8 0s-5.3-2.6-8 0z" ${F}/><path d="M-8 4c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0v3c-2.7 2.6-5.3 2.6-8 0s-5.3-2.6-8 0z" ${F}/>`,
  binokel: `<path d="M0 7C-8.5 1-8.5-7-3.6-7c1.8 0 3 1.2 3.6 3 .6-1.8 1.8-3 3.6-3C8.5-7 8.5 1 0 7z" ${F}/>`,
  star: `<path d="M0-8l2.4 4.8 5.2.8-3.8 3.7.9 5.2L0 4 -4.7 6.5l.9-5.2-3.8-3.7 5.2-.8z" ${F}/>`
};
SIGNS.schafkopf = SIGNS.binokel; SIGNS.doppelkopf = SIGNS.romme;

export function goldEmblem(key: string): string {
  return `<circle r="17" fill="${GOLD}"/><circle r="13.5" fill="${LIGHT}"/>${SIGNS[key] ?? SIGNS.star}`;
}
