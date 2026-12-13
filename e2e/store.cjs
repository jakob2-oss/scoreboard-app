// Store-Bilder Startseite, Kniffel und Siegerseite (6,9 Zoll, 1320 × 2868), Deutsch und Englisch.
// Aufruf: SHOTS=<Ordner> APP_URL=http://localhost:4173/ node e2e/store.cjs
// Die übrigen Bilder (Schocken, Titelseite, Serie) kommen aus dem Klicktest mit STORE=1 STORE_EN=1.
const { chromium, devices } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:4173/';
const SHOTS = process.env.SHOTS || '.';
const dev = { ...devices['iPhone 13'], viewport: { width: 440, height: 956 }, screen: { width: 440, height: 956 }, deviceScaleFactor: 3 };

// Kniffel-Zettel: Zeilen 0–5 oben, 8–14 unten; null bleibt offen
const SHEET = {
  0: [3, 2, 4], 1: [6, 8, 4], 2: [9, 12, 9], 3: [12, 16, 8], 4: [15, 20, 15], 5: [18, 24, null],
  8: [22, 25, 18], 9: [24, null, 17], 10: [25, 25, null], 11: [30, 30, 30], 12: [40, null, 40], 13: [50, null, null], 14: [23, 21, 26],
};
const NAMES = ['Anna', 'Ben', 'Clara'];

(async () => {
  const b = await chromium.launch();
  for (const lang of ['de', 'en']) {
    const c = await b.newContext({ ...dev, locale: lang === 'de' ? 'de-DE' : 'en-US' }); const p = await c.newPage();
    await p.addInitScript(l => { localStorage.setItem('pz:quip', 'brav'); if (l === 'en') localStorage.setItem('pz:lang', 'en'); }, lang);
    const shot = async n => { await p.addStyleTag({ content: '.toast{display:none!important}' }); await p.waitForTimeout(800); await p.screenshot({ path: `${SHOTS}/${lang}-${n}.png` }); };
    await p.goto(URL); await p.waitForSelector('.wordmark');
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });

    // Kniffel über die Würfelkarte starten
    await p.click('#grp-wuerfel'); await p.click('[data-game="kniffel"]');
    await p.click('#to-players');
    for (const n of NAMES) { await p.fill('#add-name', n); await p.press('#add-name', 'Enter'); }
    await p.click('#start-btn'); await p.waitForTimeout(400);
    for (const [r, vals] of Object.entries(SHEET)) {
      for (let i = 0; i < 3; i++) {
        if (vals[i] === null) continue;
        await p.locator('tbody tr').nth(+r).locator('td.cell').nth(i).click(); await p.waitForTimeout(150);
        await p.locator('#cat-pick .cp-grid button', { hasText: new RegExp(`^${vals[i]}$`) }).click(); await p.waitForTimeout(150);
        if (await p.isVisible('#cat-pick')) await p.click('#cat-pick .pad-head .icon-btn');
        if (await p.isVisible('#cat-turn')) await p.keyboard.press('Escape');
      }
    }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.querySelectorAll('#s-game *').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); });
    await shot('2-kniffel');

    // Siegerseite
    await p.click('#s-game .text-btn'); await p.waitForTimeout(900);
    await shot('4-sieger');
    await p.click('.bsheet .primary'); await p.waitForTimeout(400);

    // Startseite, alle Karten zu, hell
    await p.evaluate(() => localStorage.setItem('pz:tiles', '[]'));
    await p.goto(URL); await p.waitForSelector('.wordmark');
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    await shot('1-start');
    await c.close();
  }
  await b.close();
  console.log('Store-Bilder fertig');
})();
