/**
 * Abzeichen je Spiel (Gold, Silber, Bronze): eine eigene, weich geformte Fläche mit hellem Feld und in der Mitte das Zeichen
 * des Spiels. Nur Flächen, keine Konturen. Koordinaten in -20..20.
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
  // Schelle: Kugel mit Band, Schlitz und Öse
  binokel: `<circle cy="-6.6" r="2" ${F}/><circle cy="-6.6" r=".9" ${H}/><circle cy="1" r="6.6" ${F}/><rect x="-6.6" y="-.6" width="13.2" height="1.6" ${H}/><circle cy="4.2" r="1.3" ${H}/><rect x="-.5" y="4.2" width="1" height="3.4" ${H}/>`,
  heart: `<path d="M0 7C-8.5 1-8.5-7-3.6-7c1.8 0 3 1.2 3.6 3 .6-1.8 1.8-3 3.6-3C8.5-7 8.5 1 0 7z" ${F}/>`,
  star: `<path d="M0-8l2.4 4.8 5.2.8-3.8 3.7.9 5.2L0 4 -4.7 6.5l.9-5.2-3.8-3.7 5.2-.8z" ${F}/>`
};
SIGNS.schafkopf = SIGNS.heart; SIGNS.doppelkopf = SIGNS.romme;

/**
 * Form je Spiel: Kreis mit Ausbuchtungen. [Buchtungen, Tiefe, Drehung in Grad, Schiefe, Streckung]
 * Die Schiefe ist eine zweite, schwache Welle, damit nichts ganz gleichmäßig wirkt.
 */
const FORMS: Record<string, [number, number, number, number, number]> = {
  kniffel: [4, .06, 45, .02, 1], wizard: [5, .09, -90, .03, 1], romme: [2, .06, 30, .03, 1], uno: [3, .08, -90, .02, 1],
  skyjo: [2, .1, 90, .04, .95], phase10: [7, .035, 0, .03, 1], arschloch: [3, .07, 90, .03, 1], qwixx: [4, .1, 0, .02, 1],
  schocken: [1, .07, -90, .05, 1], chic: [4, .13, 0, .02, .92], scrabble: [4, .05, 57, .04, 1], siedler: [6, .06, -90, .01, 1],
  monopoly: [5, .05, -90, .04, 1], skat: [3, .06, -90, .05, 1], schwimmen: [8, .04, 0, .05, 1], binokel: [10, .03, 0, .03, 1],
  star: [5, .05, -54, .04, 1]
};
FORMS.schafkopf = FORMS.binokel; FORMS.doppelkopf = FORMS.romme;

function blob(key: string, R: number): string {
  const [n, amp, turn, skew, sy] = FORMS[key] ?? FORMS.star;
  const t0 = turn * Math.PI / 180, N = 48;
  const pts = Array.from({ length: N }, (_, i) => {
    const a = i / N * 2 * Math.PI;
    const r = R * (1 + amp * Math.cos(n * (a - t0)) + skew * Math.sin(2 * a + 1));
    return [r * Math.cos(a), r * Math.sin(a) * sy];
  });
  // geschlossene Catmull-Rom-Kurve als Bézier
  const f = (v: number) => v.toFixed(2);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Farben je Stufe: Fläche, helles Feld, Zeichen */
const TONES: Record<string, [string, string, string]> = {
  gold: [GOLD, LIGHT, INK], silber: ['#aab2c6', '#dde1ea', '#4f5872'], bronze: ['#c98a5a', '#ecc3a0', '#6b3f1f']
};

/** Abzeichen einer Stufe: gleiche Form und gleiches Zeichen je Spiel, Gold, Silber und Bronze unterscheiden sich in der Farbe */
export function emblem(key: string, tier: string): string {
  const k = SIGNS[key] ? key : 'star', [base, light, ink] = TONES[tier] ?? TONES.gold;
  return `<path d="${blob(k, 16.5)}" fill="${base}"/><path d="${blob(k, 13)}" fill="${light}"/>${SIGNS[k]}`
    .split(`fill="${LIGHT}"`).join(`fill="${light}"`).split(`fill="${INK}"`).join(`fill="${ink}"`);
}
export const goldEmblem = (key: string) => emblem(key, 'gold');

// ---------------------------------------------------------------- Pech

// Dunkle Gewitterwolke mit hellem Zeichen: klar anders als Silber (hell mit dunklem Zeichen)
const GREY: [string, string, string] = ['#5e5a76', '#77738f', '#e6e3f0'];

/** Pechsträhne: runde dunkelgraue Wolke mit dem Zeichen des Spiels */
function cloud(key: string): string {
  const k = SIGNS[key] ? key : 'star';
  const puff = (f: string, R: number, r: number) => Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * 2 * Math.PI - Math.PI / 2;
    return `<circle cx="${(R * Math.cos(a) * 1.08).toFixed(1)}" cy="${(R * Math.sin(a) * .92).toFixed(1)}" r="${r}" fill="${f}"/>`;
  }).join('') + `<circle r="${R}" fill="${f}"/>`;
  const sign = SIGNS[k].split(`fill="${LIGHT}"`).join(`fill="${GREY[1]}"`).split(`fill="${INK}"`).join(`fill="${GREY[2]}"`);
  return `${puff(GREY[0], 12, 6.2)}${puff(GREY[1], 9.6, 4.6)}<g transform="scale(.72)">${sign}</g>`;
}

/** Unglücksrabe: Rabe im Flug von unten, bei allen Spielen gleich; Farbe aus --raven (hell und dunkel) */
const RAVEN = (() => {
  const c = 'style="fill:var(--raven)"';
  const finger = (x: number, a: number, len: number) => `<path transform="rotate(${a} ${x} -15)" d="M${x - 1.15}-14C${x - 1.15}-${15 + len * .55} ${x - .35}-${15 + len} ${x}-${15 + len}C${x + .35}-${15 + len} ${x + 1.15}-${15 + len * .55} ${x + 1.15}-14z" ${c}/>`;
  // Flügel nach oben gezeichnet: breite Fläche, außen sechs getrennte Schwungfedern
  const wing = `<path d="M-6.5 0C-9-6-9.5-10.5-7.5-15.5L6.5-16C7-11 6.8-5 5.2 0z" ${c}/>` +
    ([[-6.2, -24, 4.2], [-3.9, -14, 5.6], [-1.5, -5, 6.4], [.9, 3, 6.6], [3.3, 10, 6], [5.6, 17, 4.8]] as const).map(([x, a, l]) => finger(x, a, l)).join('');
  return `<g transform="translate(1 0) scale(.84)">
    <g transform="translate(-1 -1.5) rotate(-8)">${wing}</g>
    <g transform="translate(1.5 1.5) scale(1 -1) rotate(-14)">${wing}</g>
    <path d="M-6-2.8L-13.5-6.8C-16-5.4-18.6-2.4-19.4 0-18.6 2.4-16 5.4-13.5 6.8L-6 2.8z" ${c}/>
    <ellipse cx="0" cy="0" rx="9.5" ry="4.3" ${c}/><circle cx="9.8" cy="0" r="3.2" ${c}/>
    <path d="M12-2C14.5-1.7 17-.6 19 .6 17 1.4 14.5 1.9 12 2z" ${c}/></g>`;
})();

/** Pech-Abzeichen: Stufe 0 Pechsträhne (Wolke), Stufe 1 Unglücksrabe */
export const pechEmblem = (key: string, level: number) => (level ? RAVEN : cloud(key));

