// Abschlussbild einer Serie zum Teilen (405 × 720, Hochformat 9:16, als PNG 1080 × 1920):
// oben das Siegerbild, darunter Name, Endstand und die wichtigsten Auszeichnungen. Flach, Mitternacht.
import { onColor } from '../lib/color';
import { FH, FW, esc, wrap } from './frontArt';

const FONT = 'Jost, Futura, -apple-system, system-ui, sans-serif';
const NIGHT = '#2e2b4f', CARD = '#3a3970', PAPER = '#fbf6ec', SOFT = '#c9c6e4', GOLD = '#f2cf86';

export interface SeriesEndArt {
  /** Siegerbild (seriesChampScene, 390 × 270) */
  scene: string;
  name: string;
  /** Zeitraum und Zahl der Partien */
  sub: string;
  rows: { name: string; color: string; place: number; value: string }[];
  awards: { label: string; value: string; who: string }[];
}

export function seriesEndSvg(o: SeriesEndArt): string {
  const sceneH = 290;
  const scene = o.scene.replace(/^<svg[^>]*>/, `<svg x="0" y="0" width="${FW}" height="${sceneH}" viewBox="0 0 390 270" preserveAspectRatio="xMidYMid slice">`);
  const lines = wrap(o.name, 32, FW - 60, 600).slice(0, 2);
  let y = sceneH + 44;
  const title = lines.map((l, i) => `<text x="${FW / 2}" y="${y + i * 38}" text-anchor="middle" font-size="32" font-weight="600" fill="${PAPER}">${esc(l.map(w => w.t).join(' '))}</text>`).join('');
  y += (lines.length - 1) * 38 + 26;
  const sub = `<text x="${FW / 2}" y="${y}" text-anchor="middle" font-size="15" font-weight="400" fill="${SOFT}">${esc(o.sub)}</text>`;
  y += 22;
  // Endstand: höchstens fünf Zeilen auf einer Karte
  const rows = o.rows.slice(0, 5), rh = 38, cardH = rows.length * rh + 12;
  const table = rows.length ? `<rect x="24" y="${y}" width="${FW - 48}" height="${cardH}" rx="20" fill="${CARD}"/>` + rows.map((r, i) => {
    const cy = y + 6 + i * rh + rh / 2, first = r.place === 1;
    return `<text x="48" y="${cy + 6}" text-anchor="middle" font-size="17" font-weight="600" fill="${first ? GOLD : SOFT}">${r.place}</text>
      <circle cx="82" cy="${cy}" r="13" fill="${r.color}"/><text x="82" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="${onColor(r.color)}">${esc(r.name.slice(0, 1).toUpperCase())}</text>
      <text x="106" y="${cy + 6}" font-size="17" font-weight="${first ? 600 : 400}" fill="${PAPER}">${esc(r.name.slice(0, 16))}</text>
      <text x="${FW - 44}" y="${cy + 6}" text-anchor="end" font-size="17" font-weight="600" fill="${first ? GOLD : PAPER}">${esc(r.value)}</text>`;
  }).join('') : '';
  y += cardH + 16;
  // Auszeichnungen: bis zu drei Kacheln nebeneinander
  const aw = o.awards.slice(0, 3), gap = 10, tw = aw.length ? (FW - 48 - gap * (aw.length - 1)) / aw.length : 0, th = 96;
  const awards = y + th < FH - 30 ? aw.map((a, i) => {
    const x = 24 + i * (tw + gap), cx = x + tw / 2;
    return `<rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="18" fill="${CARD}"/>
      <text x="${cx}" y="${y + 24}" text-anchor="middle" font-size="10" font-weight="600" letter-spacing="1.4" fill="${SOFT}">${esc(a.label.toUpperCase().slice(0, 18))}</text>
      <text x="${cx}" y="${y + 56}" text-anchor="middle" font-size="26" font-weight="600" fill="${PAPER}">${esc(a.value)}</text>
      <text x="${cx}" y="${y + 80}" text-anchor="middle" font-size="13" font-weight="400" fill="${SOFT}">${esc(a.who.slice(0, 20))}</text>`;
  }).join('') : '';
  const mark = `<text x="${FW / 2}" y="${FH - 22}" text-anchor="middle" font-size="12" font-weight="600" letter-spacing="3" fill="${SOFT}">OINA NO?</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FW} ${FH}" width="${FW}" height="${FH}" font-family="${FONT}">
    <rect width="${FW}" height="${FH}" fill="${NIGHT}"/>${scene}${title}${sub}${table}${awards}${mark}</svg>`;
}
