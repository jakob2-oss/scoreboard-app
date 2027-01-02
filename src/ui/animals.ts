// Tier-Avatare: flach und geometrisch wie die übrigen Illustrationen, ohne Konturen.
// Jede Fläche hat zwei bis drei Töne (Licht von links oben), Augen mit Glanzpunkt, und jedes Tier trägt
// etwas in der Farbe des Spielers. Zeichenfläche 100 × 100, der Kreis schneidet per CSS zu (.av.ani svg).
import { tr } from '../i18n';

type Draw = (acc: string) => string;

// ---------- Werkzeug ----------
const f = (n: number) => Math.round(n * 10) / 10;
/** Teil spiegeln an der Mittelachse x = 50 */
const M = (part: string) => `${part}<g transform="matrix(-1 0 0 1 100 0)">${part}</g>`;
const eye = (x: number, y: number, r: number, col = '#2a2034') =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 1.12)}" fill="${col}"/><circle cx="${f(x - r * .32)}" cy="${f(y - r * .4)}" r="${f(r * .36)}" fill="#fff"/><circle cx="${f(x + r * .38)}" cy="${f(y + r * .3)}" r="${f(r * .15)}" fill="#fff" opacity=".8"/>`;
const eyes = (y: number, dx: number, r: number, col?: string) => eye(50 - dx, y, r, col) + eye(50 + dx, y, r, col);
const blush = (y: number, dx: number, col = '#f08e8e') => M(`<ellipse cx="${50 - dx}" cy="${y}" rx="5.5" ry="3.2" fill="${col}" opacity=".32"/>`);
/** Lichtsichel oben links auf einer Ellipse */
const shine = (cx: number, cy: number, rx: number, ry: number, col = '#fff', op = .22) => {
  const P = (a: number, k: number) => `${f(cx + rx * k * Math.cos(a * Math.PI / 180))} ${f(cy + ry * k * Math.sin(a * Math.PI / 180))}`;
  return `<path d="M${P(200, .86)}A${f(rx * .86)} ${f(ry * .86)} 0 0 1 ${P(268, .86)}A${f(rx * 1.25)} ${f(ry * 1.25)} 0 0 0 ${P(200, .86)}z" fill="${col}" opacity="${op}"/>`;
};
/** Fläche in drei Tönen: Schatten rechts, Grundton, Licht */
const blob = (cx: number, cy: number, rx: number, ry: number, c: string, d: string, l?: string) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${d}"/><ellipse cx="${f(cx - rx * .06)}" cy="${f(cy - ry * .02)}" rx="${f(rx * .94)}" ry="${f(ry * .97)}" fill="${c}"/>${l ? shine(cx, cy, rx, ry, l, .9) : shine(cx, cy, rx, ry)}`;
const nose = (y: number, w = 7, col = '#3b2a30') =>
  `<path d="M${50 - w} ${y}C${50 - w} ${y - 4.5} ${50 + w} ${y - 4.5} ${50 + w} ${y} ${50 + w} ${y + 4} ${50 + w * .4} ${y + 6.5} 50 ${y + 6.5}S${50 - w} ${y + 4} ${50 - w} ${y}z" fill="${col}"/><ellipse cx="${f(50 - w * .35)}" cy="${f(y - 1.3)}" rx="${f(w * .36)}" ry="1.2" fill="#fff" opacity=".5"/>`;
const smile = (y: number, w = 6, col = '#4a2f35') => `<path d="M${50 - w} ${y}C${50 - w * .5} ${y + 4.5} ${50 + w * .5} ${y + 4.5} ${50 + w} ${y}" stroke="${col}" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
const grin = (y: number, w = 7, col = '#4a2f35') => `<path d="M${50 - w} ${y}C${50 - w * .6} ${y + 8} ${50 + w * .6} ${y + 8} ${50 + w} ${y} ${50 + w * .4} ${y + 2} ${50 - w * .4} ${y + 2} ${50 - w} ${y}z" fill="${col}"/><ellipse cx="50" cy="${y + 4.6}" rx="${f(w * .45)}" ry="1.8" fill="#ee8a8a"/>`;
const catMouth = (y: number, col = '#5c5670') => `<path d="M50 ${y}v2.6M50 ${y + 2.6}c-2 2-4 2-5.5 .8M50 ${y + 2.6}c2 2 4 2 5.5 .8" stroke="${col}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
const whiskers = (y: number, x = 31, col = '#fff', op = .8) => M(`<path d="M${x} ${y}L${x - 17} ${y - 3}M${x} ${y + 4}L${x - 16} ${y + 5}" stroke="${col}" stroke-width="1.1" opacity="${op}" stroke-linecap="round"/>`);
const brows = (y: number, dx: number, col: string) => M(`<path d="M${50 - dx - 5} ${y}C${50 - dx - 2} ${y - 2} ${50 - dx + 2} ${y - 2} ${50 - dx + 5} ${y - .5}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>`);
const ptEar = (c: string, d: string, inner: string, x1 = 20, tip = 10, y = 44) =>
  M(`<path d="M${x1} ${y}L${x1 + 4} ${tip} ${x1 + 26} ${y - 14}z" fill="${d}"/><path d="M${x1 + 2} ${y - 2}L${x1 + 5.5} ${tip + 4} ${x1 + 23} ${y - 14}z" fill="${c}"/><path d="M${x1 + 6} ${y - 8}L${x1 + 8} ${tip + 9} ${x1 + 18} ${y - 14}z" fill="${inner}"/>`);
const rdEar = (x: number, y: number, r: number, c: string, d: string, inner: string) =>
  M(`<circle cx="${x}" cy="${y}" r="${r}" fill="${d}"/><circle cx="${x - .5}" cy="${y - .5}" r="${f(r * .92)}" fill="${c}"/><circle cx="${x + .8}" cy="${y + .8}" r="${f(r * .52)}" fill="${inner}"/>`);
/** Kopf in Standardlage */
const head = (c: string, d: string, l?: string, rx = 33, ry = 29, cy = 56) => blob(50, cy, rx, ry, c, d, l);
const dk = '#000';

// ---------- Schultern mit Accessoire in Spielerfarbe ----------
const body = (c: string, d: string) => `<ellipse cx="50" cy="113" rx="41" ry="31" fill="${d}"/><ellipse cx="47" cy="113" rx="38" ry="30" fill="${c}"/>`;
const scarf = (acc: string) => `<path d="M28 86C36 93 64 93 72 86L74 94C64 101 36 101 26 94z" fill="${acc}"/><path d="M28 86C36 93 64 93 72 86L72.6 88.4C62 95 38 95 27.4 88.4z" fill="#fff" opacity=".22"/><path d="M60 92l9 12-3 3-9-11z" fill="${acc}"/><path d="M60 92l9 12-3 3-9-11z" fill="${dk}" opacity=".12"/>`;
const bow = (acc: string, y = 91) => `<g transform="translate(50 ${y})"><path d="M-3-3L-15-9C-17-3-17 3-15 9L-3 3z" fill="${acc}"/><path d="M3-3L15-9C17-3 17 3 15 9L3 3z" fill="${acc}"/><path d="M3 0L15 0 15 9 3 3z" fill="${dk}" opacity=".12"/><rect x="-4" y="-4.5" width="8" height="9" rx="2.5" fill="${acc}"/><rect x="-4" y="-4.5" width="8" height="3" rx="1.5" fill="#fff" opacity=".3"/></g>`;
const collar = (acc: string) => `<path d="M28 87C36 94 64 94 72 87L73 92C64 99 36 99 27 92z" fill="${acc}"/><circle cx="50" cy="97" r="5" fill="#f0c35a"/><path d="M45.5 97h9" stroke="#c99a35" stroke-width="1.2"/><circle cx="48.5" cy="95.5" r="1.4" fill="#fff" opacity=".6"/>`;
const shirt = (acc: string) => `<path d="M14 100C20 90 34 86 50 86S80 90 86 100V110H14z" fill="${acc}"/><path d="M40 86L50 98 60 86z" fill="#fff" opacity=".9"/><path d="M14 100C20 90 34 86 50 86 36 88 24 93 18 102z" fill="#fff" opacity=".2"/>`;
const beanie = (acc: string, y = 36, w = 29) => `<path d="M${50 - w} ${y}C${50 - w + 2} ${y - 16} ${50 - 12} ${y - 23} 50 ${y - 23}S${50 + w - 2} ${y - 16} ${50 + w} ${y}C${50 + 16} ${y - 5} ${50 - 16} ${y - 5} ${50 - w} ${y}z" fill="${acc}"/><path d="M${50 - w} ${y}C${50 - w + 2} ${y - 16} ${50 - 12} ${y - 23} 50 ${y - 23} ${50 - 10} ${y - 20} ${50 - w + 6} ${y - 12} ${50 - w + 4} ${y - 1}z" fill="#fff" opacity=".22"/><path d="M${50 - w - 2} ${y - 2}C${50 - 16} ${y - 8} ${50 + 16} ${y - 8} ${50 + w + 2} ${y - 2}L${50 + w + 3} ${y + 4}C${50 + 16} ${y - 2} ${50 - 16} ${y - 2} ${50 - w - 3} ${y + 4}z" fill="${acc}"/><path d="M${50 - w - 2} ${y - 2}C${50 - 16} ${y - 8} ${50 + 16} ${y - 8} ${50 + w + 2} ${y - 2}L${50 + w + 3} ${y + 4}C${50 + 16} ${y - 2} ${50 - 16} ${y - 2} ${50 - w - 3} ${y + 4}z" fill="${dk}" opacity=".14"/><circle cx="50" cy="${y - 24}" r="6" fill="${acc}"/><circle cx="48" cy="${y - 26}" r="2.4" fill="#fff" opacity=".35"/>`;
const band = (acc: string, y = 38, w = 32) => `<path d="M${50 - w} ${y}C${50 - 14} ${y - 6} ${50 + 14} ${y - 6} ${50 + w} ${y}L${50 + w - 1} ${y + 6}C${50 + 14} ${y} ${50 - 14} ${y} ${50 - w + 1} ${y + 6}z" fill="${acc}"/><path d="M${50 - w} ${y}C${50 - 14} ${y - 6} ${50 + 14} ${y - 6} ${50 + w} ${y}L${50 + w - .2} ${y + 2}C${50 + 14} ${y - 4} ${50 - 14} ${y - 4} ${50 - w + .2} ${y + 2}z" fill="#fff" opacity=".28"/>`;
const flower = (acc: string, x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="3.6" ry="6" transform="rotate(${a}) translate(0 -5)" fill="${acc}"/>`).join('')}<circle r="3.4" fill="#f6d36b"/><circle cx="-1" cy="-1" r="1.2" fill="#fff" opacity=".6"/></g>`;
const cap = (acc: string, y = 34) => `<path d="M21 ${y}C21 ${y - 18} 34 ${y - 26} 50 ${y - 26}S79 ${y - 18} 79 ${y}z" fill="${acc}"/><path d="M21 ${y}C21 ${y - 18} 34 ${y - 26} 50 ${y - 26} 38 ${y - 22} 28 ${y - 14} 27 ${y}z" fill="#fff" opacity=".22"/><path d="M46 ${y - 1}H88C92 ${y - 1} 92 ${y + 5} 88 ${y + 5}H46z" fill="${acc}"/><path d="M46 ${y + 2}H90C91 ${y + 4} 90 ${y + 5} 88 ${y + 5}H46z" fill="${dk}" opacity=".16"/><circle cx="50" cy="${y - 26}" r="3.2" fill="${acc}"/>`;
const glasses = (y: number, dx: number, acc: string) => `${M(`<circle cx="${50 - dx}" cy="${y}" r="8" fill="#fff" opacity=".18"/><circle cx="${50 - dx}" cy="${y}" r="8" fill="none" stroke="${acc}" stroke-width="2.6"/>`)}<path d="M${50 - dx + 8} ${y - 1}Q50 ${y - 4} ${50 + dx - 8} ${y - 1}" stroke="${acc}" stroke-width="2.4" fill="none"/>`;
const bandana = (acc: string) => `<path d="M26 87C36 93 64 93 74 87L50 108z" fill="${acc}"/><path d="M26 87C36 93 64 93 74 87L72 90C62 95 38 95 28 90z" fill="${dk}" opacity=".12"/><circle cx="42" cy="95" r="1.4" fill="#fff" opacity=".7"/><circle cx="55" cy="94" r="1.4" fill="#fff" opacity=".7"/><circle cx="49" cy="101" r="1.4" fill="#fff" opacity=".7"/>`;

// ---------- Tiere ----------
const A: Record<string, Draw> = {
  fuchs: acc => `${body('#e8834a', '#c8663a')}${scarf(acc)}
    ${M(`<path d="M21 44L25 10 46 30z" fill="#c8663a"/><path d="M23 42L26.5 14 43 30z" fill="#e8834a"/><path d="M26 34L28 18 38 29z" fill="#5b3a44"/><path d="M27.5 31L29 21 35 28z" fill="#f4b9a0" opacity=".6"/>`)}
    <path d="M17 52C17 33 33 25 50 25S83 33 83 52C83 63 71 76 50 84 29 76 17 63 17 52z" fill="#c8663a"/>
    <path d="M17 52C17 33 33 25 49 25S79 33 79 51C79 62 68 75 49 83 29 76 17 63 17 52z" fill="#e8834a"/>
    <path d="M24 37C30 30 39 27 47 27 38 30 30 35 26 43z" fill="#f4a36b" opacity=".8"/>
    ${M(`<path d="M17 53C26 56 36 60 50 84 29 76 17 64 17 53z" fill="#fbf1e4"/>`)}
    ${eyes(52, 12, 4.6)}${brows(44.5, 12, '#a94f2a')}
    <path d="M45 70C45 67 55 67 55 70 55 73 52 75 50 75S45 73 45 70z" fill="#3b2a33"/><ellipse cx="48" cy="69" rx="2" ry="1" fill="#fff" opacity=".5"/>
    ${blush(61, 19)}`,

  eule: acc => `<ellipse cx="50" cy="110" rx="42" ry="34" fill="#7f5d43"/><ellipse cx="48" cy="110" rx="39" ry="33" fill="#9c7656"/><ellipse cx="50" cy="104" rx="22" ry="22" fill="#e9d6b9"/>
    ${[0, 1, 2].map(r => [-1, 0, 1].map(c => `<path d="M${50 + c * 9 - 3} ${89 + r * 7}q3 3 6 0" stroke="#c9ab85" stroke-width="1.8" fill="none" stroke-linecap="round"/>`).join('')).join('')}
    ${M(`<path d="M20 38L22 14 38 28z" fill="#7f5d43"/><path d="M22 36L23.5 18 35 28z" fill="#9c7656"/>`)}
    ${head('#9c7656', '#7f5d43', '#b89070', 34, 32, 54)}
    ${M(`<circle cx="35" cy="52" r="15" fill="#f3e6cf"/><circle cx="35" cy="52" r="9.5" fill="#f0b13e"/><path d="M26 54A9.5 9.5 0 0 0 44 54z" fill="#d9912a" opacity=".55"/>`)}
    <path d="M35 37C42 37 47 41 50 46 53 41 58 37 65 37L50 56z" fill="#9c7656"/>
    ${eyes(52, 15, 5.2, '#1f1a28')}
    <path d="M45 58L55 58 50 69z" fill="#f0b13e"/><path d="M50 58L55 58 50 69z" fill="#d9912a"/>${bow(acc, 90)}`,

  baer: acc => `${body('#8b5e3c', '#6e4529')}${scarf(acc)}${rdEar(25, 28, 12, '#8b5e3c', '#6e4529', '#c48f68')}
    ${head('#8b5e3c', '#6e4529', '#a8744f', 33, 30, 55)}
    <ellipse cx="50" cy="67" rx="16" ry="12.5" fill="#d9b48a"/><ellipse cx="46" cy="63" rx="9" ry="5" fill="#ecd0ad" opacity=".8"/>
    ${eyes(51, 13, 3.9)}${brows(44, 13, '#5a3820')}${nose(62, 7)}
    <path d="M44 73C47 76 53 76 56 73" stroke="#5a3820" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="49" y="68" width="2" height="6" rx="1" fill="#5a3820"/>
    ${blush(62, 21)}${beanie(acc)}`,

  katze: acc => `${body('#9a95a8', '#77728a')}<ellipse cx="50" cy="104" rx="14" ry="16" fill="#f1edf4"/>${collar(acc)}
    ${ptEar('#9a95a8', '#77728a', '#f2b3c0', 18, 12, 46)}
    ${head('#9a95a8', '#77728a', '#b5b0c2', 34, 29, 56)}
    <path d="M44 27h4l-1 11h-2zM51 27h4l-1.5 9h-1.5z" fill="#77728a"/>${M(`<path d="M16 52l9 1-9 3z" fill="#77728a"/><path d="M17 60l8-1-7 4z" fill="#77728a"/>`)}
    <path d="M34 66C34 60 42 58 50 62 58 58 66 60 66 66 66 74 58 78 50 78S34 74 34 66z" fill="#f1edf4"/>
    ${M(`<ellipse cx="37" cy="52" rx="5.6" ry="6.4" fill="#9fd08a"/><ellipse cx="37" cy="52" rx="1.9" ry="5.2" fill="#2a2034"/><circle cx="35" cy="49.5" r="1.8" fill="#fff"/>`)}
    <path d="M46 62h8l-4 4.5z" fill="#ef8fa5"/>${catMouth(66.5)}${whiskers(66, 31)}${blush(62, 20)}`,

  hase: acc => `${body('#efe6da', '#d8cbbb')}${scarf(acc)}
    <g transform="rotate(-10 36 34)"><ellipse cx="36" cy="18" rx="9" ry="24" fill="#d8cbbb"/><ellipse cx="35" cy="18" rx="8" ry="23" fill="#efe6da"/><ellipse cx="35.5" cy="20" rx="4" ry="17" fill="#f2b3b6"/></g>
    <g transform="rotate(14 64 34)"><ellipse cx="64" cy="18" rx="9" ry="24" fill="#d8cbbb"/><ellipse cx="63" cy="18" rx="8" ry="23" fill="#efe6da"/><ellipse cx="63.5" cy="20" rx="4" ry="17" fill="#f2b3b6"/></g>
    ${flower(acc, 70, 30)}${head('#efe6da', '#d8cbbb', '#fff', 32, 27, 58)}
    ${eyes(56, 12, 4.4, '#3a2a3a')}<path d="M46 65h8c0 3-2 5-4 5s-4-2-4-5z" fill="#ef8fa5"/>
    <path d="M50 70v3M50 73c-2 2-4 2-5 .5M50 73c2 2 4 2 5 .5" stroke="#9a8a80" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <rect x="47.3" y="74" width="5.4" height="5" rx="1.3" fill="#fff"/><path d="M50 74v5" stroke="#e5dccf" stroke-width=".8"/>${blush(66, 20)}`,

  waschbaer: acc => `${body('#8f8c99', '#6f6c7b')}${scarf(acc)}
    ${M(`<path d="M20 42L24 16 44 30z" fill="#6f6c7b"/><path d="M22 40L25.5 20 41 30z" fill="#8f8c99"/><path d="M25 35L27 24 35 30z" fill="#eeeaf2"/>`)}
    ${head('#8f8c99', '#6f6c7b', '#aaa7b4', 35, 29, 56)}<path d="M45 28h10l-2 14h-6z" fill="#6f6c7b"/>
    ${M(`<path d="M22 46C28 42 38 42 47 48 44 52 44 56 47 58 38 62 26 60 20 54z" fill="#3d3848"/><path d="M24 42C30 38 40 38 46 43" stroke="#eeeaf2" stroke-width="3" fill="none" stroke-linecap="round"/>`)}
    ${eyes(52, 15, 4.2, '#15121c')}
    <path d="M34 66C34 60 42 58 50 61 58 58 66 60 66 66 66 74 58 79 50 79S34 74 34 66z" fill="#eeeaf2"/>${nose(63, 5, '#2a2532')}${smile(72, 5, '#6f6c7b')}${band(acc, 38, 32)}`,

  otter: acc => `${body('#8f6447', '#74503a')}<ellipse cx="50" cy="106" rx="15" ry="14" fill="#d8b48e"/>${scarf(acc)}
    ${M(`<ellipse cx="15" cy="50" rx="7" ry="6.5" fill="#74503a"/><ellipse cx="15.5" cy="50" rx="3.6" ry="3.4" fill="#5e3f2d"/>`)}
    ${head('#8f6447', '#74503a', '#a87a5a', 35, 27, 58)}
    <path d="M24 60C24 50 35 45 50 45S76 50 76 60C76 76 64 84 50 84S24 76 24 60z" fill="#ecd3b2"/>
    <path d="M26 66C30 78 42 84 50 84 62 84 72 77 75 66 70 76 60 80 50 80S30 76 26 66z" fill="#c49d77" opacity=".5"/>
    ${M(`<circle cx="36" cy="67" r="1.2" fill="#b48e6c"/><circle cx="40" cy="70.5" r="1.2" fill="#b48e6c"/><circle cx="35" cy="72" r="1.2" fill="#b48e6c"/>`)}
    ${eyes(54, 12, 4.2, '#271d18')}${brows(47, 12, '#5e3f2d')}${nose(62, 7, '#3a2a22')}
    <rect x="49.2" y="68" width="1.6" height="3.5" rx=".8" fill="#3a2a22"/><path d="M43 71.5C46.5 77 53.5 77 57 71.5 53 73.5 47 73.5 43 71.5z" fill="#4a2f25"/>
    ${whiskers(66, 31, '#f6efe2')}${blush(62, 21)}`,

  wolf: acc => `${body('#8d96a8', '#6c7588')}${bandana(acc)}
    ${ptEar('#8d96a8', '#6c7588', '#e4d9d3', 19, 6, 44)}
    <path d="M17 52C17 33 33 25 50 25S83 33 83 52C83 66 70 78 50 84 30 78 17 66 17 52z" fill="#6c7588"/>
    <path d="M17 52C17 33 33 25 49 25S79 33 79 51C79 65 67 77 49 83 30 78 17 66 17 52z" fill="#8d96a8"/>${shine(49, 52, 32, 28)}
    <path d="M36 60C38 52 44 50 50 50S62 52 64 60C64 72 57 82 50 84 43 82 36 72 36 60z" fill="#eef0f4"/>
    ${M(`<path d="M18 56C24 62 32 64 38 66 34 72 26 70 18 62z" fill="#eef0f4"/>`)}
    ${eye(38, 50, 4.2, '#2a2a3a')}${eye(62, 50, 4.2, '#2a2a3a')}${M(`<path d="M31 44L43 46" stroke="#4d5568" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>`)}
    ${nose(66, 6, '#2b2d3a')}${smile(75, 4, '#4d5568')}`,

  hund: acc => `${body('#e2b57f', '#c49562')}${collar(acc)}
    ${head('#e2b57f', '#c49562', '#f0cc9c', 32, 29, 55)}
    <path d="M19 38C10 40 8 56 12 70 16 74 22 70 24 60 25 50 24 42 19 38z" fill="#8a5a3a"/><path d="M81 38C90 40 92 56 88 70 84 74 78 70 76 60 75 50 76 42 81 38z" fill="#7a4d31"/>
    <ellipse cx="38" cy="49" rx="8" ry="7.5" fill="#c49562" opacity=".7"/>
    <path d="M36 64C36 56 43 54 50 54S64 56 64 64C64 74 58 80 50 80S36 74 36 64z" fill="#f6e6cf"/>
    ${eyes(50, 12, 4.2)}${nose(61, 6.5)}<path d="M45 70C47 73 53 73 55 70" stroke="#5a3820" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M47 71H53V77C53 80 47 80 47 77z" fill="#ee8a8a"/><path d="M50 72V77" stroke="#d46f70" stroke-width="1"/>${blush(62, 20)}`,

  mops: acc => `${body('#e8cfa4', '#cfb184')}${bow(acc, 91)}
    ${M(`<path d="M18 36C14 38 14 48 20 50L28 40C26 36 22 35 18 36z" fill="#3d3236"/>`)}
    ${head('#e8cfa4', '#cfb184', '#f5e3c3', 33, 30, 56)}
    <path d="M40 36C44 34 56 34 60 36M42 41C46 39.5 54 39.5 58 41" stroke="#c4a276" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M30 60C30 50 40 46 50 46S70 50 70 60C70 74 60 82 50 82S30 74 30 60z" fill="#4a3c40"/><path d="M34 58C36 50 44 48 50 48 42 50 37 54 36 60z" fill="#fff" opacity=".12"/>
    ${eyes(50, 15, 5.6, '#1c1518')}${nose(59, 6, '#1c1518')}<path d="M44 68C47 72 53 72 56 68" stroke="#cfb184" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M47.5 69.5H52.5V74C52.5 76.5 47.5 76.5 47.5 74z" fill="#ee8a8a"/>`,

  panda: acc => `${body('#3b3842', '#2a2730')}<ellipse cx="50" cy="106" rx="20" ry="14" fill="#f4f2f0"/>${scarf(acc)}${rdEar(23, 30, 11, '#3b3842', '#2a2730', '#4d4955')}
    ${head('#f4f2f0', '#d9d4d0', '#fff', 34, 30, 56)}
    ${M(`<ellipse cx="37" cy="53" rx="8" ry="10" transform="rotate(25 37 53)" fill="#3b3842"/>`)}${eyes(52, 13, 3.6, '#f4f2f0').replace(/#fff/g, '#ffffff')}
    ${M(`<circle cx="37" cy="52" r="3.2" fill="#15121c"/><circle cx="36" cy="50.6" r="1.2" fill="#fff"/>`)}
    ${nose(63, 6, '#2a2730')}${smile(71, 5, '#2a2730')}${blush(65, 20)}${flower(acc, 72, 30, .9)}`,

  koala: acc => `${body('#a9a6b2', '#8b8896')}<ellipse cx="50" cy="106" rx="16" ry="14" fill="#eeebf2"/>${bow(acc, 91)}
    ${M(`<circle cx="21" cy="40" r="15" fill="#8b8896"/><circle cx="20" cy="39" r="14" fill="#a9a6b2"/><circle cx="21.5" cy="41" r="9" fill="#eeebf2"/>`)}
    ${head('#a9a6b2', '#8b8896', '#c3c0cb', 31, 29, 58)}
    ${eyes(54, 12, 3.8)}<path d="M43 58C43 53 57 53 57 58V68C57 73 43 73 43 68z" fill="#3d3848"/><ellipse cx="47" cy="59" rx="2" ry="3.4" fill="#fff" opacity=".35"/>
    ${smile(76, 4, '#5a5666')}${blush(66, 20)}`,

  loewe: acc => `${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="${f(50 + 36 * Math.cos(a))}" cy="${f(55 + 33 * Math.sin(a))}" r="12" fill="${i % 2 ? '#b8652e' : '#cd7a38'}"/>`; }).join('')}
    ${body('#e9b15a', '#cf9440')}${scarf(acc)}${rdEar(28, 32, 8, '#e9b15a', '#cf9440', '#c27a3c')}
    ${head('#e9b15a', '#cf9440', '#f5c878', 29, 27, 57)}
    <path d="M38 66C38 58 44 56 50 56S62 58 62 66C62 75 56 80 50 80S38 75 38 66z" fill="#f8e5c0"/>
    ${eyes(53, 11, 4)}${brows(46, 11, '#a8662a')}${nose(62, 6, '#6e3f2c')}<path d="M50 68V71M44 71C47 75 53 75 56 71" stroke="#6e3f2c" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,

  tiger: acc => `${body('#ee8d3c', '#d1722a')}<ellipse cx="50" cy="106" rx="17" ry="14" fill="#fbf3e8"/>${scarf(acc)}${rdEar(24, 32, 10, '#ee8d3c', '#d1722a', '#fbf3e8')}
    ${head('#ee8d3c', '#d1722a', '#f6a55c', 34, 29, 56)}
    <path d="M44 28L50 38 56 28zM42 32L47 40 44 41zM58 32L53 40 56 41z" fill="#2d2530"/>
    ${M(`<path d="M16 50L27 52 17 55zM17 60L27 59 19 64zM20 44L28 48 21 47z" fill="#2d2530"/>`)}
    <path d="M30 62C30 54 40 52 50 58 60 52 70 54 70 62 70 74 60 82 50 82S30 74 30 62z" fill="#fbf3e8"/>
    ${eyes(51, 13, 4.2, '#2a2034')}<path d="M45 60h10l-5 5z" fill="#e97a8a"/>${catMouth(65, '#6a4a3a')}${whiskers(66, 32, '#fff')}`,

  leopard: acc => `${body('#efc46a', '#d6a64c')}${collar(acc)}${rdEar(25, 33, 9, '#efc46a', '#d6a64c', '#f7e3b6')}
    ${head('#efc46a', '#d6a64c', '#f7d68d', 34, 29, 56)}
    ${[[30, 40], [41, 34], [58, 33], [70, 41], [24, 56], [76, 56], [36, 44], [64, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#8a5a2c"/><circle cx="${x}" cy="${y}" r="1.6" fill="#c98f44"/>`).join('')}
    <path d="M33 64C33 57 41 55 50 59 59 55 67 57 67 64 67 75 58 81 50 81S33 75 33 64z" fill="#fbf1dc"/>
    ${M(`<path d="M38 57C37 62 35 64 33 66" stroke="#4a3528" stroke-width="1.6" fill="none" stroke-linecap="round"/>`)}
    ${M(`<ellipse cx="37" cy="51" rx="5" ry="5.6" fill="#c6a13a"/><ellipse cx="37" cy="51" rx="2" ry="4.6" fill="#1f1a18"/><circle cx="35.4" cy="49" r="1.5" fill="#fff"/>`)}
    <path d="M45 60h10l-5 5z" fill="#7a4c3c"/>${catMouth(65, '#6a4a3a')}`,

  zebra: acc => `${body('#f4f2f0', '#d8d4d2')}${scarf(acc)}
    ${M(`<ellipse cx="26" cy="28" rx="6" ry="13" transform="rotate(-25 26 28)" fill="#d8d4d2"/><ellipse cx="26" cy="28" rx="3" ry="9" transform="rotate(-25 26 28)" fill="#3a353f"/>`)}
    <path d="M42 30C42 20 46 14 50 14S58 20 58 30z" fill="#2f2b35"/>
    <path d="M24 50C24 32 36 26 50 26S76 32 76 50V62C76 76 66 86 50 86S24 76 24 62z" fill="#d8d4d2"/><path d="M24 50C24 32 36 26 49 26S73 32 73 50V62C73 75 64 85 49 85S24 76 24 62z" fill="#f4f2f0"/>
    ${M(`<path d="M24 40C30 42 36 40 40 36L42 39C36 44 30 45 24 45zM24 50C30 52 35 50 38 47L39 50C35 54 30 55 24 55z" fill="#2f2b35"/>`)}
    <path d="M46 28L50 38 54 28z" fill="#2f2b35"/>
    <path d="M32 68C32 60 40 58 50 58S68 60 68 68C68 78 60 86 50 86S32 78 32 68z" fill="#4a4550"/>
    ${M(`<ellipse cx="42" cy="68" rx="2.6" ry="1.8" fill="#221f27"/>`)}${eyes(50, 14, 4, '#15121c')}${smile(77, 5, '#221f27')}`,

  giraffe: acc => `${body('#f2c55c', '#d9a83f')}${scarf(acc)}
    ${M(`<rect x="36" y="12" width="4.5" height="18" rx="2" fill="#c68f3c"/><circle cx="38.2" cy="12" r="4.4" fill="#8a5a2c"/>`)}
    ${M(`<ellipse cx="18" cy="42" rx="11" ry="5" transform="rotate(-20 18 42)" fill="#d9a83f"/><ellipse cx="19" cy="42" rx="6" ry="2.6" transform="rotate(-20 19 42)" fill="#f7dfa8"/>`)}
    ${head('#f2c55c', '#d9a83f', '#f9d98a', 28, 29, 54)}
    ${[[34, 38, 5], [62, 36, 6], [28, 56, 4], [72, 55, 4.5], [48, 32, 3.5]].map(([x, y, r]) => `<path d="M${x - r} ${y}L${x} ${y - r} ${x + r} ${y - 1} ${x + r * .6} ${y + r} ${x - r * .8} ${y + r * .8}z" fill="#c07a34"/>`).join('')}
    <path d="M32 66C32 58 40 56 50 56S68 58 68 66C68 78 60 84 50 84S32 78 32 66z" fill="#f7e2b2"/>
    ${M(`<ellipse cx="43" cy="66" rx="2.2" ry="1.6" fill="#8a5a2c"/>`)}${eyes(50, 12, 4.2)}${smile(75, 5, '#8a5a2c')}${blush(58, 21)}`,

  elefant: acc => `${body('#a2a9bd', '#858ca2')}${shirt(acc)}
    ${M(`<path d="M24 36C8 30 2 46 4 60 6 74 16 80 26 70z" fill="#858ca2"/><path d="M24 38C10 33 5 47 7 60 9 72 17 76 25 68z" fill="#a2a9bd"/><path d="M22 44C13 42 10 52 11 60 12 67 17 70 22 65z" fill="#e7b6c3"/>`)}
    ${head('#a2a9bd', '#858ca2', '#bcc2d2', 28, 28, 52)}
    <path d="M42 58C42 70 40 80 44 88 46 92 52 92 53 88 51 80 56 70 58 58z" fill="#858ca2"/><path d="M42 58C42 70 40 80 44 88 46 92 50 92 51 88 49 80 53 70 55 58z" fill="#a2a9bd"/>
    ${[66, 72, 78].map(y => `<path d="M43 ${y}h10" stroke="#858ca2" stroke-width="1.4" stroke-linecap="round"/>`).join('')}
    ${eyes(50, 12, 3.8)}${blush(58, 18)}`,

  nilpferd: acc => `${body('#a78fb6', '#8b739b')}${bow(acc, 91)}
    ${M(`<circle cx="28" cy="32" r="6" fill="#8b739b"/><circle cx="28" cy="32" r="3" fill="#e7a9b8"/>`)}
    ${head('#a78fb6', '#8b739b', '#bda7cb', 28, 24, 46)}
    <ellipse cx="50" cy="68" rx="30" ry="18" fill="#8b739b"/><ellipse cx="49" cy="67" rx="29" ry="17" fill="#c0aacd"/>${shine(49, 67, 29, 17, '#fff', .25)}
    ${M(`<ellipse cx="41" cy="62" rx="3.4" ry="2.4" fill="#6a5478"/>`)}${eyes(42, 11, 4)}
    <path d="M36 74C42 79 58 79 64 74" stroke="#6a5478" stroke-width="2" fill="none" stroke-linecap="round"/>${blush(72, 24)}`,

  nashorn: acc => `${body('#9ea3a6', '#80868a')}${scarf(acc)}
    ${M(`<ellipse cx="25" cy="32" rx="5.5" ry="10" transform="rotate(-25 25 32)" fill="#80868a"/><ellipse cx="25" cy="33" rx="2.6" ry="6" transform="rotate(-25 25 33)" fill="#d8b9b4"/>`)}
    ${head('#9ea3a6', '#80868a', '#b9bdc0', 31, 30, 56)}
    <path d="M34 68C34 58 42 55 50 55S66 58 66 68C66 78 58 84 50 84S34 78 34 68z" fill="#b9bdc0"/>
    <path d="M43 58C44 46 48 36 52 32 54 42 56 50 57 58z" fill="#efe6d6"/><path d="M50 58C51 46 52 38 52 32 54 42 56 50 57 58z" fill="#d6cbb8"/>
    <path d="M45 50C46 44 48 42 50 40 50 44 49 48 49 52z" fill="#efe6d6"/>
    ${eyes(48, 15, 3.8)}${M(`<ellipse cx="44" cy="70" rx="2.2" ry="1.6" fill="#5d6266"/>`)}${smile(77, 4, '#5d6266')}`,

  affe: acc => `${body('#8a5d40', '#6e462d')}${scarf(acc)}
    ${M(`<circle cx="18" cy="54" r="10" fill="#6e462d"/><circle cx="18.5" cy="54" r="6" fill="#e8c2a2"/>`)}
    ${head('#8a5d40', '#6e462d', '#a57352', 31, 30, 54)}
    <path d="M50 40C44 34 30 36 30 50 30 56 33 60 34 64 34 76 42 84 50 84S66 76 66 64C67 60 70 56 70 50 70 36 56 34 50 40z" fill="#eccaa9"/><path d="M50 40C44 34 30 36 30 50 30 46 38 40 44 42z" fill="#fff" opacity=".3"/>
    ${eyes(52, 9, 4)}${M(`<ellipse cx="46" cy="64" rx="1.6" ry="1.2" fill="#6e462d"/>`)}${grin(70, 8)}${blush(62, 17)}`,

  gorilla: acc => `${body('#4e4b57', '#3a3842')}${shirt(acc)}
    ${M(`<circle cx="19" cy="54" r="8" fill="#3a3842"/><circle cx="19" cy="54" r="4" fill="#7a7485"/>`)}
    ${head('#4e4b57', '#3a3842', '#66626f', 32, 31, 54)}
    <path d="M30 52C30 44 40 42 50 44S70 44 70 52C70 60 66 62 66 66 66 78 58 84 50 84S34 78 34 66C34 62 30 60 30 52z" fill="#8e879a"/>
    <path d="M30 48C36 42 64 42 70 48 64 46 36 46 30 48z" fill="#3a3842"/>
    ${eyes(52, 10, 3.6)}<path d="M42 64C42 60 58 60 58 64 58 68 54 70 50 70S42 68 42 64z" fill="#5e5868"/>${M(`<ellipse cx="46" cy="64" rx="2" ry="1.4" fill="#2a2830"/>`)}${smile(75, 5, '#3a3842')}`,

  faultier: acc => `${body('#b79c84', '#9a806a')}${flower(acc, 28, 88, .9)}${flower(acc, 66, 92, .8)}
    ${head('#b79c84', '#9a806a', '#ccb39c', 33, 30, 55)}
    <path d="M22 54C22 40 34 34 50 34S78 40 78 54C78 70 66 80 50 80S22 70 22 54z" fill="#eedfcb"/>
    ${M(`<path d="M28 54C30 46 38 44 44 48 46 52 42 58 36 60 31 61 27 58 28 54z" fill="#5b4638"/>`)}
    ${M(`<circle cx="38" cy="52" r="3.4" fill="#15121c"/><circle cx="37" cy="50.8" r="1.2" fill="#fff"/>`)}
    ${nose(60, 5.5, '#3b2a26')}${smile(68, 7, '#5b4638')}${blush(66, 22)}`,

  pinguin: acc => `${body('#2f3444', '#22263a')}<ellipse cx="50" cy="108" rx="22" ry="20" fill="#f6f4f0"/>${bow(acc, 90)}
    ${head('#2f3444', '#22263a', '#474d60', 33, 31, 54)}
    <path d="M50 46C44 36 28 38 26 52 24 66 34 82 50 82S76 66 74 52C72 38 56 36 50 46z" fill="#f6f4f0"/>
    ${eyes(54, 12, 4)}<path d="M42 62C44 58 56 58 58 62 56 68 52 70 50 70S44 68 42 62z" fill="#f29a3b"/><path d="M42 62C44 58 56 58 58 62 54 63 46 63 42 62z" fill="#ffc46b"/>${blush(66, 20)}`,

  papagei: acc => `${body('#3fb36c', '#2f9158')}${scarf(acc)}
    <path d="M44 30C42 20 46 12 52 10 52 16 54 22 56 28z" fill="#e1423c"/><path d="M50 30C50 22 54 16 60 14 58 20 58 26 58 30z" fill="#f2c13d"/>
    ${head('#e1423c', '#c22f2b', '#ef6a5f', 30, 30, 54)}
    ${M(`<ellipse cx="38" cy="52" rx="8" ry="7" fill="#fff"/>`)}${eyes(52, 12, 3.6)}
    <path d="M40 60C40 52 60 52 60 60 60 70 54 78 48 80 50 74 48 68 40 60z" fill="#3d3848"/><path d="M40 60C40 52 60 52 60 60 54 58 46 58 40 60z" fill="#5f586e"/>
    <path d="M44 66C46 72 50 74 52 74 51 70 50 68 44 66z" fill="#2a2532"/>`,

  tukan: acc => `${body('#2f2d38', '#22202a')}<ellipse cx="50" cy="106" rx="18" ry="14" fill="#f6e6b0"/>${collar(acc)}
    ${head('#2f2d38', '#22202a', '#46434f', 31, 30, 52)}
    <ellipse cx="36" cy="48" rx="11" ry="12" fill="#f6e6b0"/><circle cx="36" cy="47" r="6" fill="#7fd1c1"/>${eye(36, 47, 3.6)}
    <path d="M44 52C56 44 80 46 92 58 80 64 60 66 46 64z" fill="#f29a3b"/><path d="M44 52C56 44 80 46 92 58 78 54 60 52 46 56z" fill="#ffc94a"/><path d="M84 52C88 54 91 56 92 58 88 60 84 60 82 60z" fill="#e1423c"/>
    <path d="M46 64C58 66 76 66 86 61 76 68 58 70 48 68z" fill="#d2702a"/>${eye(64, 47, 3.2)}`,

  flamingo: acc => `${body('#f4a6b8', '#e38aa0')}${scarf(acc)}
    ${head('#f4a6b8', '#e38aa0', '#fbc3cf', 29, 29, 52)}<path d="M46 24C48 18 52 16 56 18 52 20 50 24 50 28z" fill="#e38aa0"/>
    ${eyes(48, 12, 3.8)}
    <path d="M40 58C44 54 56 54 60 58 60 64 58 68 56 70 52 70 46 66 40 58z" fill="#f7ece4"/><path d="M40 58C44 54 56 54 60 58 54 57 46 57 40 58z" fill="#fff"/><path d="M50 68C52 70 56 70 56 70 56 76 52 80 48 80 50 76 50 72 50 68z" fill="#2f2b35"/>${blush(58, 18)}`,

  ente: acc => `${body('#c49a6e', '#a88058')}${scarf(acc)}
    ${head('#2f8a5a', '#236e47', '#44a673', 31, 30, 52)}
    <path d="M36 66C38 60 62 60 64 66 66 72 58 76 50 76S34 72 36 66z" fill="#f2b13b"/><path d="M36 66C38 60 62 60 64 66 56 64 44 64 36 66z" fill="#ffd067"/>
    ${M(`<ellipse cx="45" cy="64.5" rx="1.6" ry="1" fill="#c98a1f"/>`)}<path d="M24 74C34 80 66 80 76 74L76 78C66 84 34 84 24 78z" fill="#fff"/>${eyes(50, 12, 3.8)}`,

  kueken: acc => `${body('#f7d25c', '#e6b93c')}${bow(acc, 92)}
    <path d="M46 28C44 20 48 16 50 14 50 20 52 24 54 28zM50 28C52 22 56 20 60 20 56 24 54 28 54 30z" fill="#e6b93c"/>
    ${head('#f7d25c', '#e6b93c', '#fde68f', 34, 32, 58)}
    ${eyes(56, 12, 4.2)}<path d="M44 64L56 64 50 72z" fill="#f29a3b"/><path d="M44 64L56 64 50 66z" fill="#ffc46b"/>${blush(66, 21)}`,

  huhn: acc => `${body('#f7f1e8', '#e0d6c8')}${collar(acc)}
    <path d="M38 30C36 22 42 18 46 22 46 14 54 14 54 22 58 16 66 20 62 30z" fill="#e1423c"/><path d="M38 30C36 22 42 18 46 22 44 26 42 28 42 30z" fill="#ef6a5f"/>
    ${head('#f7f1e8', '#e0d6c8', '#fff', 31, 30, 55)}
    ${eyes(52, 12, 4)}<path d="M43 60L57 60 50 68z" fill="#f2b13b"/><path d="M43 60L57 60 50 62z" fill="#ffd067"/>
    <path d="M47 68C47 74 53 74 53 68z" fill="#e1423c"/>${blush(62, 20)}`,

  frosch: acc => `${body('#6cc36a', '#4fa652')}${bow(acc, 91)}
    ${M(`<circle cx="33" cy="36" r="13" fill="#4fa652"/><circle cx="32.5" cy="35.5" r="12" fill="#6cc36a"/><circle cx="33" cy="36" r="8" fill="#fff"/>`)}
    ${eyes(36.5, 17, 4.8, '#1f2a22')}
    <path d="M14 58C14 42 30 38 50 38S86 42 86 58C86 76 70 84 50 84S14 76 14 58z" fill="#4fa652"/><path d="M14 58C14 42 30 38 49 38S82 42 82 57C82 75 67 83 49 83S14 76 14 58z" fill="#6cc36a"/>${shine(49, 60, 34, 22)}
    <path d="M24 60C30 72 70 72 76 60 70 66 30 66 24 60z" fill="#2f6b37"/>${M(`<circle cx="44" cy="52" r="1.4" fill="#2f6b37"/>`)}${blush(64, 28)}`,

  schildkroete: acc => `<path d="M6 100C8 80 28 72 50 72S92 80 94 100V110H6z" fill="#5a8a4a"/>${[[24, 86], [50, 80], [76, 86], [37, 96], [63, 96]].map(([x, y]) => `<path d="M${x - 9} ${y}l5-7h8l5 7-5 7h-8z" fill="#7aa85e"/>`).join('')}
    <path d="M6 100C8 80 28 72 50 72 30 76 14 86 12 100z" fill="#fff" opacity=".15"/>
    ${head('#9ccf7e', '#7db563', '#b6e09a', 28, 27, 52)}${cap(acc, 40)}
    ${eyes(50, 11, 4.2)}${M(`<ellipse cx="46" cy="60" rx="1.2" ry=".9" fill="#4f7a3e"/>`)}${smile(64, 8, '#4f7a3e')}${blush(58, 19)}`,

  igel: acc => `${Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.02 + i / 12 * .96); const x = 50 + 40 * Math.cos(a), y = 60 + 40 * Math.sin(a); const b = a + .26, c = a - .26; return `<path d="M${f(50 + 26 * Math.cos(b))} ${f(60 + 26 * Math.sin(b))}L${f(x)} ${f(y)} ${f(50 + 26 * Math.cos(c))} ${f(60 + 26 * Math.sin(c))}z" fill="${i % 2 ? '#6e5238' : '#846244'}"/>`; }).join('')}
    ${M(`<path d="M8 74L22 64 24 78z" fill="#6e5238"/>`)}${body('#c8a27c', '#ad8763')}${scarf(acc)}
    ${head('#846244', '#6e5238', '#9c7654', 32, 28, 56)}
    <path d="M24 64C24 50 36 44 50 44S76 50 76 64C76 74 62 82 50 82S24 74 24 64z" fill="#f0dbc0"/>
    ${eyes(58, 11, 3.8)}${nose(69, 5, '#3b2a30')}${smile(76, 3.5)}${blush(67, 20)}`,

  maus: acc => `${body('#b7b3c0', '#9894a4')}${collar(acc)}
    ${M(`<circle cx="24" cy="32" r="17" fill="#9894a4"/><circle cx="23" cy="31" r="16" fill="#b7b3c0"/><circle cx="24" cy="33" r="10.5" fill="#f2b8c4"/>`)}
    ${head('#b7b3c0', '#9894a4', '#cfcbd7', 27, 27, 60)}
    ${eyes(57, 10, 4.2)}<circle cx="50" cy="69" r="4.2" fill="#ef8fa5"/><circle cx="48.6" cy="67.8" r="1.3" fill="#fff" opacity=".6"/>${catMouth(72.5)}${whiskers(70, 36)}${blush(68, 17)}`,

  hamster: acc => `${body('#f0b277', '#d99659')}<ellipse cx="50" cy="106" rx="18" ry="15" fill="#fbf1e2"/>${bow(acc, 91)}
    ${rdEar(27, 34, 7, '#f0b277', '#d99659', '#f4b8b0')}
    ${head('#f0b277', '#d99659', '#f8c997', 35, 30, 58)}
    ${M(`<ellipse cx="30" cy="68" rx="13" ry="11" fill="#fbf1e2"/>`)}<path d="M42 58C42 52 58 52 58 58 58 64 54 66 50 66S42 64 42 58z" fill="#fbf1e2"/>
    ${eyes(54, 12, 3.8)}<path d="M47 63h6l-3 3z" fill="#ef8fa5"/>${catMouth(66, '#8a6a58')}<rect x="47.6" y="70" width="4.8" height="4" rx="1" fill="#fff"/>${blush(64, 22)}`,

  eichhoernchen: acc => `<path d="M84 104C98 88 100 60 86 44 76 34 64 40 70 52 78 62 74 82 66 96z" fill="#b8572a"/><path d="M84 104C98 88 100 60 86 44 90 60 88 80 76 98z" fill="#8f3f1c" opacity=".6"/>
    ${body('#d36f38', '#b8572a')}<ellipse cx="48" cy="106" rx="15" ry="14" fill="#fbead6"/>${scarf(acc)}
    ${M(`<path d="M24 42L26 14 42 30z" fill="#b8572a"/><path d="M26 40L27.5 18 39 30z" fill="#d36f38"/><path d="M24 16L27 8 30 16z" fill="#8f3f1c"/>`)}
    ${head('#d36f38', '#b8572a', '#e68d55', 31, 28, 56)}
    <path d="M34 66C34 58 42 56 50 56S66 58 66 66C66 76 58 82 50 82S34 76 34 66z" fill="#fbead6"/>
    ${eyes(51, 12, 4.2)}${nose(62, 4.5, '#4a2a25')}${catMouth(67, '#7a4a35')}<rect x="47.6" y="71" width="4.8" height="4" rx="1" fill="#fff"/>${blush(62, 20)}`,

  dachs: acc => `${body('#8e8a92', '#706c76')}${scarf(acc)}
    ${M(`<circle cx="22" cy="46" r="6" fill="#2f2b35"/><circle cx="22" cy="46" r="3" fill="#f4f2f0"/>`)}
    ${head('#8e8a92', '#706c76', '#a6a2aa', 30, 30, 56)}
    <path d="M44 28C44 40 46 56 50 82 54 56 56 40 56 28z" fill="#f4f2f0"/>
    ${M(`<path d="M28 34C34 40 38 52 42 74 38 76 32 72 26 62 22 52 24 40 28 34z" fill="#2f2b35"/>`)}
    ${M(`<path d="M22 60C26 70 34 78 44 82 34 82 24 74 21 64z" fill="#f4f2f0"/>`)}
    ${eyes(52, 12, 3.4, '#0f0d12')}${M(`<circle cx="38" cy="50.8" r="1.2" fill="#fff"/>`)}${nose(72, 5, '#1f1c24')}`,

  reh: acc => `${body('#c2824e', '#a56a3b')}<ellipse cx="50" cy="106" rx="14" ry="14" fill="#fbead6"/>${scarf(acc)}
    ${M(`<ellipse cx="20" cy="38" rx="14" ry="7" transform="rotate(-30 20 38)" fill="#a56a3b"/><ellipse cx="20" cy="38" rx="9" ry="4" transform="rotate(-30 20 38)" fill="#f2c8b0"/>`)}
    ${head('#c2824e', '#a56a3b', '#d69a66', 28, 30, 55)}
    ${[[36, 36], [42, 31], [60, 34], [64, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#f7e6d2"/>`).join('')}
    <path d="M38 68C38 60 44 58 50 58S62 60 62 68C62 78 56 84 50 84S38 78 38 68z" fill="#fbead6"/>
    ${eyes(52, 12, 4.6)}${nose(66, 5, '#2f2226')}${smile(74, 3.5, '#7a4a35')}${blush(62, 20)}`,

  elch: acc => `${M(`<path d="M30 34C18 34 8 26 6 14 10 18 14 18 16 14 18 20 22 20 22 14 24 20 28 22 28 16 30 22 34 26 38 28z" fill="#e3cfa8"/><path d="M30 34C18 34 8 26 6 14 10 22 20 28 32 30z" fill="#c9b186"/>`)}
    ${body('#8a5a3c', '#6e4529')}${scarf(acc)}
    ${M(`<ellipse cx="25" cy="44" rx="9" ry="4.5" transform="rotate(-20 25 44)" fill="#6e4529"/>`)}
    ${head('#8a5a3c', '#6e4529', '#a2704e', 25, 26, 48)}
    <path d="M32 60C32 52 40 50 50 50S68 52 68 60V70C68 80 60 86 50 86S32 80 32 70z" fill="#6e4529"/><path d="M32 60C32 52 40 50 50 50S66 52 66 60V70C66 79 59 85 50 85S32 80 32 70z" fill="#a57856"/>
    ${M(`<ellipse cx="43" cy="70" rx="2.6" ry="2" fill="#4a2f1e"/>`)}${eyes(46, 10, 3.8)}${smile(78, 5, '#4a2f1e')}`,

  kuh: acc => `${body('#f7f4ef', '#ddd6cc')}${collar(acc)}
    ${M(`<path d="M30 28C26 24 24 18 26 14 30 18 34 22 36 28z" fill="#efe1c4"/>`)}
    ${M(`<ellipse cx="18" cy="42" rx="11" ry="5.5" transform="rotate(-15 18 42)" fill="#ddd6cc"/><ellipse cx="18" cy="42" rx="6" ry="3" transform="rotate(-15 18 42)" fill="#f2b8c4"/>`)}
    ${head('#f7f4ef', '#ddd6cc', '#fff', 29, 29, 52)}
    <path d="M22 40C24 30 34 26 42 30 40 38 34 44 26 46z" fill="#3a353f"/><path d="M64 28C72 30 76 38 74 44 68 42 62 36 64 28z" fill="#3a353f"/>
    <path d="M30 68C30 60 40 58 50 58S70 60 70 68C70 78 60 84 50 84S30 78 30 68z" fill="#f4b5c2"/><path d="M30 68C30 60 40 58 50 58 40 60 34 64 34 70z" fill="#fff" opacity=".3"/>
    ${M(`<ellipse cx="42" cy="68" rx="3" ry="2" fill="#c97f8f"/>`)}${eyes(48, 12, 4)}${smile(77, 5, '#c97f8f')}`,

  schwein: acc => `${body('#f5b3bf', '#e393a3')}${bow(acc, 91)}
    ${M(`<path d="M20 44L22 20 42 32z" fill="#e393a3"/><path d="M22 42L24 24 39 32z" fill="#f5b3bf"/>`)}
    ${head('#f5b3bf', '#e393a3', '#fbccd4', 33, 30, 56)}
    <ellipse cx="50" cy="64" rx="12" ry="9" fill="#e38a9c"/><ellipse cx="49" cy="63" rx="11" ry="8" fill="#f09aac"/>${M(`<ellipse cx="45.5" cy="64" rx="2.2" ry="3.2" fill="#b85f72"/>`)}
    ${eyes(50, 14, 3.8)}${smile(76, 4, '#b85f72')}${blush(66, 23, '#e97a8e')}`,

  schaf: acc => `${[[50, 26], [34, 30], [66, 30], [24, 44], [76, 44], [22, 60], [78, 60], [30, 74], [70, 74], [42, 24], [58, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#e7e1d8"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="10" fill="#f7f4ef"/>`).join('')}
    <ellipse cx="50" cy="112" rx="42" ry="32" fill="#e7e1d8"/>${[20, 36, 50, 64, 80].map(x => `<circle cx="${x}" cy="98" r="10" fill="#f7f4ef"/>`).join('')}${scarf(acc)}
    ${M(`<ellipse cx="24" cy="52" rx="10" ry="5" transform="rotate(20 24 52)" fill="#4a4050"/>`)}
    <path d="M32 50C32 40 40 36 50 36S68 40 68 50V66C68 76 60 82 50 82S32 76 32 66z" fill="#4a4050"/><path d="M32 50C32 40 40 36 50 36 42 38 36 44 36 52z" fill="#fff" opacity=".14"/>
    ${[[42, 32], [50, 30], [58, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#f7f4ef"/>`).join('')}
    ${eyes(54, 9, 3.8, '#fff').replace(/fill="#fff"\/><circle/g, 'fill="#1a161e"/><circle')}${nose(66, 4, '#2a2430')}${smile(73, 3.5, '#9a8ea0')}`,

  ziege: acc => `${body('#eee7dc', '#d5cab9')}${bandana(acc)}
    ${M(`<path d="M38 30C32 20 24 14 16 14 22 18 28 24 32 34z" fill="#a8947a"/>`)}
    ${M(`<ellipse cx="20" cy="44" rx="11" ry="5" transform="rotate(20 20 44)" fill="#d5cab9"/><ellipse cx="20" cy="44" rx="6" ry="2.6" transform="rotate(20 20 44)" fill="#f2c8c0"/>`)}
    <path d="M26 46C26 32 36 26 50 26S74 32 74 46V62C74 74 64 82 50 82S26 74 26 62z" fill="#d5cab9"/><path d="M26 46C26 32 36 26 49 26S71 32 71 46V62C71 73 62 81 49 81S26 74 26 62z" fill="#eee7dc"/>${shine(49, 52, 24, 28)}
    <path d="M44 78C44 86 48 94 50 96 52 94 56 86 56 78z" fill="#c4b6a0"/>
    ${M(`<ellipse cx="38" cy="50" rx="4.4" ry="3.6" fill="#f0c35a"/><rect x="35" y="49" width="6" height="2" rx="1" fill="#1a161e"/>`)}
    <path d="M44 64C44 60 56 60 56 64 56 67 53 69 50 69S44 67 44 64z" fill="#c9a2a6"/>${smile(73, 4, '#a8947a')}`,

  pferd: acc => `${body('#a8683f', '#8a522e')}${scarf(acc)}
    ${M(`<path d="M30 34L30 14 42 28z" fill="#8a522e"/><path d="M31 32L31.5 18 40 28z" fill="#a8683f"/>`)}
    <path d="M40 22C44 14 56 14 60 22 58 30 54 34 50 34 46 34 42 30 40 22z" fill="#3e2b24"/>
    <path d="M28 44C28 30 38 24 50 24S72 30 72 44V66C72 78 62 86 50 86S28 78 28 66z" fill="#8a522e"/><path d="M28 44C28 30 38 24 49 24S69 30 69 44V66C69 77 60 85 49 85S28 78 28 66z" fill="#a8683f"/>${shine(49, 50, 22, 26)}
    <path d="M46 30C46 40 48 54 50 60 52 54 54 40 54 30z" fill="#f6ece0"/>
    <path d="M34 70C34 62 42 60 50 60S66 62 66 70C66 80 58 86 50 86S34 80 34 70z" fill="#d9b08e"/>${M(`<ellipse cx="43" cy="70" rx="2.4" ry="3" fill="#6e4028"/>`)}
    ${eyes(46, 13, 4)}${smile(79, 4, '#6e4028')}<path d="M40 22C34 24 30 30 30 36 34 32 38 30 42 30z" fill="#3e2b24"/>`,

  esel: acc => `${body('#9b98a6', '#7d7a8a')}${collar(acc)}
    <g transform="rotate(-14 36 34)"><ellipse cx="36" cy="18" rx="7.5" ry="20" fill="#7d7a8a"/><ellipse cx="35.5" cy="18" rx="6.5" ry="19" fill="#9b98a6"/><ellipse cx="36" cy="20" rx="3.4" ry="14" fill="#efe4e6"/><ellipse cx="36" cy="2" rx="4.6" ry="4" fill="#3d3848"/></g>
    <g transform="rotate(14 64 34)"><ellipse cx="64" cy="18" rx="7.5" ry="20" fill="#7d7a8a"/><ellipse cx="63.5" cy="18" rx="6.5" ry="19" fill="#9b98a6"/><ellipse cx="64" cy="20" rx="3.4" ry="14" fill="#efe4e6"/><ellipse cx="64" cy="2" rx="4.6" ry="4" fill="#3d3848"/></g>
    ${head('#9b98a6', '#7d7a8a', '#b2afbc', 29, 30, 56)}
    <path d="M34 70C34 62 42 60 50 60S66 62 66 70C66 80 58 86 50 86S34 80 34 70z" fill="#eeebf0"/>${M(`<ellipse cx="43" cy="70" rx="2.2" ry="2.6" fill="#5a5666"/>`)}
    ${eyes(50, 12, 4)}${grin(76, 5, '#5a5666')}`,

  lama: acc => `${body('#f1e6d2', '#dbcbb0')}<path d="M14 100C20 90 34 86 50 86S80 90 86 100V110H14z" fill="${acc}"/>${[22, 34, 46, 58, 70, 82].map((x, i) => `<path d="M${x - 5} 96l5-6 5 6-5 6z" fill="${i % 2 ? '#fff' : '#f0c35a'}" opacity=".85"/>`).join('')}
    ${M(`<path d="M30 34C24 26 24 12 30 8 34 14 36 26 36 34z" fill="#dbcbb0"/><path d="M31 32C27 24 27 14 30.5 11 33 16 34 26 34 32z" fill="#f1e6d2"/>`)}
    <path d="M30 46C30 34 38 28 50 28S70 34 70 46V66C70 78 62 86 50 86S30 78 30 66z" fill="#dbcbb0"/><path d="M30 46C30 34 38 28 49 28S67 34 67 46V66C67 77 60 85 49 85S30 78 30 66z" fill="#f1e6d2"/>${shine(49, 52, 20, 26)}
    ${[[40, 30], [48, 26], [56, 28], [62, 32], [35, 35]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#f8f0e2"/>`).join('')}
    ${eyes(52, 10, 4)}<path d="M44 68C44 64 56 64 56 68 56 71 53 73 50 73S44 71 44 68z" fill="#8a7462"/>${smile(78, 4, '#8a7462')}${blush(64, 16)}`,

  kaenguru: acc => `${body('#cf9a62', '#b27f4b')}<ellipse cx="50" cy="108" rx="16" ry="14" fill="#f3dcbd"/>${scarf(acc)}
    ${M(`<ellipse cx="32" cy="24" rx="7" ry="17" transform="rotate(-14 32 24)" fill="#b27f4b"/><ellipse cx="32" cy="25" rx="3.6" ry="12" transform="rotate(-14 32 25)" fill="#f0c8b0"/>`)}
    ${head('#cf9a62', '#b27f4b', '#e0b27e', 28, 28, 54)}
    <path d="M36 66C36 58 43 56 50 56S64 58 64 66C64 76 57 82 50 82S36 76 36 66z" fill="#f3dcbd"/>
    ${eyes(50, 12, 4.2)}${nose(63, 5, '#3b2a26')}${smile(72, 4, '#7a4a35')}${blush(60, 19)}`,

  robbe: acc => `${body('#8d9bb0', '#6f7d94')}${bow(acc, 91)}
    ${head('#8d9bb0', '#6f7d94', '#a7b3c5', 33, 31, 55)}
    ${[[30, 38], [66, 36], [72, 50], [26, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#6f7d94"/>`).join('')}
    <path d="M32 66C32 58 40 56 50 56S68 58 68 66C68 74 60 80 50 80S32 74 32 66z" fill="#d7dfe8"/>
    ${M(`<circle cx="40" cy="66" r="1.1" fill="#6f7d94"/><circle cx="43" cy="70" r="1.1" fill="#6f7d94"/>`)}
    ${eyes(48, 13, 5, '#15121c')}${nose(60, 5, '#2a2532')}${smile(71, 4, '#4d5568')}${whiskers(66, 32)}${blush(60, 22)}`,

  walross: acc => `${body('#b8886a', '#9a6e52')}${scarf(acc)}
    ${head('#b8886a', '#9a6e52', '#cc9f80', 33, 30, 54)}
    ${M(`<path d="M42 70C42 80 40 90 38 96 42 96 46 88 47 70z" fill="#f4ecdc"/>`)}
    ${M(`<circle cx="41" cy="64" r="10" fill="#d4a888"/>`)}${M(`<circle cx="38" cy="62" r="1.1" fill="#8a5c42"/><circle cx="42" cy="66" r="1.1" fill="#8a5c42"/><circle cx="37" cy="67" r="1.1" fill="#8a5c42"/>`)}
    ${eyes(45, 12, 3.6)}${nose(55, 5, '#3b2a26')}${blush(50, 24)}`,

  krokodil: acc => `${body('#5fae6a', '#4a9256')}${collar(acc)}
    ${M(`<circle cx="36" cy="32" r="11" fill="#4a9256"/><circle cx="35.5" cy="31.5" r="10" fill="#5fae6a"/><circle cx="36" cy="32" r="6" fill="#f5f0d8"/>`)}${eyes(32.5, 14, 3.4, '#1f2a22')}
    <path d="M18 56C18 42 32 38 50 38S82 42 82 56C82 74 68 84 50 84S18 74 18 56z" fill="#4a9256"/><path d="M18 56C18 42 32 38 49 38S79 42 79 55C79 73 66 83 49 83S18 74 18 56z" fill="#5fae6a"/>${shine(49, 56, 30, 22)}
    <path d="M26 64C34 72 66 72 74 64 72 74 62 80 50 80S28 74 26 64z" fill="#c9e7b0"/>
    ${[32, 40, 48, 56, 64].map(x => `<path d="M${x} 67.5l2.6 5 2.6-5z" fill="#fff"/>`).join('')}
    ${M(`<ellipse cx="44" cy="48" rx="1.8" ry="1.2" fill="#2f6b37"/>`)}${[[30, 44], [66, 46], [58, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#4a9256"/>`).join('')}`,

  hai: acc => `${body('#7f9bb8', '#637f9c')}<ellipse cx="50" cy="108" rx="20" ry="15" fill="#eef3f8"/>${bandana(acc)}
    <path d="M44 30C46 18 54 10 62 8 58 16 58 24 60 30z" fill="#637f9c"/><path d="M44 30C46 18 54 10 60 9 55 16 52 24 52 30z" fill="#7f9bb8"/>
    ${head('#7f9bb8', '#637f9c', '#9ab2cb', 35, 28, 56)}
    <path d="M22 62C28 74 38 82 50 82S72 74 78 62C70 66 60 68 50 68S30 66 22 62z" fill="#eef3f8"/>
    <path d="M34 66C38 74 62 74 66 66 60 68 40 68 34 66z" fill="#3a3448"/>${[40, 46, 52, 58].map(x => `<path d="M${x} 67l2.4 3.4 2.4-3.4z" fill="#fff"/>`).join('')}
    ${M(`<path d="M22 56l4 1M22 60l4 .5" stroke="#637f9c" stroke-width="1.5" stroke-linecap="round"/>`)}${eyes(52, 14, 3.8)}${blush(60, 24)}`,

  oktopus: acc => `${[14, 30, 46, 62, 78].map((x, i) => `<path d="M${x} 78C${x - 6} 92 ${x + 4} 102 ${x + (i % 2 ? 10 : -6)} 104 ${x + 6} 96 ${x + 10} 88 ${x + 12} 78z" fill="#a77ad1"/>${[0, 1, 2].map(k => `<circle cx="${x + 5}" cy="${84 + k * 6}" r="1.6" fill="#e4cdf4"/>`).join('')}`).join('')}
    <path d="M40 88C44 84 56 84 60 88L50 98z" fill="${acc}"/>
    ${head('#a77ad1', '#8d60b8', '#bf98e0', 34, 34, 50)}
    ${[[32, 30], [62, 26], [70, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#8d60b8"/>`).join('')}${glasses(56, 12, acc)}
    ${eyes(56, 12, 3.8)}${smile(68, 5, '#5a3a78')}${blush(66, 22)}`,

  wal: acc => `${M(`<path d="M50 20C46 14 38 12 34 14 40 14 44 18 46 22z" fill="#8ec9ec"/>`)}<path d="M48 22V12h4v10z" fill="#8ec9ec"/>
    ${body('#4d7fc1', '#3c68a6')}${bow(acc, 92)}
    ${head('#4d7fc1', '#3c68a6', '#6896d1', 36, 30, 56)}
    <path d="M20 64C28 76 40 82 50 82S72 76 80 64C70 70 60 72 50 72S30 70 20 64z" fill="#eaf1f8"/>${[34, 42, 50, 58, 66].map(x => `<path d="M${x} 73v6" stroke="#c9d8ea" stroke-width="1.6" stroke-linecap="round"/>`).join('')}
    ${eyes(54, 18, 4)}${smile(62, 10, '#2f4f80')}${blush(62, 26)}`,

  biene: acc => `<path d="M14 100C20 90 34 86 50 86S80 90 86 100V110H14z" fill="#f4c53c"/>${[93, 103].map(y => `<path d="M10 ${y}H90V${y + 5}H10z" fill="#2f2b35"/>`).join('')}
    ${M(`<ellipse cx="16" cy="86" rx="12" ry="8" transform="rotate(-30 16 86)" fill="#fff" opacity=".8"/>`)}
    ${M(`<path d="M40 30C36 20 30 14 24 12" stroke="#2f2b35" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="24" cy="12" r="4" fill="${acc}"/>`)}
    ${head('#f4c53c', '#dca82a', '#fad96e', 31, 29, 56)}
    <path d="M22 44C30 38 70 38 78 44L80 50C70 44 30 44 20 50z" fill="#2f2b35"/>
    ${eyes(56, 12, 4.4)}${grin(66, 6)}${blush(64, 20)}`,

  marienkaefer: acc => `<path d="M8 104C10 82 28 72 50 72S90 82 92 104V112H8z" fill="#e1423c"/><path d="M49 72H51V112H49z" fill="#2f2b35"/>${[[26, 90], [72, 88], [38, 104], [62, 104], [18, 104], [84, 102]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#2f2b35"/>`).join('')}
    <path d="M8 104C10 82 28 72 50 72 30 76 16 88 14 104z" fill="#fff" opacity=".2"/>
    ${M(`<path d="M40 32C36 22 32 18 28 16" stroke="#2f2b35" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="28" cy="16" r="3.4" fill="#2f2b35"/>`)}
    ${head('#3d3848', '#2a2632', '#555061', 27, 25, 52)}${M(`<ellipse cx="40" cy="48" rx="8" ry="9" fill="#f4f0ea"/>`)}${eyes(49, 10, 4)}${smile(62, 5, '#f4f0ea')}${flower(acc, 68, 34, .8)}`,

  fledermaus: acc => `${M(`<path d="M22 60C10 56 2 62 0 72 6 68 10 70 12 76 16 70 20 70 24 74z" fill="#5a4a72"/>`)}
    ${body('#6e5b8a', '#5a4a72')}${bow(acc, 91)}
    ${M(`<path d="M22 46L18 12 44 32z" fill="#5a4a72"/><path d="M24 44L21 17 41 32z" fill="#6e5b8a"/><path d="M27 38L25 22 36 32z" fill="#e7a9c4"/>`)}
    ${head('#6e5b8a', '#5a4a72', '#86739f', 31, 28, 57)}
    <path d="M34 64C34 56 42 54 50 56 58 54 66 56 66 64 66 74 58 80 50 80S34 74 34 64z" fill="#a895c0"/>
    ${eyes(54, 12, 4.2)}${nose(63, 4, '#3a2e4a')}<path d="M44 70C47 73 53 73 56 70" stroke="#3a2e4a" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M45 71l1.6 3.6 1.6-3.2zM51.8 71.4l1.6 3.2 1.6-3.6z" fill="#fff"/>${blush(64, 20)}`,

  einhorn: acc => `${body('#f7f2f8', '#e2d8e6')}
    <path d="M60 30C62 38 62 50 60 64 74 60 84 50 86 36 82 44 76 46 72 46 76 40 76 32 72 26z" fill="${acc}"/><path d="M62 34C64 40 64 50 62 58 70 54 76 48 78 42 72 46 66 44 62 34z" fill="#fff" opacity=".35"/>
    ${M(`<path d="M30 34L30 16 42 28z" fill="#e2d8e6"/><path d="M31 32L31.5 20 40 28z" fill="#f7f2f8"/><path d="M33 30L33.4 23 38 28z" fill="#f2b8c4"/>`)}
    <path d="M28 44C28 30 38 24 50 24S72 30 72 44V66C72 78 62 86 50 86S28 78 28 66z" fill="#e2d8e6"/><path d="M28 44C28 30 38 24 49 24S69 30 69 44V66C69 77 60 85 49 85S28 78 28 66z" fill="#f7f2f8"/>${shine(49, 50, 22, 26, '#fff', .6)}
    <path d="M46 28L50 4 54 28z" fill="#f0c35a"/><path d="M50 4L54 28H50z" fill="#d29d3a"/>${[10, 16, 22].map(y => `<path d="M${46 + (y - 4) / 6} ${y}L${54 - (y - 4) / 6} ${y - 2.4}" stroke="#d29d3a" stroke-width="1.2"/>`).join('')}
    <path d="M34 70C34 62 42 60 50 60S66 62 66 70C66 80 58 86 50 86S34 80 34 70z" fill="#f4d4de"/>${M(`<ellipse cx="43" cy="70" rx="2" ry="2.6" fill="#c98a9a"/>`)}
    ${eyes(48, 12, 4.2)}${M(`<path d="M33 44l-3-2M34 42.5l-2-3" stroke="#2a2034" stroke-width="1.2" stroke-linecap="round"/>`)}${smile(79, 4, '#c98a9a')}${blush(58, 20)}`,

  drache: acc => `${body('#5fb6a0', '#48998a')}<ellipse cx="50" cy="108" rx="16" ry="15" fill="#f4e3a8"/>${scarf(acc)}
    ${M(`<path d="M32 32C28 24 28 16 32 10 34 18 38 24 40 30z" fill="#f0e6d0"/><path d="M14 42L24 36 24 50z" fill="#48998a"/>`)}
    ${[30, 40, 50, 60, 70].map((x, i) => `<path d="M${x - 4} ${i === 0 || i === 4 ? 34 : 28}l4-7 4 7z" fill="${acc}"/>`).join('')}
    ${head('#5fb6a0', '#48998a', '#7cccb7', 32, 28, 56)}
    <path d="M32 66C32 58 40 56 50 56S68 58 68 66C68 76 60 82 50 82S32 76 32 66z" fill="#8fd7c3"/>${M(`<ellipse cx="43" cy="64" rx="2" ry="1.4" fill="#2f6b5c"/>`)}
    ${M(`<ellipse cx="37" cy="50" rx="5.4" ry="6" fill="#f6d36b"/><ellipse cx="37" cy="50" rx="1.8" ry="5" fill="#1f1a18"/><circle cx="35.6" cy="48" r="1.5" fill="#fff"/>`)}
    ${grin(71, 7, '#2f4a44')}${blush(62, 22)}`,

  pfau: acc => `${Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.1 + i / 8 * .8); const x = 50 + 38 * Math.cos(a), y = 66 + 44 * Math.sin(a); return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="8" ry="10" transform="rotate(${f(a * 180 / Math.PI + 90)} ${f(x)} ${f(y)})" fill="#3fa88c"/><circle cx="${f(x)}" cy="${f(y)}" r="4.4" fill="#f0c35a"/><circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="#2f5fa8"/>`; }).join('')}
    ${body('#2f6fb8', '#245c9c')}${collar(acc)}
    ${[44, 50, 56].map(x => `<path d="M${x} 30V18" stroke="#245c9c" stroke-width="1.4"/><circle cx="${x}" cy="17" r="2.4" fill="#3fa88c"/>`).join('')}
    ${head('#2f6fb8', '#245c9c', '#4a8bd0', 24, 24, 52)}${M(`<path d="M32 48C36 44 42 44 46 48 42 54 36 54 32 48z" fill="#fff"/>`)}${eyes(49, 10, 3.2)}
    <path d="M45 56L55 56 50 64z" fill="#c8b07a"/>`,

  kolibri: acc => `${M(`<path d="M28 74C10 64 4 48 6 36 14 46 22 54 34 62z" fill="#3fa88c"/><path d="M28 74C14 66 8 54 8 44 16 52 24 58 32 64z" fill="#62c2a6"/>`)}
    ${body('#3fa88c', '#2f8a72')}<ellipse cx="50" cy="104" rx="18" ry="16" fill="#e1423c"/><path d="M34 100C38 92 62 92 66 100 58 96 42 96 34 100z" fill="#f07a6a"/>${bow(acc, 90)}
    ${head('#3fa88c', '#2f8a72', '#62c2a6', 28, 27, 52)}
    <path d="M56 58L96 64 56 64z" fill="#3a3448"/><path d="M56 58L96 64 56 61z" fill="#5a546a"/>${eye(40, 50, 4.2)}${eye(60, 50, 3.6)}${blush(60, 18)}`,

  erdmaennchen: acc => `${body('#d8b483', '#bf9866')}${scarf(acc)}
    ${M(`<circle cx="22" cy="50" r="5" fill="#6e5238"/>`)}
    <path d="M24 56C24 38 36 30 50 30S76 38 76 56C76 72 64 84 50 84S24 72 24 56z" fill="#bf9866"/><path d="M24 56C24 38 36 30 49 30S73 38 73 55C73 71 62 83 49 83S24 72 24 56z" fill="#d8b483"/>${shine(49, 56, 26, 26)}
    ${M(`<path d="M28 50C30 42 38 40 44 44 46 50 44 58 38 60 32 60 28 56 28 50z" fill="#6e5238"/>`)}${M(`<circle cx="38" cy="51" r="3.6" fill="#15121c"/><circle cx="37" cy="49.6" r="1.3" fill="#fff"/>`)}
    <path d="M40 64C40 58 60 58 60 64 60 74 56 82 50 82S40 74 40 64z" fill="#f2dfc2"/>${nose(65, 4.5, '#2b2226')}${smile(74, 3.5, '#6e5238')}${glasses(51, 12, acc)}`,

  stinktier: acc => `${body('#3a3545', '#2a2632')}${scarf(acc)}
    <path d="M72 104C92 90 98 60 84 40 96 52 100 76 90 96z" fill="#f4f2f0"/><path d="M70 106C88 92 92 66 80 44 74 38 66 44 70 52 76 66 74 84 64 98z" fill="#3a3545"/>
    ${rdEar(27, 34, 7, '#3a3545', '#2a2632', '#e7a9c4')}
    ${head('#3a3545', '#2a2632', '#524c5f', 31, 28, 56)}
    <path d="M46 28C46 40 47 50 50 60 53 50 54 40 54 28z" fill="#f4f2f0"/>
    <path d="M36 66C36 60 42 58 50 58S64 60 64 66C64 76 58 82 50 82S36 76 36 66z" fill="#6a6478"/>
    ${eyes(52, 12, 4.2, '#0f0d12').replace(/#0f0d12/g, '#0f0d12')}${M(`<circle cx="38" cy="52" r="4.6" fill="none" stroke="#f4f2f0" stroke-width=".8" opacity=".4"/>`)}${nose(64, 4.5, '#15121c')}${smile(73, 4, '#2a2632')}${blush(64, 20)}`,

  luchs: acc => `${body('#d9a873', '#bd8c58')}${collar(acc)}
    ${M(`<path d="M20 44L22 12 42 30z" fill="#bd8c58"/><path d="M22 42L23.5 16 39 30z" fill="#d9a873"/><path d="M26 34L26.5 22 34 30z" fill="#f4dcc0"/><path d="M22 14L20 2 25 12z" fill="#2f2b35"/>`)}
    ${head('#d9a873', '#bd8c58', '#e8bf90', 33, 29, 56)}
    ${M(`<path d="M17 60C14 70 18 80 28 84 24 76 24 68 26 62z" fill="#f4e6d2"/><path d="M19 66l5 2M20 72l5 1" stroke="#5a4638" stroke-width="1.4" stroke-linecap="round"/>`)}
    ${[[36, 38], [44, 34], [56, 34], [64, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#8a5a3a"/>`).join('')}
    <path d="M34 66C34 58 42 56 50 60 58 56 66 58 66 66 66 76 58 82 50 82S34 76 34 66z" fill="#f4e6d2"/>
    ${M(`<ellipse cx="37" cy="52" rx="5.2" ry="5.8" fill="#c6a13a"/><ellipse cx="37" cy="52" rx="1.8" ry="4.8" fill="#1f1a18"/><circle cx="35.6" cy="49.8" r="1.5" fill="#fff"/>`)}
    <path d="M45 61h10l-5 5z" fill="#c97d70"/>${catMouth(66, '#6a4a3a')}${whiskers(67, 32)}`,

  chamaeleon: acc => `${body('#7cc27a', '#5fa55e')}${bow(acc, 91)}
    <path d="M24 46C26 28 38 18 52 18S76 28 78 44C70 36 60 32 50 32S32 38 24 46z" fill="#5fa55e"/><path d="M28 40C32 28 42 22 52 22 44 26 36 32 32 42z" fill="#9ad897" opacity=".6"/>
    ${head('#7cc27a', '#5fa55e', '#9ad897', 34, 28, 58)}
    ${[[30, 44, '#f0c35a'], [50, 36, '#e97a8a'], [68, 44, '#5aa9e6'], [74, 62, '#f0c35a'], [26, 62, '#e97a8a']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3" fill="${c}" opacity=".75"/>`).join('')}
    ${M(`<circle cx="36" cy="54" r="10.5" fill="#5fa55e"/><circle cx="35.5" cy="53.5" r="9.5" fill="#8fd18c"/><path d="M27 50C30 46 36 45 40 47" stroke="#5fa55e" stroke-width="1.6" fill="none" stroke-linecap="round"/>`)}
    ${eye(36, 55, 4.2)}${eye(64, 55, 4.2)}<path d="M36 70C42 76 58 76 64 70" stroke="#3f7a3e" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M60 73C66 80 74 82 78 78 80 74 76 72 74 74" stroke="#ef8fa5" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,

  ameisenbaer: acc => `${body('#8a6b56', '#6e5442')}<path d="M20 90C30 96 46 100 60 98L54 110H14z" fill="#2f2b35"/><path d="M22 92C32 97 46 100 58 99" stroke="#f4f2f0" stroke-width="3" fill="none"/>${collar(acc).replace('cx="50" cy="97"', 'cx="70" cy="95"')}
    ${M(`<ellipse cx="26" cy="38" rx="5" ry="4" fill="#6e5442"/>`)}
    ${head('#8a6b56', '#6e5442', '#a28570', 26, 24, 50)}
    <path d="M42 60C42 50 58 50 58 60L54 92C53 96 47 96 46 92z" fill="#6e5442"/><path d="M42 60C42 50 56 50 56 60L52 92C51 95 47 95 46 92z" fill="#a28570"/><ellipse cx="50" cy="93" rx="3" ry="2" fill="#2f2b35"/>
    ${eyes(48, 11, 3.6)}${blush(56, 18)}`,

  papageitaucher: acc => `${body('#2f2d38', '#22202a')}<ellipse cx="50" cy="108" rx="20" ry="16" fill="#f6f4f0"/>${bow(acc, 91)}
    ${head('#2f2d38', '#22202a', '#46434f', 31, 30, 52)}
    <path d="M22 54C22 42 32 38 40 40 46 42 50 48 50 52 50 48 54 42 60 40 68 38 78 42 78 54 78 64 70 70 60 70H40C30 70 22 64 22 54z" fill="#f6f4f0"/>
    <path d="M38 56C42 50 58 50 62 56 62 66 56 74 50 76 44 74 38 66 38 56z" fill="#e8743b"/><path d="M38 56C42 50 58 50 62 56 58 56 54 58 50 60 46 58 42 56 38 56z" fill="#5a6e8a"/>${[62, 66].map(y => `<path d="M41 ${y}C46 ${y + 2} 54 ${y + 2} 59 ${y}" stroke="#f2b13b" stroke-width="1.6" fill="none"/>`).join('')}
    ${eyes(47, 14, 3.6)}${M(`<path d="M33 42l-3-3" stroke="#e1423c" stroke-width="1.6" stroke-linecap="round"/>`)}`,

  dino: acc => `${body('#8bc46a', '#6fa852')}<ellipse cx="50" cy="106" rx="16" ry="14" fill="#e4f0b0"/>${scarf(acc)}
    ${[34, 44, 54, 64].map((x, i) => `<path d="M${x - 5} ${i === 0 || i === 3 ? 32 : 26}Q${x} ${i === 0 || i === 3 ? 22 : 16} ${x + 5} ${i === 0 || i === 3 ? 32 : 26}z" fill="#f29a3b"/>`).join('')}
    ${head('#8bc46a', '#6fa852', '#a6d788', 33, 29, 56)}
    ${[[30, 42], [64, 40], [70, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#6fa852"/>`).join('')}
    <path d="M28 64C34 76 66 76 72 64 72 76 62 84 50 84S28 76 28 64z" fill="#e4f0b0"/>
    ${M(`<ellipse cx="42" cy="60" rx="1.8" ry="1.2" fill="#3f6b2c"/>`)}${eyes(50, 13, 4.6)}${grin(66, 10, '#3f4a36')}${M(`<path d="M42 66.5l2 3.4 2-3.4z" fill="#fff"/>`)}`
};

// ---------- Namen ----------
const NAMES: Record<string, [string, string]> = {
  fuchs: ['Fuchs', 'Fox'], eule: ['Eule', 'Owl'], baer: ['Bär', 'Bear'], katze: ['Katze', 'Cat'], hase: ['Hase', 'Rabbit'],
  waschbaer: ['Waschbär', 'Raccoon'], otter: ['Otter', 'Otter'], wolf: ['Wolf', 'Wolf'], hund: ['Hund', 'Dog'], mops: ['Mops', 'Pug'],
  panda: ['Panda', 'Panda'], koala: ['Koala', 'Koala'], loewe: ['Löwe', 'Lion'], tiger: ['Tiger', 'Tiger'], leopard: ['Leopard', 'Leopard'],
  zebra: ['Zebra', 'Zebra'], giraffe: ['Giraffe', 'Giraffe'], elefant: ['Elefant', 'Elephant'], nilpferd: ['Nilpferd', 'Hippo'], nashorn: ['Nashorn', 'Rhino'],
  affe: ['Affe', 'Monkey'], gorilla: ['Gorilla', 'Gorilla'], faultier: ['Faultier', 'Sloth'], pinguin: ['Pinguin', 'Penguin'], papagei: ['Papagei', 'Parrot'],
  tukan: ['Tukan', 'Toucan'], flamingo: ['Flamingo', 'Flamingo'], ente: ['Ente', 'Duck'], kueken: ['Küken', 'Chick'], huhn: ['Huhn', 'Hen'],
  frosch: ['Frosch', 'Frog'], schildkroete: ['Schildkröte', 'Turtle'], igel: ['Igel', 'Hedgehog'], maus: ['Maus', 'Mouse'], hamster: ['Hamster', 'Hamster'],
  eichhoernchen: ['Eichhörnchen', 'Squirrel'], dachs: ['Dachs', 'Badger'], reh: ['Reh', 'Deer'], elch: ['Elch', 'Moose'], kuh: ['Kuh', 'Cow'],
  schwein: ['Schwein', 'Pig'], schaf: ['Schaf', 'Sheep'], ziege: ['Ziege', 'Goat'], pferd: ['Pferd', 'Horse'], esel: ['Esel', 'Donkey'],
  lama: ['Lama', 'Llama'], kaenguru: ['Känguru', 'Kangaroo'], robbe: ['Robbe', 'Seal'], walross: ['Walross', 'Walrus'], krokodil: ['Krokodil', 'Crocodile'],
  hai: ['Hai', 'Shark'], oktopus: ['Oktopus', 'Octopus'], wal: ['Wal', 'Whale'], biene: ['Biene', 'Bee'], marienkaefer: ['Marienkäfer', 'Ladybird'],
  fledermaus: ['Fledermaus', 'Bat'], einhorn: ['Einhorn', 'Unicorn'], drache: ['Drache', 'Dragon'], pfau: ['Pfau', 'Peacock'], kolibri: ['Kolibri', 'Hummingbird'],
  erdmaennchen: ['Erdmännchen', 'Meerkat'], stinktier: ['Stinktier', 'Skunk'], luchs: ['Luchs', 'Lynx'], chamaeleon: ['Chamäleon', 'Chameleon'],
  ameisenbaer: ['Ameisenbär', 'Anteater'], papageitaucher: ['Papageitaucher', 'Puffin'], dino: ['Dino', 'Dino']
};

/** Alle Tiere in der Reihenfolge der Auswahl */
export const ANIMALS: string[] = Object.keys(A);
export const animalName = (k: string) => { const n = NAMES[k]; return n ? tr(n[0], n[1]) : k; };
/** Kein Tier, sondern der Anfangsbuchstabe */
export const NO_ANIMAL = 'none';

/** Kräftige Variante einer (pastelligen) Spielerfarbe für das Accessoire */
export function accent(hex: string): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  if (Number.isNaN(n)) return '#6a5acd';
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  // gleicher Farbton, satter und dunkler
  const S = Math.min(.78, s * .7 + .2), L = Math.max(.42, l - .2);
  const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs(((h % 6) + 6) % 2 - 1)), m = L - c / 2;
  const hh = ((h % 6) + 6) % 6;
  const [R, G, B] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return '#' + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

/** Standardtier eines Spielers: fest aus seiner ID (oder dem Namen) abgeleitet */
export function defaultAnimal(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ANIMALS[(h >>> 0) % ANIMALS.length];
}

/** Welches Tier zeigt der Spieler? null = Buchstabe */
export function animalOf(p: { id?: string; name: string; animal?: string | null }): string | null {
  if (p.animal === NO_ANIMAL) return null;
  if (p.animal && A[p.animal]) return p.animal;
  return defaultAnimal(p.id || p.name.trim().toLowerCase());
}

const cache = new Map<string, string>();
/** SVG des Tiers; Hintergrund kommt vom Avatar selbst (Spielerfarbe) */
export function animalSvg(key: string, color: string): string {
  const k = key + color;
  let s = cache.get(k);
  if (!s) {
    const draw = A[key] ?? A.otter;
    s = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="30" cy="22" r="34" fill="#fff" opacity=".18"/>${draw(accent(color))}</svg>`.replace(/>\s+</g, '><');
    cache.set(k, s);
  }
  return s;
}

// ---------- Ganze Figur (Siegerszene): Kopf und Oberkörper wie im Avatar, dazu Bauch, Pfoten und Füße ----------
/** Körperfarben der Tiere, die keine Standard-Schultern haben (hell, dunkel) */
const TORSO: Record<string, [string, string]> = {
  eule: ['#9c7656', '#7f5d43'], schildkroete: ['#7aa85e', '#5a8a4a'], schaf: ['#f7f4ef', '#e2dbd0'],
  oktopus: ['#a77ad1', '#8d60b8'], biene: ['#f4c53c', '#d9a82c'], marienkaefer: ['#e1423c', '#b8322e']
};
const BIRDS = new Set(['eule', 'pinguin', 'papagei', 'tukan', 'flamingo', 'ente', 'kueken', 'huhn', 'pfau', 'kolibri', 'papageitaucher']);
const FINS = new Set(['hai', 'wal', 'robbe', 'walross']);
const NO_FEET = new Set(['oktopus']);
const colorsOf = (key: string): [string, string] => {
  if (TORSO[key]) return TORSO[key];
  const m = /body\('(#\w+)', '(#\w+)'\)/.exec(A[key]?.toString() ?? '');
  return m ? [m[1], m[2]] : ['#8f6447', '#74503a'];
};
const figCache = new Map<string, string>();
/** Tier als ganze Figur, Zeichenfläche 100 × 154 (Füße unten bei y = 152). Für die Siegerszene. */
export function animalFigure(key: string, color: string): string {
  const k = key + color;
  const hit = figCache.get(k); if (hit) return hit;
  const draw = A[key] ?? A.otter, [c, d] = colorsOf(A[key] ? key : 'otter');
  const feet = NO_FEET.has(key) ? ''
    : BIRDS.has(key) ? M(`<path d="M30 142h12l4 9h-5l-3-5-2 5h-4l-2-5-3 5h-5z" fill="#e89a3c"/><path d="M30 142h12l1 3H29z" fill="#c97a28"/>`)
    : FINS.has(key) ? M(`<path d="M26 134C16 140 10 148 14 151 22 152 34 146 40 138z" fill="${d}"/><path d="M26 134C18 140 14 146 16 149 22 148 30 143 36 137z" fill="${c}"/>`)
    : M(`<ellipse cx="35" cy="146" rx="13" ry="7" fill="${d}"/><ellipse cx="34" cy="145" rx="11.5" ry="6" fill="${c}"/><ellipse cx="34" cy="147" rx="5" ry="2.6" fill="#000" opacity=".1"/>`);
  const torso = `<ellipse cx="50" cy="113" rx="41" ry="31" fill="${d}"/><ellipse cx="47" cy="113" rx="38" ry="30" fill="${c}"/>`;
  const belly = `<ellipse cx="48" cy="126" rx="20" ry="14" fill="#fff" opacity=".16"/>`;
  const paws = FINS.has(key) || NO_FEET.has(key) ? ''
    : M(`<ellipse cx="25" cy="121" rx="8.5" ry="10" fill="${d}" transform="rotate(18 25 121)"/><ellipse cx="24.5" cy="120" rx="7.2" ry="8.8" fill="${c}" transform="rotate(18 24.5 120)"/>`);
  const s = `${feet}${TORSO[key] ? torso : ''}${draw(accent(color))}${belly}${paws}`.replace(/>\s+</g, '><');
  figCache.set(k, s);
  return s;
}
