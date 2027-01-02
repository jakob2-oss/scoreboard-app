// Mutiger: jedes Tier mit eigener Silhouette und Haltung, Blick mit Charakter (halbe Lider, Seitenblick),
// spitze und runde Formen gemischt, erwachsene Palette. Eigene Zeichnungen, Fläche 100 × 100.
const { chromium } = require("playwright");
const P = (d, c, o = '') => `<path d="${d}" fill="${c}"${o}/>`;
const C = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
const E = (cx, cy, rx, ry, c, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;
const L = (d, c, w, o = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"${o}/>`;
const INK = '#26222f', CREAM = '#f4ead8';
// Auge mit halbem Lid (gelassen, etwas frech): Lid in Fellfarbe deckt die obere Hälfte
const lid = (x, y, r, fur, tilt = 0, iris = INK) => `<g transform="rotate(${tilt} ${x} ${y})">${C(x, y, r, '#fff')}${C(x + r * .25, y + r * .15, r * .55, iris)}${P(`M${x - r - .5} ${y}A${r + .5} ${r + .5} 0 0 1 ${x + r + .5} ${y}z`, fur)}</g>`;

const A = {
  // Schlafender Fuchs, eingerollt: Kreis aus Körper und Schwanz, Kopf als Dreieck obenauf
  fuchs: () => [
    E(58, 68, 30, 23, '#d9623b'),
    P('M58 45C76 45 88 56 88 68 88 80 76 91 58 91 70 84 76 76 76 68 76 58 70 50 58 45z', '#c4552f'),
    P('M86 64C90 82 72 94 46 94 30 94 18 90 14 84 26 84 38 84 50 82 68 80 80 74 86 64z', '#e27246'),
    P('M14 84C18 90 26 93 35 94 31 89 27 86 22 84z', CREAM),
    P('M35 42L38 20 50 36z', '#c4552f'), P('M46 37L57 18 62 42z', '#d9623b'), P('M50 36L56 25 59 39z', INK),
    P('M64 56C64 42 54 34 42 36 32 38 22 50 12 64 24 68 44 68 56 64 62 62 64 60 64 56z', '#e27246'),
    P('M12 64C24 60 36 58 48 61 44 66 36 68 28 68 20 68 14 66 12 64z', CREAM),
    C(12.5, 63.5, 2.6, INK),
    L('M33 49q4 3 8 0', INK, 2)
  ].join(''),
  // Eule: schmal und hoch, riesige Augen mit skeptischem Lid, ein Flügel diagonal
  eule: () => [
    P('M32 50C22 60 20 80 28 92H34z', '#1e5753'), P('M68 50C78 60 80 80 72 92H66z', '#1e5753'),
    P('M32 92V40C32 24 40 16 50 16S68 24 68 40V92z', '#2f7f7a'),
    P('M50 16C60 16 68 24 68 40V92H60C62 66 60 38 50 16z', '#256b66'),
    P('M34 28L31 12 45 21z', '#2f7f7a'), P('M66 28L69 12 55 21z', '#256b66'),
    ...[0, 1, 2, 3].map(r => [0, 1, 2].map(c => P(`M${36 + c * 9.33} ${60 + r * 7.5}l4.67 6 4.67-6z`, r % 2 ? '#8fd0c3' : '#6fbfb0')).join('')),
    lid(41, 40, 8, '#2f7f7a', -8, '#e0a030'), lid(59, 40, 8, '#256b66', 8, '#e0a030'),
    C(43, 41.8, 2.4, INK), C(61, 41.8, 2.4, INK),
    P('M46 48h8l-4 8z', '#e0a030'),
    P('M42 92h6l-3 3zM52 92h6l-3 3z', '#e0a030')
  ].join(''),
  // Katze: sitzt seitlich, Kopf dreht zu uns, Schwanz als S, Dreiecksohren
  katze: () => [
    L('M70 92C86 92 92 78 86 68S78 52 88 46', '#34313f', 7),
    P('M26 94C24 72 32 56 50 54 68 56 76 72 74 94z', '#3e3a52'),
    P('M50 54C68 56 76 72 74 94H64C66 76 62 62 50 54z', '#34313f'),
    P('M42 94C42 80 46 68 50 62 54 68 58 80 58 94z', '#56516d'),
    P('M29 32L30 10 46 22z', '#3e3a52'), P('M71 32L70 10 54 22z', '#3e3a52'),
    P('M32.5 26L33 16 40.5 21.5z', '#e07a8f'), P('M67.5 26L67 16 59.5 21.5z', '#e07a8f'),
    P('M26 38C26 26 36 18 50 18S74 26 74 38C74 52 64 58 50 58S26 52 26 38z', '#3e3a52'),
    lid(41, 38, 6.5, '#3e3a52', -6, '#c9d86a'), lid(59, 38, 6.5, '#3e3a52', 6, '#c9d86a'),
    P('M47 46h6l-3 3z', '#e07a8f'),
    L('M30 46H20M30 49l-9 2M70 46H80M70 49l9 2', '#8a86a3', 1.2)
  ].join(''),
  // Bär: schwerer Block, kleiner Kopf oben seitlich, Seitenblick
  baer: () => [
    P('M16 94L22 46C24 36 32 32 42 32H58C68 32 76 36 78 46L84 94z', '#7a4a32'),
    P('M58 32C68 32 76 36 78 46L84 94H70C70 70 66 46 58 32z', '#653c28'),
    P('M36 94C36 76 42 64 50 60 58 64 64 76 64 94z', '#a8714c'),
    C(37, 17, 6, '#7a4a32'), C(63, 17, 6, '#653c28'), C(37, 17, 3, '#653c28'), C(63, 17, 3, '#4f2e1f'),
    P('M32 30C32 20 40 13 50 13S68 20 68 30C68 40 60 46 50 46S32 40 32 30z', '#7a4a32'),
    P('M50 13C60 13 68 20 68 30 68 40 60 46 50 46 58 40 60 24 50 13z', '#6c4029'),
    E(50, 35, 9, 6.5, '#c99470'), E(50, 32.5, 3.6, 2.6, INK),
    C(43, 25, 2.2, INK), C(57, 25, 2.2, INK),
    L('M46.5 38q3.5 2.2 7 0', INK, 1.6)
  ].join(''),
  // Otter: treibt auf dem Rücken, diagonal, Muschel auf dem Bauch
  otter: () => [
    P('M14 64C6 58 4 48 8 42 12 48 18 54 24 58z', '#6e4630'),
    P('M12 64C16 52 34 46 56 46 72 46 80 52 80 60 80 66 70 70 56 70H22C16 70 12 68 12 64z', '#8a5a3c'),
    P('M24 61C32 54 46 52 62 54 66 56 66 59 62 61 50 63 36 63 24 61z', '#e0c09a'),
    C(80, 48, 12, '#8a5a3c'), C(74, 37.5, 3.6, '#6e4630'), E(86, 52, 6.5, 5, '#f0dcc0'), E(91, 50, 2.2, 1.7, INK),
    L('M77 45q3-2.5 6 0', INK, 1.8),
    P('M40 56A7 7 0 0 1 54 56z', '#e07a8f'), L('M47 56v-5.5M43 56l-1.5-4M51 56l1.5-4', '#fff', 1, ' opacity=".55"'),
    C(40, 56, 3, '#6e4630'), C(54, 56, 3, '#6e4630'),
    P('M-4 66C16 60 30 72 50 66S84 60 104 66V104H-4z', '#2f7f7a'),
    P('M-4 74C16 68 30 80 50 74S84 68 104 74V104H-4z', '#256b66'),
    L('M8 84q6-3 12 0M62 86q6-3 12 0', '#4fa39b', 2)
  ].join(''),
  // Flamingo: ein Bein, S-Hals, sehr schmal
  flamingo: () => [
    L('M54 58V94', '#d96a7f', 2.6), L('M54 72L46 78 54 82', '#d96a7f', 2.4),
    P('M36 46C36 36 46 32 58 33 70 34 76 42 72 52 68 60 54 62 44 58z', '#ef8aa0'),
    P('M58 33C70 34 76 42 72 52 68 59 60 61 52 60 62 54 66 42 58 33z', '#e07a8f'),
    L('M40 44C30 36 30 26 38 21S48 12 44 8', '#ef8aa0', 7),
    C(44, 9, 6.2, '#ef8aa0'),
    P('M48 6L60 10C60 14 58 18 55 19L50 13z', CREAM), P('M58 14C58 16 57 18 55 19L54 15z', INK),
    C(43, 7.6, 1.6, INK)
  ].join(''),
  // Pinguin: Ei mit Frack, Kopf schräg, Seitenblick, Schnabel spitz
  pinguin: () => [
    P('M50 8C66 8 76 30 76 56S66 94 50 94 24 82 24 56 34 8 50 8z', '#26222f'),
    P('M50 30C60 30 66 44 66 62S60 90 50 90 34 80 34 62 40 30 50 30z', CREAM),
    P('M24 54C16 64 14 76 18 82L28 70z', '#26222f'), P('M76 54C84 62 86 72 84 78L72 68z', '#26222f'),
    C(43, 22, 3.6, '#fff'), C(44.5, 22.5, 1.8, INK),
    P('M50 24L66 28 50 32z', '#e0a030'),
    P('M38 92h10l-5 4zM52 92h10l-5 4z', '#e0a030')
  ].join(''),
  // Löwe: Mähne als Strahlenkranz aus Dreiecken, Gesicht als Raute, gelassener Blick
  loewe: () => [
    ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, a1 = a - .2, a2 = a + .2; return P(`M${50 + 22 * Math.cos(a1)} ${46 + 22 * Math.sin(a1)}L${50 + 40 * Math.cos(a)} ${46 + 40 * Math.sin(a)}L${50 + 22 * Math.cos(a2)} ${46 + 22 * Math.sin(a2)}z`, i % 2 ? '#b84a2a' : '#d9623b'); }),
    C(50, 46, 26, '#c4552f'),
    P('M50 22L72 44 50 74 28 44z', '#e0a030'),
    P('M50 22L72 44 50 74z', '#cf9124'),
    lid(41, 42, 5, '#e0a030', -10), lid(59, 42, 5, '#cf9124', 10),
    P('M45 54h10l-5 6z', INK), L('M50 60v4M50 64q-4 3-7 1M50 64q4 3 7 1', INK, 1.6)
  ].join(''),
  // Frosch: breit und flach, Augen obenauf, Zunge schnellt heraus
  frosch: () => [
    P('M10 80C10 60 28 50 50 50S90 60 90 80C90 88 84 92 76 92H24C16 92 10 88 10 80z', '#6a9a4a'),
    P('M50 50C72 50 90 60 90 80 90 88 84 92 76 92H64C74 80 70 60 50 50z', '#578a3c'),
    C(32, 48, 11, '#6a9a4a'), C(68, 48, 11, '#578a3c'),
    lid(32, 46, 7, '#6a9a4a', -12, INK), lid(68, 46, 7, '#578a3c', 12, INK),
    L('M28 70C40 76 60 76 72 70', INK, 2.2),
    L('M58 74C66 84 80 86 88 80', '#e07a8f', 3.4), C(88, 80, 3, '#e07a8f'),
    P('M14 92C14 86 22 84 30 88L32 92zM86 92C86 86 78 84 70 88L68 92z', '#4a7a30')
  ].join(''),
  // Elefant: riesiges Ohr als Viertelkreis, Rüssel nach oben gerollt
  elefant: () => [
    P('M30 94C30 74 38 62 50 62S70 74 70 94z', '#767c96'),
    P('M34 94h12v-5H34zM54 94h12v-5H54z', '#5f6580'),
    E(24, 42, 16, 20, '#767c96', -8), E(76, 42, 16, 20, '#767c96', 8),
    E(25, 43, 10, 13, '#e07a8f', -8), E(75, 43, 10, 13, '#e07a8f', 8),
    C(50, 40, 22, '#8d93ab'), P('M50 18A22 22 0 0 1 50 62C58 54 60 30 50 18z', '#7f859e'),
    L('M50 52V68C50 74 55 76 59 72', '#8d93ab', 9),
    P('M42 56l-5 7 7-1zM58 56l5 7-7-1z', CREAM),
    lid(42, 38, 5, '#8d93ab', -6), lid(58, 38, 5, '#8d93ab', 6)
  ].join(''),
  // Hase: ein Ohr steht, eins knickt, lang und schlank
  hase: () => [
    P('M32 94C30 72 36 58 50 56 64 58 70 72 68 94z', '#d8cfc4'),
    P('M50 56C64 58 70 72 68 94H60C62 76 58 64 50 56z', '#c4baae'),
    P('M38 30C34 18 34 6 40 4S49 14 46 30z', '#d8cfc4'), P('M40 26C38 16 38 10 41 9S45.5 16 44 26z', '#e07a8f'),
    P('M56 30C58 18 64 10 74 10 80 10 82 15 78 19 70 21 64 25 62 32z', '#c4baae'),
    C(50, 41, 18, '#d8cfc4'), P('M50 23A18 18 0 0 1 50 59C58 52 60 32 50 23z', '#cdc3b7'),
    lid(43, 40, 4.8, '#d8cfc4', -6), lid(57, 40, 4.8, '#cdc3b7', 6),
    P('M47 47h6l-3 3z', '#e07a8f'), P('M47.6 51h4.8v4.6h-4.8z', '#fff'), L('M50 51v4.6', '#e9e2d6', .6)
  ].join(''),
  // Hai: Dreiecksflosse und ein breites Grinsen aus Zähnen
  hai: () => [
    P('M-4 64C20 60 30 70 50 64S84 58 104 64V104H-4z', '#2f4f7a'),
    P('M8 62C14 40 34 26 58 26 80 26 94 40 96 56 80 66 40 70 8 62z', '#7f9bb8'),
    P('M44 30L56 4 66 28z', '#6a86a4'),
    P('M22 50C40 46 66 46 90 52 80 58 40 60 22 50z', '#fff'),
    ...Array.from({ length: 9 }, (_, i) => P(`M${28 + i * 7} 50l3.5 5 3.5-5z`, '#7f9bb8')),
    lid(76, 40, 4.5, '#7f9bb8', 8),
    L('M14 44q3 4 0 8M19 42q3 5 0 10', '#6a86a4', 1.6),
    P('M-4 72C20 68 30 78 50 72S84 66 104 72V104H-4z', '#24406a')
  ].join('')
};

const bgs = ['#f3d9b8', '#d3e6f4', '#f6d5cb', '#d9eed6', '#e4def2', '#d3eadd', '#f6d5cb', '#e4def2', '#f3d9b8', '#d3e6f4', '#d9eed6', '#f6d5cb', '#e4def2'];
const keys = Object.keys(A);
const av = (k, i, size, round) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" style="border-radius:${round ? '50%' : '22px'};background:${bgs[i]};overflow:hidden">${A[k]()}</svg>`;
(async () => {
  const b = await chromium.launch();
  for (const [th, bg] of [['hell', '#f3f0ea'], ['dunkel', '#272748']]) {
    const p = await b.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 2 });
    await p.setContent(`<body style="margin:0;background:${bg}"><div id="g" style="padding:20px">
      <div style="display:grid;grid-template-columns:repeat(6,160px);gap:14px;margin-bottom:18px">${keys.map((k, i) => av(k, i, 160, false)).join('')}</div>
      <div style="display:flex;gap:12px;margin-bottom:12px">${keys.map((k, i) => av(k, i, 64, true)).join('')}</div>
      <div style="display:flex;gap:10px">${keys.map((k, i) => av(k, i, 40, true)).join('')}</div></div></body>`);
    await p.locator('#g').screenshot({ path: `${__dirname}/entwurf-${th}.png` });
  }
  await b.close();
})();
