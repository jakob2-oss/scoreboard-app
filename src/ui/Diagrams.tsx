/**
 * Kleine Schaubilder für die Art einer Serie (Serie, Liga, Turnier) und das Turnierformat
 * (Duelle, Tische, Gruppen). Punkte sind Spieler in den Spielerfarben, die Sonne ist der Sieger.
 * Flach, ohne Konturen; nur die Verbindungen im Turnierbaum sind Linien.
 */
const C = ['#ef7a5c', '#3fb39b', '#f0b13e', '#e2709a', '#5fa8d3', '#9a7ad6', '#7cb85a', '#f09a4a'];
const dot = (x: number, y: number, c: string, r = 4, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const sun = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="8" fill="var(--sun)"/><circle cx="${x}" cy="${y}" r="3" fill="var(--surface)"/>`;
const tile = (x: number, y: number, w: number, h: number, r = 8, f = 'var(--fill-2)') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
/** Zwei Linien laufen zu einer zusammen */
const join = (x1: number, ya: number, yb: number, x2: number) => {
  const xm = (x1 + x2) / 2;
  return `<path d="M${x1} ${ya}H${xm}V${yb}H${x1}M${xm} ${(ya + yb) / 2}H${x2}"/>`;
};
const lines = (d: string) => `<g fill="none" stroke="var(--faint)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
const svg = (body: string, h = 76) => `<svg viewBox="0 0 240 ${h}" aria-hidden="true">${body}</svg>`;
/** Alle Plätze ausspielen: die Verlierer des Halbfinales spielen um Platz 3 */
const third = (x: number) => lines(join(x + 6, 88, 98, 196)) + dot(x, 88, C[3], 4, 0.6) + dot(x, 98, C[4], 4, 0.6) + `<circle cx="208" cy="93" r="6" fill="${C[7]}"/>`;

/** K.-o.-Baum aus Duellen: 8 Spieler, Viertelfinale, Halbfinale, Finale */
function duels(places = false) {
  const pairs = [11, 29, 47, 65], w = [0, 3, 4, 6];
  let l = '', d = '';
  pairs.forEach((c, k) => { l += join(26, c - 5, c + 5, 74); d += dot(20, c - 5, C[2 * k]) + dot(20, c + 5, C[2 * k + 1]) + dot(80, c, C[w[k]]); });
  l += join(86, 11, 29, 134) + join(86, 47, 65, 134) + join(146, 20, 56, 196);
  d += dot(140, 20, C[3]) + dot(140, 56, C[4]) + sun(208, 38);
  return places ? svg(lines(l) + d + third(140), 106) : svg(lines(l) + d);
}

/** Zwei Tische mit vier Spielern, die beiden Besten gehen an den Finaltisch */
function tables() {
  const table = (x: number, cy: number, cs: number[], fade = false) => tile(x, cy - 16, 56, 32, 12) +
    cs.map((c, i) => dot(x + 16 + (i % 2) * 24, cy - 6 + Math.floor(i / 2) * 12, C[c], 4, fade && i > 1 ? 0.35 : 1)).join('');
  const l = join(64, 19, 57, 104) + '<path d="M164 38H196"/>';
  return svg(lines(l) + table(6, 19, [0, 1, 2, 3], true) + table(6, 57, [4, 5, 6, 7], true) + table(106, 38, [0, 1, 4, 5]) + sun(208, 38));
}

/** Zwei Gruppen, die Besten gehen über Kreuz ins Halbfinale */
function groups(places = false) {
  const group = (y: number, cs: number[]) => tile(6, y, 50, 36, 10) +
    cs.map((c, i) => dot(16, y + 6 + i * 8, C[c], 3, i > 1 ? 0.35 : 1) + `<rect x="23" y="${y + 4.5 + i * 8}" width="${24 - i * 5}" height="3" rx="1.5" fill="var(--faint)"${i > 1 ? ' opacity=".5"' : ''}/>`).join('');
  // A1 gegen B2 oben, B1 gegen A2 unten
  const l = '<path d="M56 8L100 14M56 16L100 62M56 46L100 52M56 54L100 24"/>' + join(110, 19, 57, 150) + '<path d="M160 38H196"/>';
  return svg(lines(l) + group(2, [0, 1, 2, 3]) + group(40, [4, 5, 6, 7]) +
    dot(104, 14, C[0]) + dot(104, 24, C[5]) + dot(104, 52, C[4]) + dot(104, 62, C[1]) +
    dot(156, 33, C[0]) + dot(156, 43, C[4]) + sun(208, 38) + (places ? third(156) : ''), places ? 106 : 76);
}

/** Serie: viele Partien hintereinander, alle zählen in eine Tabelle */
function serie() {
  let d = '';
  for (let i = 0; i < 5; i++) {
    d += tile(6 + i * 28, 27, 22, 22, 7);
    for (let j = 0; j < 3; j++) d += dot(12 + i * 28 + j * 5, 38, C[(i + j) % 3 === 0 ? 0 : (i + j) % 3 === 1 ? 1 : 2], 2.2);
  }
  d += tile(168, 40, 18, 30, 5, C[1]) + tile(190, 24, 18, 46, 5, C[0]) + tile(212, 52, 18, 18, 5, C[2]) + sun(199, 12);
  return svg(d);
}

/** Jeder gegen jeden: Spieltage mit Duellen, dazu eine Tabelle über alle */
function liga() {
  let d = '';
  for (let i = 0; i < 3; i++) d += tile(6 + i * 44, 6, 38, 64, 10, 'var(--fill)') + tile(13 + i * 44, 14, 24, 20, 6) + tile(13 + i * 44, 42, 24, 20, 6);
  [[0, 70], [1, 56], [2, 44], [3, 30]].forEach(([c, w], k) => { d += dot(150, 14 + k * 16, C[c]) + `<rect x="${160}" y="${11 + k * 16}" width="${w}" height="6" rx="3" fill="var(--faint)"/>`; });
  return svg(d);
}

/** Turnier: wer verliert, scheidet aus */
function turnier() {
  const l = join(50, 14, 30, 110) + join(50, 46, 62, 110) + join(122, 22, 54, 186);
  const d = dot(44, 14, C[0]) + dot(44, 30, C[1]) + dot(44, 46, C[2]) + dot(44, 62, C[3]) + dot(116, 22, C[0]) + dot(116, 54, C[3]) + sun(198, 38);
  return svg(lines(l) + d);
}

const ART: Record<string, (places?: boolean) => string> = { duel: duels, tables, groups, serie, liga, turnier };

export function Diagram({ kind, id, places = false }: { kind: keyof typeof ART | string; id?: string; places?: boolean }) {
  return <div className="diagram" id={id} dangerouslySetInnerHTML={{ __html: ART[kind]?.(places) ?? '' }} />;
}
