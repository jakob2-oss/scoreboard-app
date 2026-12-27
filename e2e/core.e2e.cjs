// Klicktest für Paket 1. Voraussetzung: `npm run build && npx vite preview --port 4173`
// Start: node e2e/core.e2e.cjs  (nutzt das vorinstallierte Playwright)
const { chromium, devices } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:4173/scoreboard-app/';
const SHOTS = process.env.SHOTS || null;
let failed = 0;
const check = (name, ok, detail = '') => { console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : '  → ' + detail)); if (!ok) failed++; };

(async () => {
  const b = await chromium.launch();
  // STORE=1: Bildschirmgröße für App-Store-Bilder (6,9 Zoll, 1320 × 2868)
  // SAFE=1: wie die iPhone-App, also ganze Bildschirmhöhe (keine Safari-Leisten), Ränder siehe unten
  const dev = process.env.SAFE ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } : process.env.STORE ? { ...devices['iPhone 13'], viewport: { width: 440, height: 956 }, screen: { width: 440, height: 956 }, deviceScaleFactor: 3 } : devices['iPhone 13'];
  const c = await b.newContext({ ...dev, locale: 'de-DE' }); await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Der Hauptdurchgang prüft die Spielerseiten; die Eingabe im Zettel (Standard) hat einen eigenen Abschnitt weiter unten
  await c.addInitScript(() => { if (localStorage.getItem('pz:pages') === null) localStorage.setItem('pz:pages', '1'); if (localStorage.getItem('pz:single') === null) localStorage.setItem('pz:single', '1'); });
  // Kacheln der Startseite für die Prüfung aufgeklappt
  await c.addInitScript(() => { try { if (!localStorage.getItem('pz:tiles')) localStorage.setItem('pz:tiles', '"all"'); } catch {} });
  const p = await c.newPage();
  // Fehlt ein Element, lieber schnell scheitern als 30 Sekunden warten
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
  // sichtbarer Text (Zellen mit Abständen) bzw. Rohtext (Knöpfe ohne Großschreibung durch CSS)
  const text = async sel => (await p.innerText(sel)).replace(/\s+/g, ' ').trim();
  const raw = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  const page = () => p.evaluate(() => [...document.querySelectorAll('.pp-tab')].findIndex(t => t.getAttribute('aria-current') === 'true') - 1);
  // SAFE=1: Ränder wie am iPhone (Statusleiste 59, Home-Leiste 34). An jeder Bildstelle prüfen, dass kein Bedienelement darin liegt.
  const SAFE = process.env.SAFE ? { top: 59, bottom: 34 } : null;
  const safeIssues = [];
  if (SAFE) await c.addInitScript(z => document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style'); st.textContent = `:root{--safe-top:${z.top}px!important;--safe-bottom:${z.bottom}px!important}`; document.head.appendChild(st);
  }), SAFE);
  const safeCheck = async n => {
    // laufende Einblend-Animationen (Blätter fahren hoch) abwarten, endlose Hintergrund-Bewegungen nicht
    await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    const hits = await p.evaluate(z => {
      const H = innerHeight, out = [];
      for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [onclick]')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        // Titelbild über die ganze Breite bis unter die Statusleiste: Fläche, kein Bedienelement am Rand
        if (el.closest('[data-bleed]')) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || +cs.opacity === 0) continue;
        // nur sichtbare, nicht weggescrollte Elemente: Mittelpunkt muss das Element selbst treffen
        const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1);
        const inTop = r.top < z.top && r.bottom > 0, inBot = r.bottom > H - z.bottom && r.top < H;
        if (!inTop && !inBot) continue;
        const y = inTop ? Math.max(r.top + 1, 1) : Math.min(r.bottom - 1, H - 1);
        const hit = document.elementFromPoint(cx, y); if (!hit || !(el === hit || el.contains(hit))) continue;
        // in einer Liste, die sich noch in diese Richtung scrollen lässt, kommt das Element frei: kein Fehler
        let sc = el.parentElement, free = false;
        for (; sc; sc = sc.parentElement) { const o = getComputedStyle(sc).overflowY; if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 1) { free = inTop ? sc.scrollTop > 0 : sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1; if (free) break; } }
        if (free) continue;
        out.push(`${inTop ? 'oben' : 'unten'} ${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} „${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}“ ${Math.round(r.top)}–${Math.round(r.bottom)}`);
      }
      return out;
    }, SAFE);
    for (const h of hits) safeIssues.push(`${n}: ${h}`);
  };
  const shot = async n => {
    if (SAFE) await safeCheck(n);
    if (!SHOTS) return;
    // Store-Bilder: ohne Meldungen, Animationen fertig
    if (process.env.STORE) { await p.addStyleTag({ content: '.toast{display:none!important}' }); await p.waitForTimeout(700); }
    await p.screenshot({ path: `${SHOTS}/${n}.png` });
  };
  // STORE_EN=1 (mit STORE und SHOTS): an den Stellen der Store-Bilder dieselben Daten zusätzlich auf Englisch zeigen.
  // Eine zweite Seite im selben Kontext liest die gleiche Datenbank; die Sprache gilt nur, solange sie offen ist.
  const enShot = async (n, nav) => {
    if (!SHOTS || !process.env.STORE_EN) return;
    const q = await c.newPage();
    await q.addInitScript(() => localStorage.setItem('pz:lang', 'en'));
    await q.goto(URL); await q.waitForSelector('.wordmark');
    await q.evaluate(t => { if (t) document.documentElement.dataset.theme = t; }, await p.evaluate(() => document.documentElement.dataset.theme || ''));
    await nav(q);
    await q.addStyleTag({ content: '.toast{display:none!important}' }); await q.waitForTimeout(900);
    await q.screenshot({ path: `${SHOTS}/en-${n}.png` });
    await q.evaluate(() => localStorage.removeItem('pz:lang')); await q.close();
  };
  const typeNum = async n => { for (const d of String(n)) await p.click(`.pp-keys .key >> text="${d}"`); };

  await p.goto(URL); await p.waitForSelector('.wordmark');
  // Der Klicktest prüft die sachlichen Meldungen; die Otter-Sprüche werden weiter unten gezielt geprüft
  await p.evaluate(() => localStorage.setItem('pz:quip', 'brav'));
  check('Startseite lädt', true);
  check('keine laufende Partie am Anfang', !(await p.isVisible('.resume')));
  check('20 Einträge (17 Spiele, Schnelles Spiel, Erstellen, Neue Strichliste), noch keine eigenen Spiele', (await p.locator('.row.tpl').count()) + (await p.locator('.fav-tile').count()) === 20 && (await p.locator('#my-games .row[data-own]').count()) === 0);
  check('Schnelles Spiel oben, ein Knopf zum Erstellen', (await raw('#grp-favs + .fav-grid')).includes('Schnelles Spiel') && (await p.locator('#new-own').count()) === 1 && !(await raw('#s-home')).includes('Anderes Spiel'));
  await shot('01-home'); await enShot('1-start', async () => {});

  // Eigene Vorlage erstellen
  await p.click('#new-own');
  check('Einstellungen offen', await p.isVisible('#s-setup'));
  await p.fill('#setup-name', 'Testspiel');
  check('Aussehen: Motiv Zettel vorgewählt', (await p.getAttribute('#motif-zettel', 'aria-pressed')) === 'true');
  await p.click('#family-karten'); await p.waitForTimeout(100);
  check('Aussehen: Spielart Karten wählt Karten-Motiv', (await p.getAttribute('#motif-karten', 'aria-pressed')) === 'true');
  await p.click('#motif-wuerfel'); await p.click('#family-none'); await p.waitForTimeout(100);
  check('Aussehen: gewähltes Motiv bleibt', (await p.getAttribute('#motif-wuerfel', 'aria-pressed')) === 'true');
  await p.setInputFiles('#s-setup input[type=file]', require('path').join(__dirname, '../docs/store/kopfzeile.png')); await p.waitForTimeout(600);
  check('Aussehen: Foto öffnet den Ausschnitt', await p.isVisible('#photo-crop .crop-frame img'));
  await p.click('#crop-take'); await p.waitForTimeout(500);
  check('Aussehen: eigenes Foto als Bild', (await p.getAttribute('#look-photo', 'aria-pressed')) === 'true' && (await p.locator('#s-setup .scene image').count()) === 1);
  await shot('01c-setup-photo');
  await p.click('#s-setup .chip >> text=Punkte'); await p.click('#motif-zettel'); await p.waitForTimeout(100);
  await shot('01b-setup');
  check('Vorlage ohne Spielende, dafür Schnelltasten', !(await p.isVisible('#setup-end')) && (await raw('#s-setup')).includes('Schnelltasten'));
  await p.click('#setup-save'); await p.waitForTimeout(300);
  check('Spielende auf der Seite des eigenen Spiels', await p.isVisible('#end-none') && !(await raw('.rule-points')).includes('Spielende'));
  await p.click('#setup-next');
  check('Spielerauswahl offen', await p.isVisible('#s-players'));
  check('Start ohne Spieler gesperrt', await p.isDisabled('#start-btn'));
  for (const n of ['Anna', 'Ben', 'Clara']) { await p.fill('#add-name', n); await p.press('#add-name', 'Enter'); }
  await p.fill('#add-name', 'anna'); await p.press('#add-name', 'Enter');
  check('Doppelter Name wird nicht neu angelegt', (await p.locator('.chip').count()) === 3);
  // Reihenfolge per Ziehen am Griff ändern und zurück
  const order = async () => (await p.locator('.order-row .nm').allTextContents()).join(',');
  const dragRow = async (i, rows) => {
    const g = await p.locator('.order-row .grip').nth(i).boundingBox();
    const h = (await p.locator('.order-row').nth(i).boundingBox()).height;
    await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down();
    for (let k = 1; k <= 8; k++) await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + (rows * h * 1.05) * k / 8);
    await p.mouse.up(); await p.waitForTimeout(100);
  };
  await dragRow(0, 2);
  check('Ziehen: Anna ans Ende', (await order()) === 'Ben,Clara,Anna', await order());
  await dragRow(2, -2);
  check('Ziehen zurück: Anna vorn', (await order()) === 'Anna,Ben,Clara', await order());
  check('Startknopf zeigt 3 Spieler', (await raw('#start-btn')) === 'Los mit 3 Spielern');
  await shot('02-players');
  await p.click('#start-btn');
  check('Partie startet im Überblick', (await page()) === -1);
  check('Knopf „Runde 1 eintragen“', (await raw('.dock .primary')).startsWith('Runde 1 eintragen'));

  // Runde 1 über die Spielerseiten
  await p.click('.dock .primary'); await p.waitForTimeout(500);
  check('Eingabe beginnt bei Anna', (await page()) === 0);
  await typeNum(12);
  check('Anna Runde 1 = 12', (await text('section[aria-label="Anna"] .pp-entry .val')) === '12');
  check('Weiter zeigt Ben', (await raw('.pp-keys .go')).includes('Ben'));
  await p.click('.pp-keys .go'); await p.waitForTimeout(500);
  check('weiter zu Ben', (await page()) === 1);
  await typeNum(7);
  await p.click('.pp-keys .go'); await p.waitForTimeout(500);
  await p.click('.quick >> text="+10"'); await p.click('.quick >> text="+5"');
  check('Schnelltasten: Clara = 15', (await text('section[aria-label="Clara"] .pp-entry .val')) === '15');
  check('letzter Spieler: Fertig', (await raw('.pp-keys .go')).startsWith('Fertig'));
  await shot('03-playerpage');
  await p.click('.pp-keys .go'); await p.waitForTimeout(500);
  check('zurück im Überblick', (await page()) === -1);
  check('Meldung „Runde 1 komplett“', (await p.isVisible('.toast')) && (await text('.toast')) === 'Runde 1 komplett');
  check('Brett zeigt 12 · 7 · 15', (await text('tbody tr:nth-child(1)')) === '1 12 7 15');
  check('Summen und Führung', (await text('tfoot')).includes('15') && (await p.locator('tfoot td.lead').count()) === 1);
  check('nächster Knopf: Runde 2', (await raw('.dock .primary')).startsWith('Runde 2 eintragen'));
  check('leere Zeile für Runde 2 im Überblick', (await p.locator('tr.new-row td').count()) === 3);
  await shot('04-overview');

  // Zelle bearbeiten
  await p.click('tbody tr:nth-child(1) td:nth-child(3)');
  check('Ziffernblock im Überblick offen', await p.isVisible('#pad'));
  const cellVisible = await p.evaluate(() => { const c = document.querySelector('td.cell.active').getBoundingClientRect(), pad = document.querySelector('#pad').getBoundingClientRect(), foot = document.querySelector('.grid tfoot').getBoundingClientRect();
    return c.bottom <= pad.top && !(foot.top < c.bottom && foot.bottom > c.top) ? true : JSON.stringify({ c: [c.top, c.bottom], pad: pad.top, foot: [foot.top, foot.bottom] }); });
  check('bearbeitetes Feld bleibt sichtbar', cellVisible === true, cellVisible);
  await p.click('#pad .key >> text="9"');
  check('Wert ersetzt (fresh)', (await text('#pad .pad-display .val')) === '9');
  await shot('05-pad');
  await p.click('#pad [aria-label="Ziffernblock schließen"]');
  check('Ben R1 = 9', (await text('tbody tr:nth-child(1)')) === '1 12 9 15');
  await p.click('.dock .secondary'); await p.waitForTimeout(200);
  check('Rückgängig stellt 7 wieder her', (await text('tbody tr:nth-child(1)')) === '1 12 7 15');
  // Runde 2 direkt im Überblick beginnen und wieder zurücknehmen
  await p.click('tr.new-row td >> nth=0'); await p.click('#pad .key >> text="4"'); await p.click('#pad [aria-label="Ziffernblock schließen"]');
  check('Runde 2 im Überblick angelegt', (await text('tbody tr:nth-child(2)')).startsWith('2 4'));
  await p.click('.dock .secondary'); await p.waitForTimeout(200);
  check('Rückgängig entfernt Runde 2 wieder', (await p.locator('tbody tr:not(.new-row)').count()) === 1);

  // Wischen & Seitenpunkte
  await p.click('.pp-tab[aria-label="Ben"]'); await p.waitForTimeout(600);
  check('Punkt springt zu Ben', (await page()) === 1);
  check('Ben: neue Runde 2', (await text('section[aria-label="Ben"] .pp-entry .lbl')) === 'Runde 2');
  await p.click('section[aria-label="Ben"] .pp-hist button >> nth=0');
  check('Verlauf R1 antippen öffnet Runde 1', (await text('section[aria-label="Ben"] .pp-entry .lbl')) === 'Runde 1');
  await p.evaluate(() => { const s = document.querySelector('.pp-swipe'); s.scrollLeft = s.clientWidth * 3; });
  await p.waitForTimeout(500);
  check('Wischen zu Clara übernimmt Seite', (await page()) === 2);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('kein seitliches Überlaufen der Seite', !overflow);

  // Speicherung: neu laden
  await p.reload(); await p.waitForSelector('.wordmark');
  check('nach Neuladen: laufende Partie angeboten', await p.isVisible('.resume'));
  check('Startseite nennt die nächste Runde wie der Knopf', (await raw('.resume small')).startsWith('Runde 2 mit'), await raw('.resume small'));
  await p.click('.resume'); await p.waitForTimeout(300);
  check('nach Neuladen: Werte erhalten', (await text('tbody tr:nth-child(1)')) === '1 12 7 15');

  // Menü: Gewinner umstellen, Design, Ende
  await p.click('[aria-label="Menü"]');
  await p.click('.seg >> text=Niedrigste Summe'); await p.waitForTimeout(100);
  await p.click('.scrim', { position: { x: 30, y: 40 } });
  check('„Wenig gewinnt“: Ben führt', (await p.getAttribute('tfoot td.lead', 'style') || '').includes('#86cbb8'));
  await p.click('[aria-label="Menü"]'); await p.click('.menu-list >> text=Design');
  check('Design wechselt', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await shot('06-menu-dark');
  await p.click('.menu-list >> text=Beenden und speichern');
  check('Ergebnis zeigt Ben vorn', (await text('.bsheet h3')) === 'Ben gewinnt');
  await shot('07-result-dark');
  check('Eine volle Runde: noch kein Verlauf', !(await p.isVisible('#race-chart')));
  await p.click('.victory .pad-actions .secondary');
  check('Weiterspielen schließt die Siegerseite', !(await p.isVisible('.victory')));
  await p.click('#s-game .text-btn');
  check('„Beenden“ oben öffnet das Ergebnis', (await raw('.bsheet .primary')) === 'Speichern');
  check('Serie: anfangs keine gewählt', (await p.getAttribute('.ser-chips .fchip >> nth=0', 'aria-pressed')) === 'true');
  await p.click('#series-new'); await p.fill('#series-name', 'Südamerika 2026'); await p.click('.ser-add .primary'); await p.waitForTimeout(200);
  check('Serie angelegt und gewählt', (await text('.ser-chips .fchip[aria-pressed="true"]')) === 'Südamerika 2026');
  await shot('29-result-series');
  await p.click('.bsheet .pad-actions .primary'); await p.waitForTimeout(300);
  check('Meldung nach dem Speichern', (await text('.toast')) === 'Partie gespeichert');
  // Verlauf und Profil
  await p.click('#tab-history');
  check('Verlauf zeigt die Partie', (await p.locator('.hist-row').count()) === 1);
  await p.click('.hist-row'); await p.waitForTimeout(200);
  check('Detail: Ben vorn', (await text('.bsheet .prow >> nth=0')).includes('Ben'));
  await shot('30-history');
  await p.click('.bsheet .prow >> nth=0'); await p.waitForTimeout(200);
  check('Profil von Ben: Leistung 2,0× (ein Sieg zu dritt)', (await text('#pf-name')) === 'Ben' && (await text('#perf-tile b')) === '2,0×', await text('#perf-tile b'));
  await p.click('.vs-p >> nth=0');
  check('Direktvergleich zeigt gemeinsames Duell', (await text('.rv-head small')) === '1 Duell' && await p.isVisible('.duel'));
  check('Direktvergleich: Leistung und Revanche', (await raw('.duel-row .eyebrow >> nth=0')) === 'Leistung' && await p.isVisible('.rematch'));
  await shot('31-profile'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('31-profile-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(200);
  check('Zurück führt in den Verlauf mit offener Partie', await p.isVisible('#s-history') && await p.isVisible('.bsheet .prow'));
  await p.click('.bsheet .prow >> nth=0'); await p.waitForTimeout(200);
  await p.goBack(); await p.waitForTimeout(300);
  check('Browser-Zurück ebenso', await p.isVisible('#s-history') && await p.isVisible('.bsheet .prow'));
  await p.goBack(); await p.waitForTimeout(300);
  check('noch einmal zurück: Partie zu', await p.isVisible('#s-history') && !(await p.isVisible('.bsheet .prow')));
  await p.click('#tab-people'); await p.waitForTimeout(200);
  check('Spielerliste mit drei Spielern', (await p.locator('.person-row').count()) === 3);
  await shot('32-people');
  await p.click('#tab-home');
  check('nach Beenden auf der Startseite', await p.isVisible('#s-home'));
  check('keine laufende Partie mehr', !(await p.isVisible('.resume')));
  await p.reload(); await p.waitForSelector('.wordmark');
  check('auch nach Neuladen beendet', !(await p.isVisible('.resume')));
  check('Design bleibt nach Neuladen dunkel', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

  // Gespeicherte Vorlage erneut spielen
  check('„Testspiel“ unter Meine Spiele', (await text('#my-games')).includes('Testspiel'));
  await p.click('#my-games .row >> text=Testspiel');
  check('eigenes Spiel öffnet seine Seite mit Regeln', (await raw('#s-setup .tpl-title h1')).includes('Testspiel') && await p.isVisible('#s-setup .rule-points') && await p.isVisible('#tpl-edit'));
  await shot('42b-own-page');
  await p.click('#s-setup .dock .secondary');
  check('letzte Spieler vorausgewählt', (await raw('#start-btn')) === 'Los mit 3 Spielern');
  await p.click('[aria-label="Zurück"]');
  check('Zurück führt zur Seite des Spiels', await p.isVisible('#s-setup'));
  await p.click('#s-setup [aria-label="Zurück"]');
  check('dann zur Startseite', await p.isVisible('#s-home'));

  // Zweites freies Spiel: feste Rundenzahl, eigene Zählschritte, ohne Vorlage
  await p.click('#new-free');
  await p.click('.seg >> text=Runden'); await p.fill('#setup-end', '10');
  check('Tasten erst auf Wunsch', !(await p.isVisible('.step-chips')) && !(await p.isVisible('#key-name')) && (await text('#keys-open')).includes('+1'), await text('#keys-open').catch(() => ''));
  // Vorschau der Wertung je Art
  check('Wertung: Vorschau Punkte mit Summe', await p.isVisible('#scoring-preview[data-kind="points"]') && (await p.locator('#scoring-preview .sp-sum .win').count()) === 1);
  for (const k of ['split', 'rank', 'lives', 'tokens', 'points']) {
    await p.click('#kind-' + k); await p.waitForTimeout(80);
    if (k !== 'points') { await p.evaluate(() => document.querySelector('#scoring-preview').scrollIntoView({ block: 'center' })); await shot('16e-preview-' + k); }
    check('Wertung: Vorschau ' + k, await p.isVisible(`#scoring-preview[data-kind="${k}"]`));
  }
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.click('#kind-split'); await p.evaluate(() => document.querySelector('#scoring-preview').scrollIntoView({ block: 'center' })); await shot('16f-preview-split-light'); await p.click('#kind-points'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#kind-tokens'); await p.click('#kind-points'); await p.click('.seg >> text=Runden').catch(() => undefined); await p.fill('#setup-end', '10');
  await shot('16c-keys-closed'); await p.click('#keys-open'); await p.waitForTimeout(100); await shot('16d-keys-open');
  for (const n of ['1', '5']) await p.click(`.step-chips .chip >> text="${n}"`);   // abwählen
  for (const n of ['2', '20', '50']) await p.click(`.step-chips .chip >> text="${n}"`);
  check('höchstens drei Zählschritte', (await p.locator('.step-chips .chip[aria-pressed="true"]').count()) === 3);
  await p.click('.switch-row >> text=Als Vorlage speichern');   // diesmal als Vorlage speichern
  await p.click('#setup-next'); await p.click('#start-btn');
  check('10 Runden angelegt', (await p.locator('tbody tr').count()) === 10);
  check('kein Untertitel', (await p.locator('#s-game .top .sub').count()) === 0);
  await p.click('.dock .primary'); await p.waitForTimeout(500);
  check('eigene Schnelltasten', (await text('.pp-panel .quick')) === '−20 −10 −2 +2 +10 +20');
  await p.click('.pp-panel .quick >> text="+20"'); await p.click('.pp-panel .quick >> text="+2"');
  check('Schnelltasten rechnen', (await text('section[aria-label="Anna"] .pp-entry .val')) === '22');
  // Notizfeld während der Partie anlegen und füllen, zählt nicht zur Summe
  await p.click('#s-game [aria-label="Menü"]'); await p.click('#open-notes'); await p.fill('#game-note', 'Bonus'); await p.press('#game-note', 'Enter'); await p.waitForTimeout(200);
  await p.mouse.click(30, 40); await p.waitForTimeout(200);
  await p.click('section[aria-label="Anna"] .pp-note[data-note="Bonus"]'); await p.click('.pp-keys .key >> text="3"'); await p.waitForTimeout(200);
  check('Notizfeld gefüllt, Summe bleibt', (await text('section[aria-label="Anna"] .pp-note b')) === '3' && (await text('section[aria-label="Anna"] .score-pill b')) === '22');
  await shot('17b-notes');
  await p.click('.pp-keys .go'); await p.waitForTimeout(200);
  check('nach Notiz zurück zum Punktefeld', (await p.getAttribute('section[aria-label="Anna"] .pp-note', 'aria-pressed')) === 'false');
  await p.click('#s-game .text-btn'); await p.click('.bsheet .primary'); await p.waitForTimeout(300);
  check('Partie gespeichert', (await text('.toast')) === 'Partie gespeichert');
  check('zwei eigene Spiele', (await p.locator('#my-games .row[data-own]').count()) === 2);
  // Eigener Zählschritt
  await p.click('#new-free'); await p.click('#keys-open');
  await p.click('.step-chips .chip >> text="10"');
  await p.fill('#own-step', '15'); await p.press('#own-step', 'Enter');
  check('eigener Zählschritt 15 gewählt', (await p.getAttribute('.step-chips .chip >> text="15"', 'aria-pressed')) === 'true');
  check('Vorschau zeigt +15', (await text('.step-preview')).includes('+15'));
  await p.click('.tpl-back');

  // Rommé: Spielseite, Option, direkter Start, ×2
  await p.click('[data-game="romme"]');
  check('Rommé-Spielseite', await p.isVisible('#s-gamepage .rule-card'));
  await shot('08-romme');
  check('Spielende standardmäßig offen', (await p.getAttribute('#end-none', 'aria-pressed')) === 'true');
  await p.click('#end-target'); await p.fill('#end-value', '1000');
  check('Direktstart mit letzten Spielern', (await raw('#quick-start')) === 'Los mit 3 Spielern');
  await p.click('#quick-start');
  check('kein Untertitel, Geber als Schild', (await p.locator('#s-game .top .sub').count()) === 0 && await p.isVisible('.dealer-tag'));
  check('Rommé: Umschalter „Einzeln“ im Block', (await raw('#mode-switch')) === 'Einzeln');
  await p.click('#round-go'); await p.waitForTimeout(300);
  check('Rommé: Ziffernblock direkt im Block, mit Rommé-Tasten', await p.isVisible('#pad .pad-quick') && (await raw('#pad .who b')) === 'Anna');
  await p.click('#pad .pad-quick >> text="Raus"'); await p.waitForTimeout(200);
  check('Rommé: Raus springt gleich zu Ben und fehlt dort', (await raw('#pad .who b')) === 'Ben' && !(await p.isVisible('#pad .pad-quick >> text="Raus"')));
  await p.click('#pad .pad-quick >> text="+20"'); await p.click('#pad .pad-quick >> text="+5"'); await p.click('#pad .pad-quick >> text="×2"');
  check('Rommé: (20 + 5) × 2 = 50', (await raw('#pad .pad-display .val')) === '50' && (await raw('#pad .who b')) === 'Ben');
  await shot('09-romme-play');
  await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200);
  await p.click('#pad .pad-quick >> text="+10"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(300);
  check('Rommé: Runde im Block eingetragen, Krone für die 0', !(await p.isVisible('#pad')) && (await text('tbody tr:nth-child(1)')).replace(/\s/g, '') === '105010' && (await p.locator('td.cell.won .crown').count()) === 1);
  await shot('09b-romme-block');
  await p.click('#mode-switch'); await p.waitForTimeout(500);
  check('Rommé: Einzeln öffnet die Spielerseite', (await page()) === 0 && await p.isVisible('.pp-panel'));
  await p.click('#s-game [aria-label="Menü"]'); await p.click('#toggle-mode'); await p.waitForTimeout(300);
  await p.click('.pp-tab[aria-label="Überblick"]'); await p.waitForTimeout(400);
  check('Rommé: über das Menü zurück im Block', (await raw('#mode-switch')) === 'Einzeln');
  await p.click('#s-game .text-btn'); await p.click('.bsheet .primary'); await p.waitForTimeout(300);
  check('festes Spiel erzeugt keine eigene Vorlage', (await p.locator('#my-games .row[data-own]').count()) === 2);
  check('Skyjo steht nicht mehr zur Wahl', (await p.locator('[data-game="skyjo"]').count()) === 0);

  // Wizard im Block: Ansagen unten in der Leiste, Stiche auf eigenem Blatt; einfache Eingabe im Menü
  await p.click('[data-game="wizard"]'); await shot('11-wizard');
  // Wizard zu zweit startbar; zu wenige: der Knopf nennt die Mindestzahl
  await p.click('#s-gamepage button.secondary >> text="Spieler"'); await p.waitForTimeout(200);
  const was = (await p.locator('#s-players .chip[aria-pressed="true"] .nm').allTextContents());
  for (const n of was) await p.click(`#s-players .chip >> text="${n}"`);
  await p.click('#s-players .chip >> text="Anna"');
  check('Wizard: allein gesperrt, Knopf nennt Mindestzahl', await p.isDisabled('#start-btn') && (await raw('#start-btn')) === 'Mindestens 2 Spieler', await raw('#start-btn'));
  await p.click('#s-players .chip >> text="Ben"');
  check('Wizard: zu zweit startbar', !(await p.isDisabled('#start-btn')) && (await raw('#start-btn')) === 'Los mit 2 Spielern');
  for (const n of ['Anna', 'Ben']) await p.click(`#s-players .chip >> text="${n}"`);
  for (const n of was) await p.click(`#s-players .chip >> text="${n}"`);
  await p.click('#s-players [aria-label="Zurück"]'); await p.waitForTimeout(200);
  await p.click('#quick-start');
  check('Wizard: 20 Runden bei 3 Spielern, ohne Untertitel', (await p.locator('tbody tr').count()) === 20 && !(await p.isVisible('#s-game .top .sub')));
  check('Wizard: kleines Kartensymbol mit 1, Knopf „Ansagen Runde 1“', (await raw('.wz-mini b')) === '1' && (await raw('#round-go')).startsWith('Ansagen Runde 1'));
  await p.click('#round-go'); await p.waitForTimeout(200);
  check('Wizard: Ben sagt zuerst an, im Block', (await raw('.wz-who b')) === 'Ben sagt an' && await p.isVisible('td.cell.wzc.turn'));
  await p.click('#bid-1'); await p.waitForTimeout(100);
  check('Wizard: Ansage steht sofort im Block, Clara ist dran', (await raw('tbody tr:nth-child(1) td:nth-child(3)')).trim() === '1' && (await raw('.wz-who b')) === 'Clara sagt an');
  await shot('12-wizard-bids');
  await p.click('#bid-0'); await p.click('#bid-0'); await p.waitForTimeout(200);
  check('Wizard: nach Ansagen weiter mit Stichen', !(await p.isVisible('.wz-bar')) && (await raw('#round-go')).startsWith('Stiche Runde 1'));
  await p.click('#round-go'); await p.waitForTimeout(200);
  check('Wizard: Stiche-Blatt, Knopf erst wenn es aufgeht', await p.isVisible('.wz-tricks') && await p.isDisabled('#tricks-go'));
  await p.click('.wz-row >> nth=0 >> button >> text="1"'); await p.click('.wz-row >> nth=1 >> button >> text="0"'); await p.click('.wz-row >> nth=2 >> button >> text="0"');
  await shot('13-wizard-tricks');
  await p.click('#tricks-go'); await p.waitForTimeout(200);
  const r1 = (await text('tbody tr:nth-child(1)')).replace(/\s+/g, ' ');
  check('Wizard: Punkte 20, 30, 20 ohne Plus, mit Treffern', r1.includes('20') && r1.includes('30') && !r1.includes('+') && r1.includes('1/1'), r1);
  check('Wizard: weiter mit Ansagen Runde 2, Kartensymbol mit 2', (await raw('#round-go')).startsWith('Ansagen Runde 2') && (await raw('.wz-mini b')) === '2');
  await shot('14-wizard-ov');
  await p.click('#mode-switch'); await p.waitForTimeout(400);
  check('Wizard: „Einzeln“ geht direkt zur Eingabe pro Spieler', (await page()) >= 0 && await p.isVisible('.pp-keys'));
  await p.click('.pp-tab >> nth=0'); await p.waitForTimeout(300);
  check('Wizard: zurück „Im Block“ sichtbar', (await raw('#mode-switch')) === 'Im Block');
  await p.click('#mode-switch'); await p.waitForTimeout(300);
  check('Wizard: im Block geht es mit der Leiste weiter', await p.isVisible('.wz-bar') && await p.isVisible('#bid-manual'));
  await p.click('#bid-manual'); await p.waitForTimeout(300); await p.click('.pp-tab >> nth=0'); await p.waitForTimeout(200); await p.click('#mode-switch'); await p.waitForTimeout(200); await p.click('.wz-nav .wide'); await p.waitForTimeout(200);
  await p.click('#s-game .text-btn'); await p.click('.bsheet .primary'); await p.waitForTimeout(300);

  // Nur Ergebnis: Monopoly mit Platzierung
  for (const k of ['uno', 'scrabble', 'siedler']) { await p.click(`[data-game="${k}"]`); check(`Spielseite ${k}`, await p.isVisible('#s-gamepage .rule-card')); await shot('20-' + k); await p.click('.tpl-back'); }
  await p.click('[data-game="monopoly"]'); await shot('20-monopoly'); await p.click('#quick-start');
  check('Monopoly: Endwertung ohne Zettel, Auswerten noch aus', await p.isVisible('.res-board') && !(await p.isVisible('table.grid')) && await p.isDisabled('#evaluate'));
  check('Monopoly: kein Untertitel', (await p.locator('#s-game .top .sub').count()) === 0);
  await p.click('.res-row[data-player="Ben"]'); await p.waitForTimeout(200);
  check('Monopoly: erster Tipp ist Platz 1, Treppchen wächst', (await raw('.res-row[data-player="Ben"] .res-pl')) === '1' && (await p.locator('.res-podium .rp:not(.empty)').count()) === 1);
  await shot('21-monopoly-entry');
  await p.click('.res-row[data-player="Anna"]'); await p.waitForTimeout(300);
  check('Monopoly: letzter Platz ergibt sich, Rangliste sortiert', (await p.locator('.res-row .nm').allTextContents()).join() === 'Ben,Anna,Clara' && !(await p.isDisabled('#evaluate')));
  await p.click('.res-row[data-player="Anna"]'); await p.waitForTimeout(200);
  check('Monopoly: nochmal tippen nimmt den Platz zurück', (await p.locator('.res-row.open').count()) === 1 && (await raw('.res-row[data-player="Clara"] .res-pl')) === '2');
  await p.click('.res-row[data-player="Anna"]'); await p.waitForTimeout(300);
  await shot('22-monopoly-ov');
  await p.click('#evaluate');
  check('Monopoly: Ben gewinnt', (await text('.bsheet h3')) === 'Ben gewinnt');
  check('Siegerseite: Treppchen und Kennzahlen', (await p.locator('.v-podium .v-step').count()) === 3 && (await raw('.v-hero')).includes('GEWONNEN'));
  await shot('22b-victory');
  await p.click('.bsheet .primary'); await p.waitForTimeout(300);

  // Kniffel: Kategorien, Bonuszeilen, Kategorien verwalten
  await p.click('[data-game="kniffel"]'); await shot('30-kniffel'); await p.click('#quick-start');
  check('Kniffel: 13 Kategorien + 3 Rechenzeilen (oben, Bonus, unten)', (await p.locator('tbody tr').count()) === 16, String(await p.locator('tbody tr').count()));
  check('Kniffel: Bonus zeigt, wie viel bis 63 fehlt', (await raw('tr.bonus td >> nth=0')) === '63');
  check('Kniffel: Zug von Anna', (await raw('#round-go')).includes('Anna'));
  await p.click('#round-go'); await p.waitForTimeout(500);
  check('Kniffel: keine Einzelseiten, Zug öffnet Annas Zettel', (await p.locator('.pp-tab').count()) === 0 && await p.isVisible('#cat-turn') && (await p.locator('#cat-turn .pp-cat').count()) >= 13);
  await shot('31-kniffel-page');
  await p.click('#cat-turn .pp-cat >> text=Einser'); await p.waitForTimeout(400);
  check('Kniffel: Einser bietet 1 bis 5 statt Zahlenfeld', (await p.locator('.cp-grid button').count()) === 5 && !(await p.isVisible('.pp-keys')));
  await p.click('.cp-grid >> text="3"'); await p.waitForTimeout(500);
  check('Kniffel: nach Annas Zug ist Ben dran', (await text('td[aria-label="Anna, Einser"]')) === '3' && (await raw('#round-go')).includes('Ben'));
  await p.click('#round-go'); await p.waitForTimeout(400);
  await p.click('#cat-turn .pp-cat >> text=Dreierpasch'); await p.waitForTimeout(300);
  check('Kniffel: Dreierpasch bietet 5 bis 30', (await p.locator('.cp-grid button').count()) === 26);
  await shot('31b-kniffel-pasch');
  await p.click('#cat-strike'); await p.waitForTimeout(500);
  check('Kniffel: gestrichenes Feld als Strich, offene Felder leer', (await p.locator('td.struck .strike-mark').count()) === 1 && (await p.locator('.grid.cats td.cell.empty').first().textContent()) === '');
  const turnName = (await raw('#round-go')).replace('Zug von ', '');
  check('Kniffel: Spalte dessen, der dran ist, getönt', (await p.locator('td.myturn').count()) > 0 && (await p.locator(`td.myturn[aria-label^="${turnName},"]`).count()) === (await p.locator('td.myturn').count()), turnName);
  await p.click('td[aria-label="Clara, Kniffel"]'); await p.waitForTimeout(400);
  check('Kniffel: Feld im Block öffnet Auswahl direkt im Block', await p.isVisible('#cat-pick') && (await p.locator('#cat-pick .cp-grid button').count()) === 1 && (await p.locator('.pp-tab').count()) === 0);
  await shot('31c-kniffel-pick');
  await p.click('#cat-pick .cp-grid button'); await p.waitForTimeout(500);
  check('Kniffel: eingetragen, Auswahl zu', !(await p.isVisible('#cat-pick')) && (await text('td[aria-label="Clara, Kniffel"]')) === '50' && (await raw('tr.calc >> text=Summe unten')).length > 0);
  await p.click('td[aria-label="Clara, Chance"]'); await p.waitForTimeout(400);
  check('Kniffel: Chance bietet 5 bis 30 in Reihen zu fünft', await p.isVisible('#cat-pick') && (await p.locator('#cat-pick .cp-grid button').count()) === 26
    && await p.evaluate(() => getComputedStyle(document.querySelector('#cat-pick .cp-grid')).gridTemplateColumns.split(' ').length === 5));
  await shot('31e-kniffel-chance');
  await p.click('#cat-pick [aria-label="Schließen"]'); await p.waitForTimeout(300);
  await shot('31d-kniffel-ov'); await enShot('2-yahtzee', async q => { await q.click('.resume'); await q.waitForTimeout(400); });
  await p.goto(URL); await p.waitForTimeout(600);
  await p.click('.resume'); await p.waitForTimeout(300);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('#open-cats');
  await p.fill('#cat-name', 'Doppel-Kniffel'); await p.fill('#cat-fixed', '100'); await p.click('.cat-add .primary'); await p.waitForTimeout(300);
  check('Kniffel: Kategorie hinzugefügt', (await p.locator('.cat-row').count()) === 14);
  await shot('32-kniffel-cats');
  await p.click('[aria-label="Chance entfernen"]'); await p.waitForTimeout(300);
  check('Kniffel: Kategorie entfernt', (await p.locator('.cat-row').count()) === 13);
  await p.mouse.click(30, 40); await p.waitForTimeout(300);
  check('Kniffel: Doppel-Kniffel im Zettel', (await text('tbody')).includes('Doppel-Kniffel') && !(await text('tbody')).includes('Chance'));
  await shot('33-kniffel-ov');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Phase 10: Haken auf der Spielerseite
  await p.click('[data-game="phase10"]'); await shot('34-phase10'); await p.click('#quick-start');
  check('Phase 10: Geber als Schild', await p.isVisible('.dealer-tag'));
  await p.click('#round-go'); await p.waitForTimeout(300);
  check('Phase 10: im Block mit Phasen-Knopf', (await raw('#pad-phase')).endsWith('Phase 1') && (await p.getAttribute('#pad-phase', 'aria-pressed')) === 'false');
  await shot('35-phase10-pad');
  await p.click('#pad .pad-quick >> text="Raus"'); await p.waitForTimeout(150);
  check('Phase 10: Raus springt gleich weiter zu Ben', (await raw('#pad .who b')) === 'Ben');
  await p.click('#pad .pad-quick >> text="+25"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(150);
  await p.click('#pad .pad-quick >> text="+10"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(300);
  check('Phase 10: geschafft grün, gescheitert rot, nächste Phase im Kopf', (await p.locator('td.cell.ph-ok').count()) === 1 && (await p.locator('td.cell.ph-no').count()) === 2 && (await raw('thead th:nth-child(2) .ph-n')) === 'Phase 2');
  await shot('35b-phase10-block');
  await p.click('#round-go'); await p.click('#pad-phase'); await p.waitForTimeout(150);
  await p.click('#pad [aria-label="Ziffernblock schließen"]');
  await p.click('#mode-switch'); await p.waitForTimeout(400);
  check('Phase 10: Haken auch auf der Spielerseite', (await p.getAttribute('section[aria-label="Anna"] #phase-toggle', 'aria-pressed')) === 'true');
  // Raus auf der Spielerseite: Phase abgehakt, gleich weiter, beim Nächsten keine Raus-Taste mehr
  await p.click('section[aria-label="Anna"] #phase-toggle'); await p.waitForTimeout(150);
  await p.click('.dock .pp-panel .quick button >> text="Raus"'); await p.waitForTimeout(400);
  check('Phase 10 Spielerseite: Raus springt zu Ben', (await page()) === 1, String(await page()));
  check('Phase 10 Spielerseite: Ben ohne Raus', (await p.locator('.dock .pp-panel .quick button >> text="Raus"').count()) === 0 && (await p.locator('.dock .pp-panel .quick button').count()) > 0);
  await p.click('.pp-tab[aria-label="Überblick"]'); await p.waitForTimeout(400);
  check('Phase 10 Spielerseite: Raus hakt die Phase ab', (await p.locator('td.cell.ph-ok').count()) === 2, String(await p.locator('td.cell.ph-ok').count()));
  // Mehrere Partien gleichzeitig: Phase 10 parken, Uno starten, zurück zu Phase 10
  await p.click('#s-game [aria-label="Zum Start"]'); await p.click('[data-game="uno"]'); await p.click('#quick-start'); await p.waitForTimeout(300);
  check('zweite Partie startet ohne Nachfrage', (await raw('#s-game')).includes('Uno'));
  await p.click('tbody tr:nth-child(1) td.cell >> nth=0'); await p.waitForTimeout(150); await p.click('#pad .key >> text="7"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(150);
  await shot('35a-uno');
  await p.click('#s-game [aria-label="Zum Start"]'); await p.waitForTimeout(200);
  check('zwei laufende Partien auf der Startseite', (await p.locator('.resume').count()) === 2 && (await raw('#s-home')).includes('Laufende Partien'));
  await shot('35b-two-running');
  await p.reload(); await p.waitForSelector('.wordmark');
  check('nach Neuladen beide noch da', (await p.locator('.resume').count()) === 2);
  await p.click('.resume >> text=Phase 10'); await p.waitForTimeout(300);
  check('Phase 10 fortgesetzt mit Haken', (await raw('#s-game')).includes('Phase 10') && (await p.getAttribute('section[aria-label="Anna"] #phase-toggle', 'aria-pressed').catch(() => null)) !== null);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  check('verwerfen betrifft nur die geöffnete Partie', (await p.locator('.resume').count()) === 1 && (await text('.resume')).includes('Uno'));
  await p.click('.resume'); await p.click('#s-game .text-btn'); await p.waitForTimeout(200); await p.locator('#v-discard').scrollIntoViewIfNeeded(); await shot('35c0-result'); await p.click('#v-discard');
  check('Beenden: Verwerfen fragt nach', await p.isVisible('#v-discard-yes'));
  await shot('35c-result-discard');
  await p.click('#v-discard-yes'); await p.waitForTimeout(300);

  // Binokel: erst Meldungen, dann Stiche
  await p.click('[data-game="binokel"]'); await p.click('#quick-start');
  check('Binokel: Knopf „Meldungen Runde 1“', (await raw('#round-go')).startsWith('Meldungen Runde 1'));
  check('Binokel: Logo in der Ecke, Geber', await p.isVisible('.corner .bino-mark') && await p.isVisible('.dealer-tag'));
  await p.click('#round-go'); await p.waitForTimeout(300);
  check('Binokel: zuerst „Wer spielt?“', await p.isVisible('#bidder') && (await p.isDisabled('#bidder-go')));
  await p.click('#bidder .rank-row >> text=Ben'); await p.click('#bidder [aria-label="10 mehr"]');
  check('Binokel: Gebot 210 bei drei Spielern', (await raw('#gebot-val')) === '210');
  await shot('44-binokel-bidder');
  await p.click('#bidder-go'); await p.waitForTimeout(300);
  check('Binokel: Meldungen im Block, ab Anna', await p.isVisible('#pad.compact') && (await raw('#pad .who b')) === 'Anna' && (await raw('#pad .who small')) === 'Meldung in Runde 1');
  await p.click('#pad .pad-quick >> text="+40"'); await shot('44b-binokel-meld');
  await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200);
  check('Binokel: Spielmacher sieht Gebot, Abgehen und Verfehlt', (await raw('#pad .pad-out')).includes('210') && await p.isVisible('#out-2'));
  await p.click('#pad .pad-quick >> text="+20"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200);
  await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(300);
  check('Binokel: weiter mit „Stiche Runde 1“', (await raw('#round-go')).startsWith('Stiche Runde 1'));
  await p.click('#round-go'); await p.waitForTimeout(300);
  await p.click('#pad .pad-quick >> text="+50"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200);
  await p.click('#pad .pad-quick >> text="+20"'); await p.waitForTimeout(100);
  check('Binokel: unter dem Gebot wird Verfehlt vorgeschlagen', (await p.getAttribute('#out-2', 'class')) === 'suggest');
  await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200);
  await p.click('#pad .pad-quick >> text="+10"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(300);
  check('Binokel: Runde 90, 40, 10; Bester grün, Gebot beim Spielmacher', (await text('tbody tr:nth-child(1)')).replace(/\s/g, '') === '19040+502104020+20100+10'.replace(/\s/g, '') && (await p.locator('td.cell.best').count()) === 1, await text('tbody tr:nth-child(1)'));
  await shot('45-binokel-ov');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Teams aus einzelnen Spielern
  await p.click('[data-game="uno"]'); await p.click('#s-gamepage .dock .secondary');
  await p.fill('#add-name', 'Dora'); await p.press('#add-name', 'Enter');
  await p.click('#team-mode'); await p.waitForTimeout(100);
  check('Teams: zwei Teams vorgeschlagen', (await raw('#start-btn')) === 'Los mit 2 Teams' && (await p.locator('.team-chip').count()) === 4);
  await p.click('#add-team'); await p.waitForTimeout(100);
  check('Teams: drittes Team, reihum verteilt', (await raw('#team-n')) === '3 Teams' && (await raw('#start-btn')) === 'Los mit 3 Teams');
  await p.click('#team-less'); await p.waitForTimeout(100);
  check('Teams: zurück auf zwei', (await raw('#start-btn')) === 'Los mit 2 Teams' && await p.isDisabled('#team-less'));
  await shot('36a-teams');
  await p.click('#start-btn'); await p.waitForTimeout(300);
  check('Teams: Zettel mit Teamspalten', (await raw('.grid thead')).includes('&'));
  await shot('36b-team-game');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Arschloch: Rollen pro Runde
  await p.click('[data-game="arschloch"]'); await shot('36c-arschloch'); await p.click('#quick-start'); await p.waitForTimeout(300);
  check('Arschloch: Knopf „Runde 1 verteilen“', (await raw('#round-go')).startsWith('Runde 1 verteilen'));
  await p.click('#round-go'); await p.waitForTimeout(200);
  const finish = await p.locator('.rank-row .nm').allTextContents();
  await p.click(`.rank-row >> text=${finish[1]}`); await p.click(`.rank-row >> text=${finish[0]}`);
  await shot('36d-arschloch-sheet');
  for (const nm of finish.slice(2, -1)) await p.click(`.rank-row >> text=${nm}`);
  await p.waitForTimeout(300);
  check('Arschloch: Runde verteilt, Letzter automatisch', !(await p.isVisible('.rank-list')) && (await p.locator('td.cell.rank.r-a').count()) === 1 && (await p.locator('td.cell.rank.r-p').count()) === 1);
  await p.click('#round-go'); for (const nm of finish) { if (await p.isVisible('.rank-list')) await p.click(`.rank-row >> text=${nm}`); } await p.waitForTimeout(300);
  await shot('36e-arschloch-ov');
  await enShot('4-winner', async q => { await q.click('.resume'); await q.waitForTimeout(400); await q.click('#s-game .text-btn'); await q.waitForTimeout(600); });
  await p.click('#s-game .text-btn'); await p.waitForTimeout(400);
  check('Arschloch: Siegerseite mit Rollen-Statistik', (await raw('.v-stats')).includes('Präsident'));
  await shot('36f-arschloch-victory');
  check('Arschloch: Verlauf aller Spieler in einem Bild', (await p.locator('#race-chart path.ln').count()) === (await p.locator('.v-step, .prow').count()));
  await p.locator('#race-chart').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await shot('36g-arschloch-race');
  const th0 = await p.evaluate(() => document.documentElement.dataset.theme); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('36g-arschloch-race-light'); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, th0);
  const rb = await p.locator('#race-chart svg.plot').boundingBox();
  await p.mouse.click(rb.x + rb.width * .4, rb.y + rb.height / 2); await p.waitForTimeout(150);
  check('Verlauf: Antippen zeigt den Stand der Runde', (await raw('#race-tip')).startsWith('Runde'));
  await shot('36h-arschloch-race-tip');
  await p.click('.victory .pad-actions .secondary');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Skat: Geber, Alleinspieler, eingepasst, verloren zählt doppelt; Rekorde und neuer Rekord
  await p.click('[data-game="skat"]'); await shot('36g-skat'); await p.click('#quick-start'); await p.waitForTimeout(300);
  check('Skat: Geber als Schild über der Spalte', await p.isVisible('.dealer-tag') && (await p.locator('#s-game .top .sub').count()) === 0);
  const dealer1 = await p.locator('th:has(.dealer-tag) .pn > span:not(.av)').textContent();
  await p.click('#round-go'); await p.waitForTimeout(150);
  check('Skat: Rechner-Blatt mit Spielarten und Eingepasst', await p.isVisible('#skat') && (await p.locator('#skat .skat-games button').count()) === 9 && await p.isVisible('#pass-round'));
  await p.click('#pass-round'); await p.waitForTimeout(200);
  check('Skat: eingepasst, Geber rückt weiter', (await p.locator('td.cell.zero').count()) >= 3 && (await p.locator('th:has(.dealer-tag) .pn > span:not(.av)').textContent()) !== dealer1);
  await p.click('#round-go'); await p.click('#skat .deal-p >> nth=0'); await p.waitForTimeout(150);
  check('Skat: Kreuz mit 1 ist 24', (await raw('#skat-go')) === '24 eintragen');
  await p.click('#skat-lost'); await shot('36g2-skat-sheet'); await p.click('#skat-go'); await p.waitForTimeout(200);
  check('Skat: verloren zählt doppelt negativ', (await raw('tfoot td .tot >> nth=0')).includes('48'));
  await shot('36h-skat-game');
  await p.click('#s-game .text-btn'); await p.waitForTimeout(400); await p.click('.ser-chips .fchip >> nth=0'); await p.click('.victory .pad-actions .primary'); await p.waitForTimeout(300);
  await p.click('[data-game="skat"]'); await p.waitForTimeout(200);
  check('Skat: Rekorde auf der Spielseite', await p.isVisible('.records') && (await raw('.records')).includes('Längste Partie'));
  await p.evaluate(() => document.querySelector('.records').scrollIntoView({ block: 'center' })); await shot('36i-skat-records');
  if (await p.locator('.records [data-record]').count()) {
    await p.click('.records [data-record] >> nth=0'); await p.waitForTimeout(150);
    check('Rekord aufgeklappt: Rangliste', (await p.locator('#record-top .award-rank').count()) >= 2);
    await p.click('.records [data-record] >> nth=0'); await p.waitForTimeout(100);
  }
  {
    const n = await p.locator('#s-gamepage #past-games').count();
    if (n) { await p.click('#past-games'); await p.waitForTimeout(150); }
    const rows = await p.locator('#s-gamepage .game-row').count();
    check('Spielseite: frühere Partien aufklappbar', n === 1 && rows > 0, `${n} ${rows}`);
    if (rows) { await p.evaluate(() => document.querySelector('#s-gamepage .game-row').scrollIntoView({ block: 'center' })); await shot('36i2-skat-past'); await p.click('#s-gamepage .game-row >> nth=0'); await p.waitForTimeout(250); check('Spielseite: Partie öffnet die Einzelheiten', await p.isVisible('.bsheet[aria-label="Partie"] .podium')); await p.evaluate(() => document.querySelector('.bsheet[aria-label="Partie"] .prow:last-child').scrollIntoView({ block: 'end' })); await p.waitForTimeout(150); await shot('36i3-skat-past-detail'); check('Spielseite: Leiste unten verdeckt die Partie nicht', await p.evaluate(() => { const r = document.querySelector('.bsheet[aria-label="Partie"] .prow:last-child'), b = r.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!hit && r.contains(hit); })); await p.mouse.click(195, 100); await p.waitForTimeout(300); }
  }
  await p.click('#quick-start'); await p.waitForTimeout(300);
  await p.click('#round-go'); await p.click('#skat .deal-p >> nth=0'); await p.click('#skat [aria-label="Spitzen mehr"]'); await p.click('#skat-won');
  check('Skat: Kreuz mit 2 ist 36', (await raw('#skat-go')) === '36 eintragen');
  await p.click('#skat-go'); await p.waitForTimeout(200);
  await p.click('#s-game .text-btn'); await p.waitForTimeout(400);
  check('Siegerseite: neuer Rekord', await p.isVisible('.v-records') && (await raw('.v-records')).includes('Neuer Rekord'));
  await shot('36j-new-record');
  await p.click('.ser-chips .fchip >> nth=0'); await p.click('.victory .pad-actions .primary'); await p.waitForTimeout(300);
  // Beide Skat-Partien wieder aus dem Verlauf nehmen, damit spätere Prüfungen gleich bleiben
  for (let k = 0; k < 2; k++) { await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.click('#hist-delete'); await p.click('#hist-delete-yes'); await p.waitForTimeout(300); }
  await p.click('#tab-home');

  // Eigenes Tisch-Spiel mit Phasen anlegen und bearbeiten
  await p.click('#new-own'); await p.fill('#setup-name', 'Meiern'); await p.click('#kind-tokens'); await p.click('#phase-halves-1');
  check('Erstellen: Phasen für Deckel', (await p.getAttribute('#phase-halves-1', 'aria-pressed')) === 'true' && !(await p.isVisible('#phase-swim')));
  check('Regelkarte im Editor ändert sich sofort', (await raw('#setup-rules')).includes('wer den ersten Durchgang verliert'), await raw('#setup-rules'));
  await p.click('#phase2-return');
  check('… auch bei den Phasen', (await raw('#setup-rules')).includes('wer zuletzt noch Deckel hat'), await raw('#setup-rules'));
  await p.click('#phase2-pass');
  await p.click('#kind-lives');
  check('Erstellen: Schwimmen als Phase schaltbar', await p.isChecked('#phase-swim'));
  await p.click('#phase-swim'); await shot('37g-setup-phasen'); await p.click('#kind-tokens'); await p.click('#setup-save'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('.row[data-own] >> text=Meiern'); await p.waitForTimeout(200);
  check('Eigenes Tisch-Spiel: Phasen in den Regeln', (await raw('.rule-points')).includes('wer den ersten Durchgang verliert'), await raw('.rule-points'));
  await p.click('#tpl-edit'); await p.waitForTimeout(200);
  await p.click('#phase-halves-3'); await p.click('#setup-save'); await p.waitForTimeout(300);
  check('Eigenes Tisch-Spiel: Phasen bearbeitet', (await raw('.rule-points')).includes('wer 3 Durchgänge verliert'), await raw('.rule-points'));
  await p.click('#tpl-delete'); await p.click('#tpl-delete-yes'); await p.waitForTimeout(300);
  check('Eigenes Tisch-Spiel wieder gelöscht', !(await raw('#s-home')).includes('Meiern'));

  // Chic: eigenes Deckel-Spiel, zweite Phase zurück in die Mitte
  await p.click('#new-own'); await p.fill('#setup-name', 'Chic'); await p.click('#kind-tokens');
  check('Vorlage ohne Zahl der Deckel', !(await p.isVisible('#table-start')));
  await p.click('#phase2-return'); await p.click('#phase-halves-1'); await p.click('#setup-save'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('.row[data-own] >> text=Chic'); await p.waitForTimeout(200);
  check('Chic: Regeln mit zwei Phasen', (await raw('.rule-points')).includes('zurück in die Mitte'), await raw('.rule-points'));
  for (let k = 0; k < 7; k++) await p.click('[aria-label="Deckel in der Mitte weniger"]');
  check('Chic: Deckel je Partie einstellbar', (await text('#play-tokens')) === '6');
  await shot('37h-own-tokens');
  if (await p.isVisible('#quick-start')) await p.click('#quick-start'); else { await p.click('#setup-next'); await p.click('#start-btn'); }
  await p.waitForSelector('.tbl');
  const chicSeat = i => p.locator('.tb-seat').nth(i);
  check('Chic: erste Phase aus der Mitte', (await raw('.tb-phase text >> nth=0')) === 'Aus der Mitte');
  await chicSeat(0).click(); await p.click('#tk-4'); await chicSeat(1).click(); await p.click('#tk-2'); await p.waitForTimeout(200);
  const nChic = await p.locator('.tb-seat').count();
  check('Chic: Mitte leer, ohne Deckel raus', (await raw('.tb-phase text >> nth=0')) === 'Zurückspielen' && (await p.locator('.tb-seat.out').count()) === nChic - 2);
  await shot('37h-chic-phase2');
  await chicSeat(1).click(); check('Chic: Sieger spielt zurück', (await raw('.bsheet h3')).endsWith('spielt zurück'));
  await p.click('#tk-all'); await p.waitForTimeout(300);
  check('Chic: wer zuletzt Deckel hat, verliert', (await raw('.dock .primary')) === 'Ergebnis');
  await p.click('.dock .primary'); await p.waitForTimeout(400);
  check('Chic: Siegerseite nennt den Verlierer, trauriger Otter mit Deckeln', (await raw('.v-title')).endsWith('verliert') && (await raw('.v-scene')).includes('ALLE DECKEL'));
  await shot('37i-chic-verlierer');
  await p.click('.victory .pad-actions .secondary');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.click('.row[data-own] >> text=Chic'); await p.click('#tpl-delete'); await p.click('#tpl-delete-yes'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark');

  // Startseite: Gruppen nach Spielart, aufklappbar, Favoriten oben
  check('Startseite: Gruppen nach Spielart', await p.isVisible('#grp-karten') && await p.isVisible('#grp-wuerfel') && await p.isVisible('#grp-brett') && (await raw('#grp-wuerfel')).includes('4'));
  await p.click('#grp-karten'); await p.waitForTimeout(100);
  check('Gruppe zuklappbar', !(await p.isVisible('[data-game="wizard"]')) && (await p.getAttribute('#grp-karten', 'aria-expanded')) === 'false');
  await p.reload(); await p.waitForSelector('.wordmark');
  check('Zugeklappt bleibt zugeklappt', !(await p.isVisible('[data-game="wizard"]')));
  await p.click('#grp-karten');
  await p.click('[data-game="kniffel"]'); await p.click('#fav-toggle'); await p.waitForTimeout(100);
  check('Favorit auf der Spielseite', (await p.getAttribute('#fav-toggle', 'aria-pressed')) === 'true');
  await p.click('.tpl-back'); await p.waitForTimeout(150);
  check('Favoriten stehen oben', await p.isVisible('#grp-favs') && (await p.locator('.grp >> nth=0').getAttribute('class')).includes('open') && (await raw('.grp >> nth=0')).includes('Kniffel'));
  await shot('01c-home-favs');
  await p.click('#grp-favs ~ .fav-grid [data-game="kniffel"]'); await p.click('#fav-toggle'); await p.click('.tpl-back'); await p.waitForTimeout(150);
  check('Favorit wieder gelöst', !(await raw('#grp-favs + .fav-grid')).includes('Kniffel') && (await raw('#grp-favs + .fav-grid')).includes('Schnelles Spiel'));

  // Tisch-Modus: Schwimmen (Leben) und Schocken (Deckel)
  await p.click('[data-game="schwimmen"]'); await shot('37a-schwimmen'); await p.click('#quick-start'); await p.waitForTimeout(300);
  const seat = i => p.locator('.tb-seat').nth(i);
  const seatNames = () => p.locator('.tb-seat .tb-name').allTextContents();
  check('Schwimmen: Spieler sitzen am Tisch', (await p.locator('.tb-seat').count()) >= 3 && await p.isVisible('.tbl-art'));
  for (let k = 0; k < 3; k++) await seat(0).click();
  check('Schwimmen: nach drei Leben schwimmt man', (await seat(0).getAttribute('aria-label')).endsWith('schwimmt') && await p.isVisible('.tb-seat.swim') && await p.isVisible('.tb-wave'));
  await seat(0).click();
  check('Schwimmen: danach raus', (await seat(0).getAttribute('aria-label')).endsWith('raus'));
  await p.click('.dock [aria-label="Rückgängig"]'); await p.waitForTimeout(150);
  check('Schwimmen: Rückgängig', (await seat(0).getAttribute('aria-label')).endsWith('schwimmt'));
  // Platz tauschen durch Ziehen
  const namesBefore = await seatNames();
  const b1 = await seat(1).boundingBox(), b2 = await seat(2).boundingBox();
  await p.mouse.move(b1.x + b1.width / 2, b1.y + 20); await p.mouse.down();
  for (let k = 1; k <= 8; k++) await p.mouse.move(b1.x + b1.width / 2 + (b2.x - b1.x) * k / 8, b1.y + 20 + (b2.y - b1.y) * k / 8);
  await p.mouse.up(); await p.waitForTimeout(250);
  const after = await seatNames();
  check('Schwimmen: Plätze per Ziehen getauscht', after[1] === namesBefore[2] && after[2] === namesBefore[1], after.join(','));
  check('Schwimmen: Ziehen kostet kein Leben', (await seat(1).getAttribute('aria-label')).endsWith('3 Leben') && (await seat(2).getAttribute('aria-label')).endsWith('3 Leben'));
  await p.click('#fire'); await seat(1).click(); await p.waitForTimeout(150);
  check('Schwimmen: Feuer kostet alle anderen ein Leben', (await seat(1).getAttribute('aria-label')).endsWith('3 Leben') && (await seat(2).getAttribute('aria-label')).endsWith('2 Leben') && (await seat(0).getAttribute('aria-label')).endsWith('raus'), (await p.locator('.tb-seat').evaluateAll(l => l.map(x => x.getAttribute('aria-label')))).join(' / '));
  await shot('37b-schwimmen-tisch');
  for (let k = 0; k < 30 && !(await p.isVisible('.dock .primary')); k++) await p.locator('.tb-seat:not(.out)').nth(1).click();
  check('Schwimmen: Spielende, wenn einer übrig ist', (await raw('.dock .primary')) === 'Ergebnis' && (await p.locator('.tb-seat:not(.out)').count()) === 1);
  await p.click('.dock .primary'); await p.waitForTimeout(400);
  check('Schwimmen: Siegerseite mit Tisch-Statistik', (await raw('.v-stats')).includes('Zuerst raus'));
  await shot('37c-schwimmen-victory');
  // Oina no: speichern und gleich noch eine Partie mit denselben Plätzen
  const swimSeats = await seatNames();
  await p.click('#oina-no'); await p.waitForTimeout(400);
  check('Oina no: neue Partie mit denselben Plätzen', await p.isVisible('.tbl') && (await seatNames()).join() === swimSeats.join() && (await raw('.tb-phase >> nth=0')) === 'Runde 1' && (await p.locator('.tb-seat.out').count()) === 0);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  // Die gespeicherte Schwimmen-Partie wieder aus dem Verlauf nehmen, damit Serien- und Duell-Prüfungen gleich bleiben
  await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.click('#hist-delete'); await p.click('#hist-delete-yes'); await p.waitForTimeout(300);
  await p.click('#tab-home');

  await p.click('[data-game="schocken"]'); await shot('37d-schocken'); await p.click('#quick-start'); await p.waitForTimeout(300);
  await seat(0).click(); await p.waitForTimeout(150);
  check('Schocken: Deckel aus der Mitte', (await raw('.bsheet h3')).startsWith('Deckel für') && (await raw('.bsheet .eyebrow')).includes('13'));
  await shot('37e-schocken-sheet');
  await p.click('#w-general'); await p.waitForTimeout(150);
  check('Schocken: Spieler hat 3, Mitte 10', (await seat(0).getAttribute('aria-label')).endsWith('3 Deckel') && (await raw('.tb-count')) === '10');
  await seat(1).click(); await p.click('#tk-schock'); await p.waitForTimeout(200);
  check('Schocken: Schock aus verliert die Hälfte, alles zurück in die Mitte', (await p.locator('.tb-half.lost').count()) === 1 && (await raw('.tb-count')) === '13' && (await p.locator('.tb-phase').count()) === 0);
  await shot('37f-schocken-tisch'); await enShot('3-schocken', async q => { await q.click('.resume'); await q.waitForTimeout(400); });
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Chic: rausschicken und Chic aus dem Rohr
  await p.click('[data-game="chic"]'); await shot('37g-chic'); await p.click('#quick-start'); await p.waitForTimeout(300);
  for (let k = 0; k < 3; k++) { await seat(0).click(); await p.waitForTimeout(80); }
  check('Chic: Antippen gibt je einen Deckel, kein Blatt', !(await p.isVisible('.bsheet')) && (await seat(0).getAttribute('aria-label')).endsWith('3 Deckel') && (await raw('.tb-count')) === '10');
  check('Chic: Sonderknöpfe in der Leiste', await p.isVisible('#chic-out') && await p.isVisible('#chic-loss'));
  await p.click('#chic-out'); check('Chic: fragt, wer sich rausgeschickt hat', (await raw('.tb-ask')).startsWith('Wer hat sich'));
  await seat(0).click(); await p.waitForTimeout(200);
  check('Chic: rausgeschickt, Deckel zurück in die Mitte', (await seat(0).getAttribute('aria-label')).endsWith('raus') && (await raw('.tb-count')) === '13' && (await raw('.toast')).includes('rausgeschickt'));
  await p.click('#chic-loss'); await seat(1).click(); await p.waitForTimeout(200);
  check('Chic: aus dem Rohr zahlt, Spiel läuft weiter', (await raw('.toast')).includes('zahlt die Runde') && (await p.locator('.tb-chic').count()) === 1);
  await shot('37h-chic-tisch');
  // Otter: Regler im Menü, frecher Spruch statt sachlicher Meldung
  await p.click('#s-game [aria-label="Menü"]'); await p.click('#quip-frech'); await p.mouse.click(195, 40); await p.waitForTimeout(200);
  await p.click('#chic-loss'); await seat(2).click(); await p.waitForTimeout(200);
  check('Otter: frecher Spruch mit Otterkopf', await p.isVisible('.toast.otter .otter-ic') && !(await raw('.toast')).endsWith('zahlt die Runde'));
  await shot('37i-otter-toast');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('#quip-brav'); await p.mouse.click(195, 40); await p.waitForTimeout(200);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  // Schwimmen: nur der Erste darf schwimmen
  await p.click('[data-game="schwimmen"]');
  check('Schwimmen: Einstellung „Schwimmen darf“', (await p.getAttribute('#swim-all', 'aria-pressed')) === 'true');
  await p.click('#swim-first'); check('Schwimmen: „Nur der Erste“ gewählt', (await p.getAttribute('#swim-first', 'aria-pressed')) === 'true');
  await p.click('.tpl-back');

  for (const k of ['schafkopf', 'doppelkopf', 'binokel']) { await p.click(`[data-game="${k}"]`); check(`Spielseite ${k}`, await p.isVisible('#s-gamepage .rule-card')); await shot('36-' + k); await p.click('.tpl-back'); }

  // Spieler im Reiter Spieler anlegen
  await p.click('#tab-people'); await p.fill('#people-name', 'Lena'); await p.click('#people-add'); await p.waitForTimeout(200);
  check('Spieler: im Reiter anlegbar', (await raw('#s-people .list')).includes('Lena') && (await raw('.toast')) === 'Lena angelegt');
  await p.click('#tab-home');

  // Strichliste: anlegen, Striche, Notiz, Rückgängig, Ausgleichen, Bilanz im Profil
  await p.click('#tally-new'); await p.click('#tally-sheet .chip >> text=Anna'); await p.click('#tally-sheet .chip >> text=Ben'); await p.fill('#tally-name', 'Wetten');
  await p.click('#tally-start'); await p.waitForTimeout(250);
  check('Strichliste: eigene Seite mit zwei Seiten', await p.isVisible('#s-tally') && (await raw('#s-tally h2')) === 'Wetten' && (await raw('#tally-lead')) === 'Gleichstand');
  for (let k = 0; k < 6; k++) { await p.click('#tally-0'); await p.click('#mark-note-skip'); }
  await p.click('#tally-1'); check('Strichliste: Notiz beim Anlegen', await p.isVisible('#mark-note') && (await raw('#mark-note h3')) === 'Strich für Ben');
  await p.fill('#mark-note-input', 'Ben verliert die Wette'); await p.click('#mark-note-go'); await p.waitForTimeout(150);
  check('Strichliste: Fünferbündel, Stand und Notiz im Verlauf', (await p.locator('#tally-0 .tally-marks svg').count()) === 2 && (await raw('#tally-lead')) === 'Anna liegt 5 vorn' && (await raw('#tally-hist')).includes('Ben verliert die Wette'));
  await p.click('#tally-hist [aria-label="Strich löschen"] >> nth=1'); await p.fill('#mark-note-input', 'war doch Ben'); await p.click('#mark-note-go'); await p.waitForTimeout(150);
  check('Strichliste: Streichen mit Grund, bleibt sichtbar', (await raw('#tally-lead')) === 'Anna liegt 4 vorn' && (await raw('#tally-struck')).includes('war doch Ben'));
  await p.click('#tally-0'); await p.click('#mark-note-skip');
  await shot('39a-tally');
  await p.click('[aria-label="Letzten Strich zurücknehmen"]'); await p.waitForTimeout(100);
  check('Strichliste: Rückgängig nimmt den letzten Strich', (await raw('#tally-lead')) === 'Anna liegt 4 vorn');
  await p.click('#tally-settings-open'); await p.click('#tally-settle'); await p.click('#tally-settle-yes'); await p.waitForTimeout(150);
  check('Strichliste: ausgeglichen', (await raw('#tally-lead')) === 'Gleichstand');
  await p.click('#tally-settings-open'); await p.fill('#tally-rename', 'Wetten und Bier'); await p.press('#tally-rename', 'Enter'); await p.waitForTimeout(150);
  check('Strichliste: Name änderbar', (await raw('#s-tally h2')) === 'Wetten und Bier');
  await p.click('#tally-join .chip >> text=Clara'); await p.waitForTimeout(150);
  await p.click('#tally-join .chip >> text=Dora'); await p.waitForTimeout(150);
  check('Strichliste: vierte Person dazu', (await p.locator('.tally-side').count()) === 4);
  await p.click('#tally-people [aria-label="Dora herausnehmen"]'); await p.waitForTimeout(150);
  await p.click('.scrim', { position: { x: 20, y: 20 } }); await p.waitForTimeout(150);
  check('Strichliste: Person über Einstellungen herausgenommen', (await p.locator('.tally-side').count()) === 3 && await p.isVisible('#tally-2'));
  await p.click('#tally-2'); await p.click('#mark-note-skip'); await p.click('#tally-2'); await p.click('#mark-note-skip');
  check('Strichliste: Stand mit drei', (await raw('#tally-lead')) === 'Clara liegt 2 vorn');
  await p.evaluate(() => window.scrollTo(0, 0)); await shot('39c-tally-three');
  await p.click('#tally-settings-open'); await shot('39d-tally-settings'); await p.click('#tally-settle'); await p.click('#tally-settle-yes'); await p.waitForTimeout(150);
  await p.click('#tally-0'); await p.click('#mark-note-skip'); await p.click('#s-tally .dock .secondary.wide'); await p.waitForTimeout(200);
  check('Strichliste: auf der Startseite', (await raw('.tally-row')).includes('Wetten') && (await raw('.tally-row')).includes('1 zu 0'));
  check('Strichlisten unter den Spielen', await p.evaluate(() => { const g = [...document.querySelectorAll('.tile-head')].map(x => x.id); return g[g.length - 1] === 'grp-tallies'; }));
  await p.click('#grp-tallies');
  check('Strichlisten einklappbar', !(await p.isVisible('.tally-row')) && !(await p.isVisible('#tally-new')));
  await p.click('#grp-tallies');
  await shot('39b-tally-home');

  // Serien: Statistikseite
  await p.click('#tab-events'); await p.waitForTimeout(200);
  check('Serie in der Liste mit Banner und Teilnehmern', (await p.locator('.series-row').count()) === 1 && (await text('.series-row .t b')) === 'Südamerika 2026' && await p.isVisible('.series-row .ser-cimg svg') && (await p.locator('.series-row .ser-stack .av').count()) === 3);
  await shot('40-series-list');
  await p.click('.series-row'); await p.waitForTimeout(200);
  const nSer = Number((await text('.ser-hero small')).split(' ')[0]);
  check('Serie: Partien von späteren Abschlüssen vorbelegt', nSer >= 2, await text('.ser-hero small'));
  check('Serie: Tabelle mit drei Spielern', (await p.locator('.ser-table .prow').count()) === 3);
  check('Serie: Banner oben, Teilnehmer aufgelistet', await p.isVisible('.ser-banner svg') && (await p.locator('#series-people .ser-person').count()) === 3);
  await p.evaluate(() => document.querySelector('.ser-table').scrollIntoView({ block: 'center' })); await p.waitForTimeout(100);
  const ySer = await p.evaluate(() => document.querySelector('#s-series .scroll').scrollTop);
  check('Kopfleiste: Inhalt blendet beim Hochschieben weich aus', (await p.evaluate(() => getComputedStyle(document.querySelector('#s-series .scroll')).getPropertyValue('--fade'))).trim() === '28px');
  await shot('40b-scroll-fade'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('40c-scroll-fade-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('.ser-table .prow >> nth=0'); await p.waitForTimeout(250);
  // Letzte Partien im Profil: Antippen zeigt die Partie mit Plätzen und Punkten aller
  await p.evaluate(() => document.querySelector('.pf-game').scrollIntoView({ block: 'center' })); await p.click('.pf-game >> nth=0'); await p.waitForTimeout(250);
  check('Profil: Letzte Partie zeigt Punkte aller', (await p.locator('.bsheet .podium .prow').count()) >= 2 && (await p.locator('.bsheet .podium .pts').count()) >= 2);
  await shot('55b-profile-game'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('55c-profile-game-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.mouse.click(195, 40); await p.waitForTimeout(250);
  check('Profil: Partie geschlossen', !(await p.isVisible('.bsheet .podium')));
  await p.click('#s-profile [aria-label="Zurück"]'); await p.waitForTimeout(300);
  const yBack = await p.evaluate(() => document.querySelector('#s-series .scroll').scrollTop);
  check('Zurück aus dem Profil: Serie an derselben Stelle', ySer > 0 && Math.abs(yBack - ySer) < 4, `${ySer} → ${yBack}`);
  await p.evaluate(() => { document.querySelector('#s-series .scroll').scrollTop = 0; });
  check('Serie: Partien anfangs zugeklappt', !(await p.isVisible('.ser-game')) && (await p.getAttribute('#series-games', 'aria-expanded')) === 'false');
  await p.click('#series-games'); await p.waitForTimeout(150);
  { const all = parseInt(await text('.ser-hero small'), 10), cnt = await p.locator('.ser-game').count(); check('Serie: aufgeklappt alle Partien', cnt === all && all > 0, `${cnt} ${all}`); }
  await p.click('.ser-game >> nth=0'); await p.waitForTimeout(250);
  check('Serie: Partie öffnet die Einzelheiten', await p.isVisible('.bsheet[aria-label="Partie"] .podium'));
  await shot('41b-series-detail');
  await p.mouse.click(195, 160); await p.waitForTimeout(300);
  check('Serie: Einzelheiten wieder zu', !(await p.isVisible('.bsheet[aria-label="Partie"]')));
  check('Serie: Titelseiten anfangs zugeklappt', !(await p.isVisible('#series-fronts')) && (await p.getAttribute('#series-fronts-head', 'aria-expanded')) === 'false');
  await p.click('#series-fronts-head'); await p.waitForTimeout(150);
  check('Serie: Titelseiten als Vorschaubilder', (await p.locator('#series-fronts .front-thumb svg').count()) >= 1);
  await p.evaluate(() => document.querySelector('#series-fronts').scrollIntoView({ block: 'center' })); await shot('41d-series-fronts');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('41d-series-fronts-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#series-fronts .front-thumb'); await p.waitForTimeout(200);
  check('Serie: Titelseite öffnet sich', await p.isVisible('#front-page svg'));
  await p.click('.front-top .icon-btn'); await p.waitForTimeout(150);
  await p.click('.ser-kind >> nth=0'); await p.waitForTimeout(250);
  check('Serie: Spiel zeigt alle Partien mit Plätzen und Punkten', await p.isVisible('#ser-kind .podium') && (await p.locator('#ser-kind .prow .pts').count()) >= 2);
  await shot('41c-series-kind');
  await p.mouse.click(195, 120); await p.waitForTimeout(300);
  await p.click('#banner-edit'); await p.waitForTimeout(250);
  check('Serie: Banner antippen öffnet die Einstellungen', await p.isVisible('#series-settings'));
  await p.click('#banner-2'); await p.waitForTimeout(150);
  check('Serie: Banner wählbar', (await p.getAttribute('#banner-2', 'aria-pressed')) === 'true');
  await p.setInputFiles('#series-settings input[type=file]', require('path').join(__dirname, '../docs/store/kopfzeile.png')); await p.waitForTimeout(600);
  check('Serie: Foto öffnet den Ausschnitt im Bannerformat', await p.isVisible('#photo-crop .crop-frame img') && !(await p.isVisible('#photo-crop .crop-ring')));
  {
    const tf = () => p.getAttribute('#photo-crop .crop-frame img', 'style');
    await p.locator('#crop-zoom').fill('2'); await p.waitForTimeout(100);
    const t0 = await tf(), fb = await p.locator('#photo-crop .crop-frame').boundingBox();
    await p.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await p.mouse.down();
    await p.mouse.move(fb.x + fb.width / 2 + 60, fb.y + fb.height / 2 + 20, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(100);
    check('Ausschnitt: vergrößern und verschieben', t0 !== (await tf()) && (await p.inputValue('#crop-zoom')) === '2', `${t0} | ${await tf()}`);
    await shot('41g-photo-crop'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('41g-photo-crop-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await p.click('#crop-take'); await p.waitForTimeout(600);
  }
  check('Serie: eigenes Foto als Banner', (await p.locator('#banner-edit img.ser-banner-img').count()) === 1 && (await p.getAttribute('#banner-photo', 'aria-pressed')) === 'true');
  const ban1 = await p.getAttribute('#banner-edit img', 'src');
  await p.click('#banner-crop'); await p.waitForTimeout(400);
  check('Ausschnitt später ändern: Zoom gemerkt', (await p.inputValue('#crop-zoom')) === '2');
  await p.locator('#crop-zoom').fill('1'); await p.click('#crop-take'); await p.waitForTimeout(600);
  check('Ausschnitt später ändern: neues Banner', (await p.getAttribute('#banner-edit img', 'src')) !== ban1);
  await p.click('#banner-2'); await p.waitForTimeout(150);
  check('Serie: Motiv ersetzt das Foto wieder', (await p.locator('#banner-edit img').count()) === 0);
  // Wertung: Mindestzahl Partien graut alle aus, die darunter liegen; beste Partien zählen
  const nGames = parseInt(await text('.ser-hero small'), 10);
  for (let k = 0; k <= nGames; k++) await p.click('[aria-label="Mindestens Partien mehr"]');
  await p.waitForTimeout(150);
  check('Serie: unter der Mindestzahl ausgegraut ohne Platz', (await text('#min-games')) === String(nGames + 1) && (await p.locator('.ser-table .prow.short').count()) === (await p.locator('.ser-table .prow').count()) && (await text('.ser-table .prow .place >> nth=0')) === '');
  await shot('41e-series-settings');
  await p.mouse.click(195, 40); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('.ser-table').scrollIntoView({ block: 'center' })); await shot('41f-series-short');
  const [serFile] = await Promise.all([p.waitForEvent('download'), p.click('#series-send')]);
  const serPk = JSON.parse(require('fs').readFileSync(await serFile.path(), 'utf8'));
  check('Serie senden mit allen Partien', serPk.eventId && serPk.tables.events.length === 1 && serPk.tables.games.length >= nGames && !serPk.tables.events[0].bannerSrc, `${serPk.tables.games.length} ${nGames}`);
  // Serie auf einem anderen Gerät empfangen (frischer Speicher): Serie samt Partien kommt an
  {
    const c2 = await b.newContext({ ...dev, locale: 'de-DE' }), q = await c2.newPage();
    await q.goto(URL); await q.waitForSelector('.wordmark'); await q.click('#open-settings'); await q.waitForTimeout(200);
    await q.setInputFiles('#backup-file', { name: 'serie.oinano', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(serPk)) }); await q.waitForTimeout(400);
    await q.click('#in-take'); await q.waitForTimeout(900);
    const shown = await q.isVisible('#s-series') ? (await q.textContent('#s-series h1, #s-series .ser-hero h1, #s-series h2')) || '' : '';
    const listed = await q.locator(`text=${serPk.title}`).count();
    check('Serie empfangen: Serie selbst kommt an und öffnet sich', listed > 0 && shown.includes(serPk.title), `${listed} ${shown}`);
    while (await q.isVisible('.tpl-back')) { await q.click('.tpl-back'); await q.waitForTimeout(250); }
    await q.click('#tab-history'); await q.waitForTimeout(300);
    const inHist = await q.locator('#s-history .hist-row').count();
    require('fs').writeFileSync((process.env.SHOTS || '.') + '/serie.oinano', JSON.stringify(serPk));
    check('Serie empfangen: Partien stehen im Verlauf', inHist >= serPk.tables.games.filter(g => !g.deletedAt).length, `${inHist}`);
    // Partie hier löschen, Datei noch einmal einlesen: die Partie kommt zurück
    await q.click('#s-history .hist-row >> nth=0'); await q.waitForTimeout(300);
    await q.click('#hist-delete'); await q.click('#hist-delete-yes'); await q.waitForTimeout(400);
    const afterDel = await q.locator('#s-history .hist-row').count();
    await q.setInputFiles('#hist-file', { name: 'serie.oinano', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(serPk)) }); await q.waitForTimeout(400);
    const again = (await q.textContent('#in-what')) || '';
    await q.click('#in-take'); await q.waitForTimeout(900);
    while (await q.isVisible('.tpl-back')) { await q.click('.tpl-back'); await q.waitForTimeout(250); }
    await q.click('#tab-history'); await q.waitForTimeout(300);
    check('Gelöschte Partie kommt beim erneuten Einlesen zurück', afterDel === inHist - 1 && /1 /.test(again) && (await q.locator('#s-history .hist-row').count()) === inHist, `${afterDel} ${again}`);
    await c2.close();
  }
  await p.click('#series-settings-open'); await p.waitForTimeout(250);
  for (let k = 0; k <= nGames; k++) await p.click('[aria-label="Mindestens Partien weniger"]');
  await p.click('[aria-label="Beste Partien mehr"]'); await p.waitForTimeout(100);
  check('Serie: beste Partien einstellbar', (await text('#best-of')) === '1' && (await text('#min-games')) === 'Keine' && (await p.locator('.ser-table .prow.short').count()) === 0);
  await p.click('[aria-label="Beste Partien weniger"]');
  check('Serie: Leistung ist Standard', (await p.getAttribute('#sort-perf', 'aria-pressed')) === 'true' && (await text('.ser-table .prow .pts >> nth=0')).endsWith('×'));
  await p.click('#sort-avg'); await p.waitForTimeout(100);
  check('Serie: Schnitt umschaltbar, keine Quote mehr', (await p.getAttribute('#sort-avg', 'aria-pressed')) === 'true' && !(await p.isVisible('#sort-rate')));
  await p.click('#sort-perf'); await p.waitForTimeout(100);
  await p.mouse.click(195, 40); await p.waitForTimeout(300);
  await shot('41-series');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('41-series-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#series-settings-open'); await p.waitForTimeout(250);
  await p.click('#sort-points'); await p.waitForTimeout(100);
  const before = await text('.ser-table .prow .pts >> nth=0');
  await p.click('[aria-label="Platz 1 mehr"]'); await p.click('[aria-label="Platz 1 mehr"]'); await p.waitForTimeout(100);
  check('Serie: Platzpunkte anpassbar', (await text('#pt-1')) === '5' && (await text('.ser-table .prow .pts >> nth=0')) !== before);
  check('Serie: Vorschlag wieder herstellbar', await p.isVisible('.pt-reset'));
  await shot('42-series-points');
  await p.click('.pt-reset');
  await p.mouse.click(195, 40); await p.waitForTimeout(300);
  // Serie starten: läuft, steht oben in Serien und auf der Startseite; beenden zeigt die Abschlussseite
  await p.click('#series-resume'); await p.waitForTimeout(150);
  check('Serie läuft, Beenden steckt in den Einstellungen', (await raw('.ser-badge')) === 'Läuft' && !(await p.isVisible('#series-end')));
  await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(100);
  check('Serien: laufende Serie als Karte', (await raw('#series-live .t b')) === 'Südamerika 2026' && (await p.locator('#series-live .ser-stack .av').count()) > 0);
  await shot('42b-series-live');
  await p.click('#tab-home'); await p.waitForTimeout(150);
  check('Startseite zeigt die laufende Serie', await p.isVisible('#series-live'));
  await p.evaluate(() => document.querySelector('#series-live').scrollIntoView({ block: 'center' })); await shot('42b2-home-live');
  await p.click('#series-live'); await p.waitForTimeout(150);
  await p.click('#series-settings-open'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#series-end').scrollIntoView());
  await p.click('#series-end'); await p.waitForTimeout(250);
  check('Serie beendet: Siegerbild oben statt Banner, Sieger und Auszeichnungen', await p.isVisible('#series-champ-top svg') && !(await p.isVisible('.ser-champ-card .ser-trophy')) && (await raw('.ser-champ')).endsWith('die Serie') && (await raw('.ser-awards')).includes('Meiste Siege'));
  {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#series-send').then(() => p.click('#share-finale'))]);
    const f = dl && await dl.path(), size = f ? require('fs').statSync(f).size : 0;
    check('Abschlussbild als PNG', !!dl && /\.png$/.test(dl.suggestedFilename()) && size > 20000, (dl ? dl.suggestedFilename() : '-') + ' ' + size);
    await p.click('#series-send');
    check('Teilen: Abschlussbild und Datei', await p.isVisible('#share-finale') && await p.isVisible('#share-file'));
    await p.click('.scrim'); await p.waitForTimeout(150);
  }
  await shot('42c-series-done'); await p.evaluate(() => document.querySelector('.ser-awards').scrollIntoView({ block: 'center' })); await shot('42d-series-awards');
  await p.click('.ser-awards .award[data-award="siege"]'); await p.waitForTimeout(150);
  check('Serie: Auszeichnung zeigt die ersten fünf', (await p.locator('#award-top .award-rank').count()) >= 2 && (await p.locator('#award-top .award-rank').count()) <= 5);
  await p.click('.ser-awards .award[data-award="siege"]'); await p.waitForTimeout(100);
  check('Serie: Rangliste klappt wieder zu', !(await p.isVisible('#award-top')));
  check('Serie: Punkteverlauf mit allen Teilnehmern', (await p.locator('#series-race path.ln').count()) === (await p.locator('#series-people .ser-person').count()));
  await p.evaluate(() => document.querySelector('#series-race').scrollIntoView({ block: 'center' })); await shot('42e-series-race');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('42e-series-race-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const lnAll = await p.locator('#series-race svg.plot path.ln').count();
  await p.click('#series-race .race-p >> nth=0'); await p.waitForTimeout(150);
  check('Verlauf: Person ausblenden', (await p.locator('#series-race svg.plot path.ln').count()) === lnAll - 1 && (await p.getAttribute('#series-race .race-p >> nth=0', 'aria-pressed')) === 'false');
  await p.click('#series-race-open'); await p.waitForTimeout(250);
  check('Verlauf: groß geöffnet, ausgeblendete Person bleibt weg', await p.isVisible('#series-race-big') && (await p.locator('#series-race-big svg.plot path.ln').count()) === lnAll - 1);
  await shot('42f-series-race-big'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('42f-series-race-big-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#series-race-big .race-p >> nth=0'); await p.waitForTimeout(100);
  await p.click('#series-race-big .race-open'); await p.waitForTimeout(150);
  check('Verlauf: große Ansicht schließt, alle wieder sichtbar', !(await p.isVisible('#series-race-big')) && (await p.locator('#series-race svg.plot path.ln').count()) === lnAll);
  if (process.env.STORE) { await p.evaluate(() => { const f = document.querySelector('#series-fronts') || document.querySelector('.ser-awards'); f.scrollIntoView({ block: 'start' }); document.querySelector('#s-series .scroll').scrollBy(0, -40); }); await shot('store-6-serie'); }
  await enShot('6-series', async q => { await q.click('#tab-events'); await q.click('.series-row'); await q.waitForTimeout(300); await q.evaluate(() => { const f = document.querySelector('#series-fronts') || document.querySelector('.ser-awards'); f.scrollIntoView({ block: 'start' }); document.querySelector('#s-series .scroll').scrollBy(0, -40); }); }); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('42d-series-awards-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.querySelector('#s-series .scroll').scrollTo(0, 0); });
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('42c-series-done-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(100);
  check('zurück auf die Startseite, von der die Serie geöffnet wurde', await p.isVisible('#s-home') && !(await p.isVisible('#series-live')));
  await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.waitForTimeout(200);
  check('Detail zeigt die Serie', (await text('.bsheet .ser-chips .fchip[aria-pressed="true"]')) === 'Südamerika 2026');
  await p.click('.bsheet .ser-chips .fchip >> nth=0'); await p.waitForTimeout(100);
  check('Partie aus der Serie gelöst', (await text('.bsheet .ser-chips .fchip[aria-pressed="true"]')) === 'Keine');
  await p.mouse.click(30, 40);
  // Direktvergleich mit mehreren Partien, Revanche
  await p.click('#tab-people'); await p.click('.person-row >> text=Anna'); await p.waitForTimeout(200);
  await shot('45-profile'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('45-profile-light');
  check('Profil: Kreis der Spiele und Form der letzten Partien', await p.isVisible('#pf-pie svg') && (await p.locator('#pf-form .pt').count()) >= 2);
  await p.evaluate(() => document.querySelector('#pf-top').scrollIntoView()); await shot('45b-profile-light');
  check('Profil: Klasse unter dem Namen', (await raw('#pf-class b')).length > 0 && /^\d+ Punkte?$/.test(await raw('#pf-class small')));
  check('Profil: Auszeichnungen nur oben rechts', await p.isVisible('#pf-awards') && !(await p.isVisible('#pf-medals')));
  await p.click('#pf-awards'); await p.waitForTimeout(250);
  {
    const got = await p.locator('#medal-sheet .md-step:not(.off)').count() + await p.locator('#medal-sheet .md-coin.special').count();
    if (got) {
      check('Auszeichnungen: oben nur erreichte, offene zugeklappt', (await p.locator('#medal-sheet .md-step.off').count()) === 0 && (await p.getAttribute('#medal-more', 'aria-expanded')) === 'false');
      await shot('45d-medal-sheet-light');
      await p.click('#medal-more'); await p.waitForTimeout(200);
    } else check('Auszeichnungen: ohne erreichte gleich alle offenen, Satz nur oben', !(await p.isVisible('#medal-more')) && !(await p.locator('#medal-sheet >> text=Noch keine Auszeichnung').count()));
    check('Auszeichnungen: offene mit Stufen und Pech', (await p.locator('#medal-sheet .md-step.off').count()) >= 5 && (await p.locator('#medal-sheet .md-gh').count()) >= 1);
    await shot('45e-medal-sheet-open-light');
  }
  const gotStep = p.locator('#medal-sheet .md-game');
  if (await gotStep.count()) { await gotStep.first().click(); await p.waitForTimeout(250); check('Stufe öffnet die Partie', await p.isVisible('.bsheet') && !(await p.isVisible('#medal-sheet'))); await p.mouse.click(30, 40); await p.waitForTimeout(150); }
  else await p.mouse.click(30, 40);
  await p.waitForTimeout(150);
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  if (await p.isVisible('#rv-swap')) { check('Profil: Rivale mit Vergleichen und Wechseln', await p.isVisible('#rv-compare') && (await raw('#pf-rival .eyebrow')) === 'Rivale' && (await raw('#rv-swap')) === 'Wechseln'); await p.click('#rv-swap'); }
  await p.click('.vs-p >> text=Ben'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('#pf-rival').scrollIntoView()); await shot('46-duel');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('46-duel-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  check('Duell: Leistung als erste Zeile', (await raw('.duel-row .eyebrow >> nth=0')) === 'Leistung');
  check('Duell: mehrere Spiele als eigene Zeilen', (await p.locator('.duel-row').count()) >= 4, String(await p.locator('.duel-row').count()));
  await p.click('#duel-rate'); await p.waitForTimeout(100);
  check('Duell: Quote in Prozent', (await raw('.duel-row .eyebrow >> nth=1')) === 'Siegquote' && (await text('.duel-row >> nth=1')).includes('%'));
  await p.evaluate(() => document.querySelector('.duel').scrollIntoView()); await shot('47-duel-rate');
  await p.click('.rematch >> nth=0'); await p.waitForTimeout(200);
  check('Revanche öffnet die Spielerauswahl mit denselben Spielern', await p.isVisible('#start-btn') && (await raw('#start-btn')).includes('3'));
  await p.goto(URL); await p.waitForSelector('.wordmark');

  // Eigenes Spiel bearbeiten und löschen
  const accOf = () => p.evaluate(() => document.querySelector('#s-setup .rule-card').style.getPropertyValue('--acc'));
  await p.click('#my-games .row[data-own] >> nth=1'); const acc0 = await accOf(); await p.click('#tpl-edit'); await shot('43-own-game');
  await p.fill('#setup-name', 'Umbenannt'); await p.click(`.look-c:not([style*="${acc0}"]) >> nth=0`); await p.click('#s-setup .chip >> text=Wellen');
  await p.click('#setup-save'); await p.waitForTimeout(200);
  const acc1 = await accOf();
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('#my-games .row[data-own] >> text=Umbenannt'); await p.waitForTimeout(200);
  check('Aussehen eines eigenen Spiels geändert und nach Neuladen noch da', acc1 !== acc0 && (await accOf()) === acc1, acc0 + ' ' + acc1);
  await p.click('#tpl-edit'); await p.click('#setup-save'); await p.waitForTimeout(200);
  check('eigenes Spiel umbenannt, zurück auf seiner Seite', (await text('.toast')) === 'Gespeichert' && await p.isVisible('#tpl-edit'));
  await shot('43b-own-game-saved');
  await p.click('#tpl-delete'); await p.click('#tpl-delete-yes'); await p.waitForTimeout(200);
  check('eigenes Spiel gelöscht', (await p.locator('#my-games .row[data-own]').count()) === 1 && !(await text('#my-games')).includes('Umbenannt'));
  // Spielsuche: hinter dem Lupen-Knopf
  check('Suche erst nach Antippen der Lupe', !(await p.isVisible('#game-search')));
  await p.click('#open-search'); await p.fill('#game-search', 'romm'); await p.waitForTimeout(100);
  check('Suche findet Rommé', (await p.locator('#search-results .row.tpl').count()) === 1 && (await text('#search-results')).includes('Rommé'));
  await p.fill('#game-search', 'xyz');
  check('Suche ohne Treffer', (await text('#search-results')).includes('Keine Treffer'));
  await p.fill('#game-search', 'schnelles spiel vom');
  check('Suche findet eigene Spiele', (await p.locator('#search-results .row[data-own]').count()) === 1);
  await shot('45b-search');
  await p.click('#open-search'); await p.waitForTimeout(100);
  check('Suche wieder zu, Kacheln da', !(await p.isVisible('#game-search')) && await p.isVisible('#game-tiles'));
  // Festes Spiel als eigenes Spiel anpassen
  await p.click('[data-game="romme"]'); await p.click('#customize'); await p.waitForTimeout(200);
  check('Anpassen öffnet die Bearbeitung der Kopie', (await p.inputValue('#setup-name')) === 'Rommé eigen' && (await text('.toast')) === 'Als eigenes Spiel gespeichert');
  await p.fill('#setup-name', 'Rommé Hausregel'); await p.click('#setup-save'); await p.waitForTimeout(200);
  check('Kopie behält Bild und Regeln des Originals', (await text('#s-setup .rule-points')).includes('Handkarten'));
  await shot('45c-copy');
  await p.click('#s-setup [aria-label="Zurück"]'); await p.waitForTimeout(150);
  check('zurück zur Seite des Originals', await p.isVisible('#s-gamepage'));
  await p.click('#s-gamepage [aria-label="Zurück"]'); await p.waitForTimeout(150);
  check('Kopie steht bei den Kartenspielen, Original unverändert', (await raw('[data-panel="karten"]')).includes('Rommé Hausregel') && (await raw('[data-game="romme"]')).includes('Rommé'));
  check('Kopie steht auch unter Eigene Spiele', (await raw('#my-games')).includes('Rommé Hausregel'));
  await p.click('.row[data-own] >> text=Rommé Hausregel'); await p.click('#tpl-delete'); await p.click('#tpl-delete-yes'); await p.waitForTimeout(200);

  // Kniffel anpassen: Kategorien, Punkte und Bonus im eigenen Zettel
  await p.click('[data-game="kniffel"]'); await p.click('#customize'); await p.waitForTimeout(200);
  check('Kniffel anpassen zeigt die Kategorien statt Schnelltasten', await p.isVisible('#cat-editor') && (await p.locator('#cat-editor .ce-row').count()) === 13 && !(await p.isVisible('#own-step')));
  await p.click('.ce-row >> text=Full House'); await p.click('.ce-item.open .ce-kind >> text=Fest');
  await p.fill('.ce-item.open .ce-num input', '35');
  check('Kniffel anpassen: Punkte einer Kategorie änderbar', (await text('.ce-item.open .ce-row small')) === '35');
  await shot('45d-kniffel-edit');
  await p.click('.ce-item.open .ce-del');
  await p.fill('#ce-new', 'Doppel-Kniffel'); await p.click('#cat-editor .add-row button'); await p.waitForTimeout(100);
  await p.fill('.ce-item.open .ce-num input', '100');
  await p.click('.ce-row >> text=Chance'); await p.click('.ce-item.open .ce-kind >> text=Frei');
  await p.fill('#ce-bonus-value', '50');
  check('Kniffel anpassen: Regeln zeigen die neuen Kategorien', (await text('#setup-rules')).includes('Doppel-Kniffel') && !(await text('#setup-rules')).includes('Full House') && (await text('#setup-rules')).includes('50 Punkte ab 63'));
  await shot('45e-kniffel-edit');
  await p.click('#setup-save'); await p.waitForTimeout(200);
  await p.click('#quick-start').catch(async () => { await p.click('#setup-next'); await p.click('#start-btn'); }); await p.waitForTimeout(300);
  if (!(await p.isVisible('#s-game'))) { await p.click('#start-btn'); await p.waitForTimeout(300); }
  check('Eigenes Kniffel spielt im Kniffel-Zettel mit den neuen Kategorien', (await text('tbody')).includes('Doppel-Kniffel') && !(await text('tbody')).includes('Full House'));
  await shot('45f-kniffel-own');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('.row[data-own] >> text=Kniffel eigen'); await p.click('#tpl-delete'); await p.click('#tpl-delete-yes'); await p.waitForTimeout(200);

  // Qwixx: Kreuze je Farbe und Fehlwürfe, Punkte rechnet die App (Beispiel aus der Anleitung: 70)
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('[data-game="qwixx"]'); await p.waitForTimeout(200);
  check('Qwixx: Spielseite mit Regeln', (await raw('#s-gamepage .rule-points')).includes('zwölf Kreuze bringen 78'));
  check('Qwixx: ganzer Zettel ist Standard', (await p.getAttribute('#qx-full', 'aria-pressed')) === 'true');
  await p.click('#qx-end');
  if (await p.isVisible('#quick-start')) await p.click('#quick-start'); else { await p.click('#to-players'); await p.click('#start-btn'); }
  await p.waitForTimeout(300);
  const qxFirst = await p.getAttribute('.res-row >> nth=0', 'data-player');
  await p.click('.res-row >> nth=0'); await p.waitForTimeout(200);
  const qxPlus = async (k, n) => { for (let i = 0; i < n; i++) await p.click(`.xs-row[data-row="${k}"] [aria-label$="mehr"]`); };
  await qxPlus('rot', 4); await qxPlus('gelb', 3); await qxPlus('gruen', 7); await qxPlus('blau', 8); await qxPlus('fehl', 2);
  check('Qwixx: 4, 3, 7, 8 Kreuze und zwei Fehlwürfe ergeben 70', (await text('#xsheet .pad-display')) === '70' && (await text('.xs-row[data-row="fehl"] .xs-pts')) === '−10', await text('#xsheet .pad-display'));
  await qxPlus('fehl', 2);
  check('Qwixx: höchstens vier Fehlwürfe', (await p.inputValue('.xs-row[data-row="fehl"] .xs-n')) === '4' && await p.isDisabled('.xs-row[data-row="fehl"] [aria-label$="mehr"]'));
  await shot('50-qwixx-sheet');
  for (let k = 0; k < 8 && await p.isVisible('#xsheet'); k++) { if (!(await p.isDisabled('#xsheet-next'))) { await p.click('#xsheet-next'); continue; } await qxPlus('blau', 2); }
  await p.waitForTimeout(200);
  check('Qwixx: alle eingetragen, Auswerten frei', !(await p.isVisible('#xsheet')) && !(await p.isDisabled('#evaluate')));
  check('Qwixx: Ergebnis in der Liste', (await raw(`.res-row[data-player="${qxFirst}"]`)).includes('60'), await raw('.res-list'));
  await p.click('#evaluate'); await p.click('.bsheet .pad-actions .primary'); await p.waitForTimeout(300);
  check('Qwixx: Partie gespeichert', (await text('.toast')) === 'Partie gespeichert');

  // Qwixx nur Endstand mit Punkten direkt: Minus und Löschen, zurück zu Kreuzen rechnet wieder
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('[data-game="qwixx"]'); await p.waitForTimeout(200);
  await p.click('#qx-end');
  if (await p.isVisible('#quick-start')) await p.click('#quick-start'); else { await p.click('#to-players'); await p.click('#start-btn'); }
  await p.waitForTimeout(300);
  await p.click('.res-row >> nth=0'); await p.waitForTimeout(200);
  await p.click('#xs-points');
  for (const k of ['1', '2', '3', 'Löschen', 'Minus']) await p.click(`.xs-keys [aria-label="${k}"]`);
  check('Qwixx: Punkte direkt mit Minus', (await text('#xsheet .pad-display')) === '−12', await text('#xsheet .pad-display'));
  await p.click('#xs-crosses');
  check('Qwixx: zurück zu Kreuzen rechnet aus den Kreuzen', (await text('#xsheet .pad-display')) !== '−12', await text('#xsheet .pad-display'));
  await p.click('#xs-points'); await p.click('.xs-keys [aria-label="5"]');
  await p.click('#xsheet-next'); await p.waitForTimeout(200);
  if (await p.isVisible('#xsheet')) { await p.click('#xsheet [aria-label="Schließen"]'); await p.waitForTimeout(300); }
  check('Qwixx: direkte Punkte in der Liste', (await raw('.res-list')).includes('5'), await raw('.res-list'));
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark');

  // Eigene Endwertung erstellen
  await p.click('#new-own'); await p.click('#mode-result'); await p.fill('#setup-name', 'Azul'); await p.click('#unit-place');
  check('Endwertung: ohne Spielende und Zählschritte, Gewinner nicht wählbar', !(await p.isVisible('#setup-end')) && !(await p.isVisible('.step-chips')) && !(await raw('#s-setup')).includes('Wer gewinnt'));
  await p.fill('#note-name', 'Reihen'); await p.press('#note-name', 'Enter'); await shot('44b-own-result-edit');
  await p.click('#setup-save'); await p.waitForTimeout(200);
  check('Endwertung gespeichert mit Regeln', (await text('#s-setup .rule-points')).includes('Platz am Ende') && (await text('#s-setup .rule-points')).includes('Reihen'));
  await shot('44c-own-result');
  await p.click('#s-setup [aria-label="Zurück"]');
  check('Eigene Endwertung steht bei den eigenen Spielen', (await raw('#my-games')).includes('Azul'));
  await p.click('.row[data-own] >> text=Azul'); await p.click('#quick-start');
  check('Partie ohne Untertitel', (await p.locator('#s-game .top .sub').count()) === 0);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);

  // Partie im Verlauf löschen
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('#tab-history');
  const nHist = await p.locator('.hist-row').count();
  await p.click('.hist-row >> nth=0'); await p.click('#hist-delete'); await p.click('#hist-delete-yes'); await p.waitForTimeout(300);
  check('Partie aus dem Verlauf gelöscht', (await p.locator('.hist-row').count()) === nHist - 1);
  await p.reload(); await p.waitForSelector('.wordmark'); await p.click('#tab-history');
  check('bleibt nach Neuladen gelöscht', (await p.locator('.hist-row').count()) === nHist - 1);
  // Papierkorb: zurückholen; Auswahl: mehrere auf einmal löschen
  check('Papierkorb mit der gelöschten Partie', await p.waitForSelector('#hist-trash', { timeout: 4000 }).then(() => true, () => false));
  await p.click('#hist-trash'); await p.click('#trash-list .restore >> nth=0'); await p.waitForTimeout(400);
  check('Partie zurückgeholt', (await p.locator('#s-history .hist-row:not(.gone)').count()) === nHist);
  await p.click('#hist-select'); await p.click('.hist-row >> nth=0'); await p.click('.hist-row >> nth=1');
  check('Auswahl zählt mit', (await text('#hist-del-sel')).includes('2'));
  await p.click('#hist-del-sel'); await p.waitForTimeout(400);
  check('zwei Partien auf einmal gelöscht', (await p.locator('#s-history .hist-row:not(.gone)').count()) === nHist - 2);
  await p.click('#hist-trash'); await p.click('#trash-list .restore >> nth=0'); await p.waitForTimeout(300); await p.click('#trash-list .restore >> nth=0'); await p.waitForTimeout(400);
  check('beide zurückgeholt', (await p.locator('#s-history .hist-row:not(.gone)').count()) === nHist);
  if (await p.isVisible('#hist-filter')) {
    const k = await p.getAttribute('#hist-filter .fchip[data-key] >> nth=0', 'data-key');
    await p.click(`#hist-filter .fchip[data-key="${k}"]`); await p.waitForTimeout(150);
    const rows = await p.locator('#s-history .hist-row:not(.gone)').count();
    check('Filter nach Spiel', rows > 0 && rows <= nHist);
    await p.click(`#hist-filter .fchip[data-key="${k}"]`);
  }
  await p.click('#tab-home');

  // Titelseite des Abends: aus dem Verlauf, drei Seiten
  await p.click('#tab-home');
  check('keine Schlagzeile auf der Startseite', !(await p.isVisible('#front-teaser')));
  await p.click('#tab-history');
  // Abende mit Serienpartien stehen bei der Serie, alle anderen im Verlauf
  if (await p.isVisible('#front-strip')) {
    check('Titelseiten im Verlauf', (await p.locator('#front-strip .front-mini').count()) >= 1);
    await p.click('#front-strip .front-mini');
  } else {
    await p.click('#tab-events'); await p.click('.series-row'); await p.waitForTimeout(200); await p.click('#series-fronts-head');
    check('Titelseiten des Abends bei der Serie', (await p.locator('#series-fronts .front-thumb').count()) >= 1);
    await p.click('#series-fronts .front-thumb');
  }
  check('Titelseite offen als Bild', await p.isVisible('#front-page svg'));
  for (const v of ['sport', 'poster', 'zeitung']) { await p.click(`[data-variant=${v}]`); check(`Seite ${v}`, (await p.getAttribute(`[data-variant=${v}]`, 'aria-pressed')) === 'true' && await p.isVisible('#front-page svg')); }
  const head = await p.textContent('#front-page svg');
  check('Titelseite ohne Sternchen und Platzhalter', !/[*{}]|undefined|NaN/.test(head), head);
  await shot('front-page');
  await enShot('5-front-page', async q => {
    if (await q.isVisible('#front-strip')) await q.click('#front-strip .front-mini');
    else { await q.click('#tab-events'); await q.click('.series-row'); await q.waitForTimeout(200); await q.click('#series-fronts-head'); await q.click('#series-fronts .front-thumb'); }
    await q.waitForTimeout(300); await q.click('[data-variant=zeitung]');
  });
  await p.click('.front-top .icon-btn');
  await p.goto(URL); await p.waitForSelector('.wordmark');

  // Einstellungen auf der Startseite: Darstellung, Sprache, Sicherung
  await p.click('#open-settings'); await p.waitForTimeout(200);
  check('Einstellungen: Darstellung, Sprache und Daten', await p.isVisible('#settings #theme-seg') && await p.isVisible('#settings #lang-seg') && await p.isVisible('#settings #backup-save'));
  await p.click('#theme-light'); await p.waitForTimeout(100);
  check('Einstellungen: Hell gewählt', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'light');
  await shot('48a-settings');
  await p.click('#theme-dark'); await p.waitForTimeout(100);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#backup-save')]);
  check('Sicherung als Datei', dl.suggestedFilename().startsWith('oina-no-') && (await text('#backup-save small')).startsWith('Zuletzt am'));
  await p.setInputFiles('#backup-file', await dl.path()); await p.waitForTimeout(500);
  check('Sicherung einlesen ohne Doppelte', (await text('.toast')) === 'Nichts Neues in der Sicherung', await text('.toast'));
  await p.setInputFiles('#backup-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForTimeout(400);
  check('falsche Datei wird abgelehnt', (await text('.toast')) === 'Diese Datei ist keine Sicherung');
  await shot('48-people-backup');
  await p.click('.scrim', { position: { x: 20, y: 20 } }); await p.waitForTimeout(200);
  {
  // Partie senden und auf einem anderen Gerät empfangen (simuliert: neue IDs, eine neue Person)
  await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.waitForTimeout(200);
  const [sent] = await Promise.all([p.waitForEvent('download'), p.click('#hist-send')]);
  const pk = JSON.parse(require('fs').readFileSync(await sent.path(), 'utf8'));
  check('Partie senden als Datei', sent.suggestedFilename().endsWith('.oinano') && pk.app === 'oinano' && pk.tables.games.length === 1 && !pk.tables.players.some(x => x.photo), sent.suggestedFilename());
  await p.mouse.click(30, 40); await p.waitForTimeout(150);
  const other = JSON.parse(JSON.stringify(pk).replace(new RegExp(pk.tables.games[0].id, 'g'), 'fremd-partie-1'));
  const first = other.tables.players[0], oldId = first.id, nameFirst = first.name;
  const swap = JSON.parse(JSON.stringify(other).split(`"${oldId}"`).join('"fremd-spieler-1"'));
  const last = swap.tables.players[swap.tables.players.length - 1], lastId = last.id;
  const fresh = JSON.parse(JSON.stringify(swap).split(`"${lastId}"`).join('"fremd-dora"'));
  fresh.tables.players.find(x => x.id === 'fremd-dora').name = 'Zora';
  const buf = Buffer.from(JSON.stringify(fresh));
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('#open-settings'); await p.waitForTimeout(200);
  await p.setInputFiles('#backup-file', { name: 'x.oinano', mimeType: 'application/json', buffer: buf }); await p.waitForTimeout(400);
  const pick = async nm => p.locator(`#incoming select[aria-label="${nm}"]`).inputValue();
  check('Empfangen: Vorschau mit Titel und neuer Partie', await p.isVisible('#incoming') && (await raw('#in-title')) === pk.title && (await raw('#in-what')) === '1 neue Partie', await raw('#in-what'));
  check('Empfangen: gleicher Name vorgewählt, Unbekannte neu', (await pick(nameFirst)) !== '' && (await pick('Zora')) === '', `${await pick(nameFirst)} ${await pick('Zora')}`);
  await shot('48b-incoming');
  await p.click('#in-take'); await p.waitForTimeout(500);
  check('Empfangen: übernommen', (await text('.toast')) === '1 Partie übernommen' && !(await p.isVisible('#incoming')), await text('.toast'));
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('#open-settings'); await p.waitForTimeout(200);
  await p.setInputFiles('#backup-file', { name: 'x.oinano', mimeType: 'application/json', buffer: buf }); await p.waitForTimeout(400);
  check('Nachschicken: nichts doppelt, Zuordnung gemerkt', (await raw('#in-what')) === 'Nichts Neues dabei' && (await pick('Zora')) !== '' && (await pick(nameFirst)) !== '', await raw('#in-what'));
  await p.click('#in-drop'); await p.waitForTimeout(200);
  await p.click('.scrim', { position: { x: 20, y: 20 } }); await p.waitForTimeout(200);
  // Plus im Verlauf liest dieselbe Datei ein
  await p.click('#tab-history'); await p.waitForTimeout(200);
  check('Verlauf: Plus zum Einlesen', await p.isVisible('#hist-import'));
  await p.setInputFiles('#hist-file', { name: 'x.oinano', mimeType: 'application/json', buffer: buf }); await p.waitForTimeout(400);
  check('Verlauf: Plus öffnet die Vorschau', await p.isVisible('#incoming') && (await raw('#in-what')) === 'Nichts Neues dabei');
  await shot('30b-history-import');
  await p.click('#in-drop'); await p.waitForTimeout(200);
  // Empfangen auf Englisch: dieselbe Datei mit einer weiteren Partie
  const en = JSON.parse(JSON.stringify(fresh).split('"fremd-partie-1"').join('"fremd-partie-2"'));
  const q = await c.newPage(); await q.addInitScript(() => localStorage.setItem('pz:lang', 'en'));
  await q.goto(URL); await q.waitForSelector('.wordmark'); await q.click('#open-settings'); await q.waitForTimeout(200);
  await q.setInputFiles('#backup-file', { name: 'x.oinano', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(en)) }); await q.waitForTimeout(400);
  check('Empfangen auf Englisch: Vorschau und Zuordnung', (await q.textContent('#in-what')) === '1 new game' && (await q.textContent('#in-take')).trim() === 'Add'
    && (await q.locator('#incoming select[aria-label="Zora"]').inputValue()) !== '', await q.textContent('#in-what'));
  await q.click('#in-take'); await q.waitForTimeout(500);
  check('Empfangen auf Englisch: übernommen', ((await q.textContent('.toast')) || '').includes('1 game added'), await q.textContent('.toast'));
  await q.evaluate(() => localStorage.removeItem('pz:lang')); await q.close();
  await p.goto(URL); await p.waitForSelector('.wordmark');
  }
  await p.click('#tab-people'); await p.waitForTimeout(150);
  check('Spieler-Reiter ohne Sprache und Sicherung', !(await p.isVisible('#lang-seg')) && !(await p.isVisible('#backup-save')));
  check('Dein Profil: noch niemand', (await text('#me-card')).includes('Noch niemand ausgewählt'));
  const nPeople = await p.locator('.person-row').count();
  // Bearbeiten: Name, Foto, Farbe, Das bin ich
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: 80, height: 60 } });
  await p.click('.person-row >> text=Clara'); await p.click('#pf-edit'); await p.waitForTimeout(200);
  check('Bearbeiten-Seite offen', await p.isVisible('#s-player-edit') && (await p.inputValue('#pe-name')) === 'Clara');
  await p.fill('#pe-name', 'Clara M'); await p.press('#pe-name', 'Enter');
  await p.setInputFiles('#pe-file', { name: 'f.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(500);
  check('Profilbild: Ausschnitt rund', await p.isVisible('#photo-crop .crop-ring'));
  await shot('49b-avatar-crop');
  await p.click('#crop-take'); await p.waitForTimeout(500);
  check('Foto gesetzt', await p.isVisible('#s-player-edit .av.photo') && (await text('#pe-photo')) === 'Foto ändern');
  await p.click('#pe-photo-crop'); await p.waitForTimeout(300);
  check('Profilbild: Ausschnitt später änderbar', await p.isVisible('#photo-crop .crop-frame img'));
  await p.click('#photo-crop .secondary'); await p.waitForTimeout(200);
  await p.click('.pe-colors button >> nth=5'); await p.waitForTimeout(100);
  check('Farbe gewählt', (await p.getAttribute('.pe-colors button >> nth=5', 'aria-checked')) === 'true');
  await p.check('#pe-self'); await p.waitForTimeout(100);
  await shot('49-player-edit'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('49-player-edit-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(150);
  check('zurück ins Profil: Dein Profil mit neuem Namen', (await text('#s-profile .top h2')) === 'Dein Profil' && (await text('#pf-name')) === 'Clara M');
  await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(150);
  check('Spieler umbenannt und oben als Dein Profil', (await text('#me-card')).includes('Clara M') && (await p.locator('.person-row').count()) === nPeople - 1 && await p.isVisible('#me-card .av.photo'));
  await shot('50-people-me'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('50-people-me-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  // Spieler löschen: weg aus der Liste, Name bleibt im Verlauf
  await p.click('#me-card'); await p.click('#pf-edit'); await p.click('#player-delete'); await p.click('#player-delete-yes'); await p.waitForTimeout(300);
  check('Spieler gelöscht', (await p.locator('.person-row').count()) === nPeople - 1 && !(await text('#s-people')).includes('Clara M') && (await text('#me-card')).includes('Dein Profil'));
  // Wer bist du?
  await p.click('#me-card'); await p.waitForTimeout(200);
  check('Auswahl Wer bist du', await p.isVisible('#whoami') && (await p.locator('#whoami .person-row').count()) === nPeople - 1);
  await shot('51-whoami');
  await p.click('#whoami .person-row >> nth=0'); await p.waitForTimeout(200);
  check('ausgewählt: oben als Dein Profil', !(await p.isVisible('#whoami')) && (await p.locator('.person-row').count()) === nPeople - 2);
  await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.waitForTimeout(200);
  check('Name bleibt im Verlauf', (await text('.bsheet .podium')).includes('Clara M'));
  await p.mouse.click(30, 40); await p.click('#tab-people');
  // Zusammenführen: der erste Spieler, für den es geht, geht in einem anderen auf
  {
    const before = await p.locator('.person-row').count(); let merged = false;
    for (let i = 0; i < before && !merged; i++) {
      await p.click(`#s-people .person-row >> nth=${i}`); await p.click('#pf-edit'); await p.waitForTimeout(150);
      if (await p.isVisible('#pe-merge')) {
        const name = await p.inputValue('#pe-name');
        await p.click('#pe-merge'); await p.waitForTimeout(150);
        check('Zusammenführen: Auswahl ohne den Spieler selbst', await p.isVisible('#merge') && !(await text('#merge .merge-list')).includes(name) && await p.isDisabled('#merge-go'));
        await p.click('#merge .person-row >> nth=0'); await p.waitForTimeout(100);
        check('Zusammenführen: Hinweis, wohin die Partien gehen', (await text('#merge .transfer-note')).includes('zählen dann für'));
        await shot('51b-merge');
        await p.click('#merge-go'); await p.waitForTimeout(500);
        check('Zusammenführen: Profil des Bleibenden, Toast', await p.isVisible('#s-profile') && ((await p.textContent('.toast')) || '').includes('gehört jetzt zu'), await p.textContent('.toast'));
        await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(150);
        if (!(await p.isVisible('#s-people'))) { await p.click('#tab-people'); await p.waitForTimeout(150); }
        check('Zusammenführen: einer weniger in der Liste', (await p.locator('.person-row').count()) === before - 1 && !(await text('#s-people')).includes(name));
        merged = true;
      } else { await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(100); await p.click('[aria-label="Zurück"]'); await p.waitForTimeout(100); }
    }
    check('Zusammenführen: ausprobiert', merged);
  }
  await p.click('#tab-home');

  await p.click('#my-games .row[data-own] >> nth=0'); await p.click('#quick-start');

  // Standard ohne Spielerseiten: Eingabe direkt im Zettel, Spieler für Spieler
  await p.evaluate(() => localStorage.setItem('pz:pages', '0'));
  await p.goto(URL); await p.waitForSelector('.wordmark');
  if (await p.isVisible('.resume')) { await p.click('.resume >> nth=0'); await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300); }
  await p.click('#new-free'); await p.waitForTimeout(200); await p.click('#setup-next'); await p.waitForTimeout(200);
  if (!(await p.locator('#s-players .order-row').count())) for (const n of ['Anna', 'Ben']) await p.click(`#s-players .chip >> text="${n}"`);
  await p.click('#start-btn'); await p.waitForTimeout(300);
  check('Zettel: keine Spielerseiten', (await p.locator('.pp-tab').count()) === 0);
  await p.click('.dock .primary'); await p.waitForTimeout(300);
  const padWho = async () => (await text('#pad .pad-head .who b'));
  check('Zettel: Ziffernblock im Überblick', await p.isVisible('#pad') && (await p.locator('.pp-page.gutter').count()) === 0);
  const first = await padWho();
  await p.click('#pad .key >> text="7"'); await p.click('#pad .primary'); await p.waitForTimeout(150);
  check('Zettel: weiter zum Nächsten', (await padWho()) !== first, await padWho());
  await shot('53a-sheet-entry');
  await p.click('#pad [aria-label="Ziffernblock schließen"]');
  await p.click('#s-game [aria-label="Menü"]'); await p.waitForTimeout(200);
  check('Menü: Spielerseiten aus', (await text('#toggle-pages')).includes('Aus'));
  await p.click('#toggle-pages'); await p.waitForTimeout(250);
  check('Spielerseiten an: Reiter da', (await p.locator('.pp-tab').count()) > 1);
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.menu-list .warn'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem('pz:pages', '1'));

  // Spiel aus der kurzen Liste, sonst erst „Alle Spiele“
  const pickGame = async (scope, name) => {
    const g = p.locator(`${scope} .tn-game`, { hasText: name });
    if (!(await g.first().isVisible())) await p.click(`${scope} .tn-all`);
    await g.first().click();
  };
  // Neue Serie anlegen: Name, Spieler (fehlende werden angelegt), Art
  const newSeries = async (name, kind, names, snap) => {
    await p.click('#series-create'); await p.waitForTimeout(150);
    await p.fill('#series-name', name); await p.click(`#kind-${kind}`);
    for (const n of names) {
      const tile = p.locator('#s-new-series .pick-tile', { has: p.locator(`.nm:text-is("${n}")`) });
      if (await tile.count()) await tile.first().click();
      else { await p.fill('#ns-add-name', n); await p.click('#s-new-series .add-row button[type=submit]'); await p.waitForTimeout(80); }
    }
    if (snap) await shot(snap);
    await p.click('#series-start'); await p.waitForTimeout(300);
  };
  // Turnier mit Gruppenphase, danach löschen
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('#tab-events'); await p.waitForTimeout(200);
  await p.click('#series-create'); await p.waitForTimeout(150);
  check('Anlegen: Schaubild zur Serienart, Start erst mit Name', await p.isVisible('#kind-diagram svg') && await p.isDisabled('#series-start'));
  await p.click('#s-new-series .tpl-back'); await p.waitForTimeout(150);
  await newSeries('Gruppenturnier', 'turnier', ['Ana', 'Ben', 'Cem', 'Dora', 'Eli', 'Finn', 'Gil', 'Hanna'], '52a-kind-diagram');
  check('Turnier: Spielweise gleich nach dem Anlegen, ohne zweite Spielerwahl', await p.isVisible('#tn-plan') && !(await p.isVisible('#tn-plan .pick-tile')));
  await p.click('#tn-groups'); await p.waitForTimeout(150);
  await p.click('#tn-gduels'); await p.waitForTimeout(100);
  check('Gruppen: jeder gegen jeden ohne Partienzahl', !(await p.isVisible('#tn-ggames')));
  await p.click('#tn-gtable'); await p.waitForTimeout(100);
  // Von Hand einteilen: Startpunkt ist die Reihenfolge der Auswahl
  await p.click('#tn-arrange'); await p.waitForTimeout(200);
  check('Einteilen: Blatt mit allen Spielern', (await p.locator('.tn-arr-row').count()) === 8);
  await shot('52n-tn-arrange');
  await p.click('#tn-arrange-done'); await p.waitForTimeout(150);
  check('Schaubild zum Format', await p.isVisible('#tn-diagram svg'));
  check('Gruppen: zwei Gruppen vorgeschlagen', (await text('#tn-gcount')) === '2' && (await text('#tn-gadv')) === '2');
  await p.click('#tn-ggames ~ .pt-btn'); // 4 Partien
  await p.click('[aria-label="Partien je Gruppe weniger"]'); await p.click('[aria-label="Partien je Gruppe weniger"]'); // 2
  check('Gruppen: Vorschau mit Gruppe A und B', (await text('.tn-preview')).includes('Gruppe A') && (await text('.tn-preview')).includes('Gruppe B'));
  await shot('52b-tn-groups-setup'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('52g-tn-setup-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#tn-start'); await p.waitForTimeout(300);
  check('Gruppenphase im Baum', /Gruppenphase/i.test(await text('#tn-tree')) && (await p.locator('.tn-match.grp').count()) === 2);
  check('Gruppe zeigt Partie 1 von 2', (await text('.tn-match.grp >> nth=0')).includes('Partie 1 von 2'));
  // Aus dem Turnier gestartete Partie führt zurück ins Turnier
  await p.click('.tn-match.grp >> nth=0'); await p.click('#tn-match .tn-game >> nth=0'); await p.waitForTimeout(300);
  check('Turnier: Partie startet', await p.isVisible('#s-game'));
  await p.click('#s-game [aria-label="Zum Turnier"]'); await p.waitForTimeout(250);
  check('Turnier: Zurück führt ins Turnier', await p.isVisible('#s-series #tn-tree'));
  check('Turnier: laufende Partie mit Weiter', (await text('.tn-match.grp >> nth=0')).includes('Weiter'));
  await shot('52d-tn-running');
  await p.click('.tn-match.grp >> nth=0'); await p.waitForTimeout(250);
  check('Turnier: Weiter öffnet die Partie', await p.isVisible('#s-game'));
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.bsheet button.warn >> text=Partie verwerfen'); await p.click('.confirm-row .yes'); await p.waitForTimeout(250);
  check('Turnier: Verwerfen führt ins Turnier', await p.isVisible('#s-series #tn-tree'));
  // Gruppe A: Ana Cem Eli Gil; Gruppe B: Ben Dora Finn Hanna (von Hand gesetzt, reihum verteilt)
  await p.click('.tn-match.grp >> nth=0'); await p.click('#tn-match .chip >> text=Eli'); await p.click('#tn-match .chip >> text=Ana'); await p.click('#tn-set'); await p.waitForTimeout(200);
  await p.click('.tn-match.grp >> nth=1'); await p.click('#tn-match .chip >> text=Ben'); await p.click('#tn-match .chip >> text=Finn'); await p.click('#tn-set'); await p.waitForTimeout(200);
  const ko1 = await p.evaluate(() => { const r = [...document.querySelectorAll('.tn-round')][1]; return r.querySelector('.eyebrow').textContent + ': ' + [...r.querySelectorAll('.tn-match')].map(m => [...m.querySelectorAll('.nm')].map(n => n.textContent).join(' ')).join(', '); });
  check('K.-o. über Kreuz: A1 gegen B2, B1 gegen A2', ko1 === 'Halbfinale: Eli Finn, Ben Ana', ko1);
  await shot('52c-tn-groups-tree');
  // Halbfinale und Finale von Hand, dann Endstand
  const byHand = async (i, who) => { await p.click(`.tn-round >> nth=${i[0]} >> .tn-match >> nth=${i[1]}`); await p.click(`#tn-match .chip >> text=${who}`); await p.click('#tn-set'); await p.waitForTimeout(200); };
  await byHand([1, 0], 'Eli'); await byHand([1, 1], 'Ana'); await byHand([2, 0], 'Ana');
  const stand = await p.evaluate(() => [...document.querySelectorAll('#tn-standings .prow')].map(r => r.querySelector('.place').textContent + ' ' + r.querySelector('.nm').firstChild.textContent).join(', '));
  check('Turnier: Endstand', stand.startsWith('1 Ana, 2 Eli, 3 ') && stand.split(', ').length === 8, stand);
  await p.evaluate(() => document.querySelector('#tn-standings').scrollIntoView({ block: 'center' })); await shot('52e-tn-standings'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('52f-tn-standings-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#series-settings-open'); await p.waitForTimeout(250);
  check('Turnier: Standardspiel in den Einstellungen', await p.isVisible('#tn-default-games'));
  await p.click('#tn-default-games .tn-game >> nth=1'); await p.waitForTimeout(100);
  check('Turnier: Standardspiel gewählt', (await p.locator('#tn-default-games [aria-pressed=true]').count()) === 1);
  await p.mouse.click(195, 40); await p.waitForTimeout(250);
  // Löschen
  await p.click('#series-settings-open'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#series-delete').scrollIntoView());
  await p.click('#series-delete'); await p.click('#series-delete-yes'); await p.waitForTimeout(300);
  check('Turnier gelöscht', await p.isVisible('#s-events') && !(await text('#s-events')).includes('Gruppenturnier'));
  await p.reload(); await p.waitForSelector('.wordmark'); await p.click('#tab-events'); await p.waitForTimeout(200);
  check('bleibt nach Neuladen gelöscht', !(await text('#s-events')).includes('Gruppenturnier'));

  const lastSel = await p.evaluate(k => localStorage.getItem(k), 'pz:lastPlayers');
  // Gruppen jeder gegen jeden mit Arschloch als Spiel: das passt nicht zu zweit, also Spielauswahl; Duelle auch von Hand
  await newSeries('Duellgruppen', 'turnier', ['Ana', 'Ben', 'Cem', 'Dora', 'Eli', 'Finn']);
  await p.click('#tn-groups'); await p.waitForTimeout(100); await p.click('#tn-gduels'); await p.waitForTimeout(100);
  await pickGame('#tn-one-games', 'Arschloch'); await p.click('#tn-start'); await p.waitForTimeout(300);
  await p.click('.tn-match.grp >> nth=0'); await p.waitForTimeout(150);
  await p.click('#tn-pairs .tn-pair >> nth=0'); await p.waitForTimeout(100);
  check('Duellgruppe: Arschloch passt nicht zu zweit, andere Spiele zur Wahl', !(await p.isVisible('#tn-play-default')) && (await p.locator('#tn-match .tn-game').count()) > 0);
  check('Duellgruppe: Duell von Hand eintragen', await p.isVisible('#tn-pair-chips'));
  await shot('52o-tn-pair'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('52p-tn-pair-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#tn-pair-chips .chip >> nth=0'); await p.click('#tn-pair-set'); await p.waitForTimeout(200);
  check('Duellgruppe: Duell eingetragen', (await p.locator('#tn-pairs .tn-pair.done').count()) === 1 && /partie 2 von 3/i.test(await text('#tn-match .eyebrow')), await text('#tn-match .eyebrow'));
  await p.click('#tn-pairs .tn-pair >> nth=1'); await p.click('#tn-pair-chips .chip >> text=Unentschieden'); await p.click('#tn-pair-set'); await p.waitForTimeout(200);
  check('Duellgruppe: Unentschieden eingetragen', (await text('#tn-pairs')).includes('Unentschieden'));
  await p.click('#tn-pairs .tn-pair >> nth=2'); await pickGame('#tn-match', 'Monopoly'); await p.waitForTimeout(300);
  check('Duellgruppe: Partie aus der Gruppe startet', await p.isVisible('#s-game'));
  await p.click('.res-row >> nth=0'); await p.waitForTimeout(300); await p.click('#evaluate'); await p.waitForTimeout(200);
  await p.click('.bsheet .primary'); await p.waitForTimeout(400);
  await p.click('.tn-match.grp >> nth=0'); await p.waitForTimeout(150);
  check('Duellgruppe: gespielte Partie zählt', (await p.locator('#tn-pairs .tn-pair.done').count()) === 3);
  // Gespielte Partie löschen: Erinnerung nennt den Tisch im Turnier
  await p.click('#tn-pairs .tn-pair >> nth=2'); await p.waitForTimeout(250);
  await p.click('#hist-delete'); await p.waitForTimeout(100);
  check('Löschen: Erinnerung nennt Gruppe A', (await text('#tn-loss')).includes('Gruppe A'), await text('#tn-loss').catch(() => ''));
  await shot('52r-tn-delete-game');
  check('Löschen: Frage nach der Serie', await p.isVisible('#hist-q') && await p.isVisible('#hist-keep'));
  await p.click('#hist-cancel'); await p.waitForTimeout(100);
  // Andere Serie: erst nach Rückfrage, dann ist das Duell wieder offen
  await p.click('.bsheet .field button >> text=Keine'); await p.waitForTimeout(150);
  check('Verschieben: Erinnerung vor dem Wechsel', await p.isVisible('#hist-move-yes') && (await text('#tn-loss')).includes('Gruppe A'));
  await p.click('#hist-move-yes'); await p.waitForTimeout(250);
  await p.mouse.click(195, 40); await p.waitForTimeout(250);
  await p.click('.tn-match.grp >> nth=0'); await p.waitForTimeout(150);
  check('Verschieben: Duell wieder offen', (await p.locator('#tn-pairs .tn-pair.done').count()) === 2, String(await p.locator('#tn-pairs .tn-pair.done').count()));
  await p.mouse.click(195, 40); await p.waitForTimeout(250);
  // K.-o.-Tisch zu zweit mit Arschloch: Spielauswahl statt eines toten Knopfs
  await p.click('.tn-match.grp >> nth=0'); await p.click('#tn-win-chips .chip >> nth=0'); await p.click('#tn-win-chips .chip >> nth=1'); await p.click('#tn-set'); await p.waitForTimeout(200);
  await p.click('.tn-match.grp >> nth=1'); await p.click('#tn-win-chips .chip >> nth=0'); await p.click('#tn-win-chips .chip >> nth=1'); await p.click('#tn-set'); await p.waitForTimeout(200);
  await p.click('.tn-round >> nth=1 >> .tn-match >> nth=0'); await p.waitForTimeout(150);
  check('K.-o. zu zweit: Spiele zur Wahl', !(await p.isVisible('#tn-play-default')) && (await p.locator('#tn-match .tn-game').count()) > 0);
  await p.click('#tn-match .tn-game >> nth=0'); await p.waitForTimeout(300);
  check('K.-o. zu zweit: Partie startet', await p.isVisible('#s-game'));
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.bsheet button.warn >> text=Partie verwerfen'); await p.click('.confirm-row .yes'); await p.waitForTimeout(250);
  await p.click('#series-settings-open'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#series-delete').scrollIntoView());
  await p.click('#series-delete'); await p.click('#series-delete-yes'); await p.waitForTimeout(300);
  // Best of 3 ohne festes Spiel: erst Spielauswahl, dann das zuletzt gespielte als Knopf; Oina no am offenen Tisch zählt weiter
  await newSeries('Bestof', 'turnier', ['Ana', 'Ben']);
  await p.click('#tn-duel'); await p.click('#tn-bo-3'); await p.click('#tn-free'); await p.click('#tn-start'); await p.waitForTimeout(300);
  const bo = '.tn-round >> nth=0 >> .tn-match >> nth=0';
  const mono = async (winner, after) => { await p.locator('.res-row', { hasText: winner }).click(); await p.waitForTimeout(250); await p.click('#evaluate'); await p.waitForTimeout(250); await p.click(after); await p.waitForTimeout(400); };
  await p.click(bo); await p.waitForTimeout(150);
  check('Best of: ohne Partie alle Spiele zur Wahl', !(await p.isVisible('#tn-play-default')) && (await p.locator('#tn-match .tn-game').count()) > 0);
  await pickGame('#tn-match', 'Monopoly'); await p.waitForTimeout(300);
  await mono('Ana', '.bsheet .pad-actions .primary');
  await p.click(bo); await p.waitForTimeout(150);
  check('Best of: zuletzt gespieltes Spiel als Knopf', /^monopoly spielen$/i.test(await text('#tn-play-default')) && !(await p.isVisible('#tn-match .tn-game')));
  await shot('52s-tn-last-game');
  await p.click('#tn-play-default'); await p.waitForTimeout(300);
  await mono('Ben', '#oina-no');
  check('Best of: Oina no am offenen Tisch gehört zum Turnier', await p.isVisible('#s-game [aria-label="Zum Turnier"]'));
  await mono('Ana', '.bsheet .pad-actions .primary');
  check('Best of: dritte Partie entscheidet, Ana gewinnt', await p.isVisible('#tn-champ') && (await text('#tn-champ')).includes('Ana'), await text('#s-series').catch(() => ''));
  await p.click('#series-settings-open'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#series-delete').scrollIntoView());
  await p.click('#series-delete'); await p.click('#series-delete-yes'); await p.waitForTimeout(300);
  await p.evaluate(([k, v]) => { if (v) localStorage.setItem(k, v); }, ['pz:lastPlayers', lastSel]);   // zuletzt Gewählte wie vorher

  // Duelle mit allen Plätzen: Spiel um Platz 3
  await newSeries('Platzturnier', 'turnier', ['Ana', 'Ben', 'Cem', 'Dora']);
  await p.click('#tn-duel'); await p.click('#tn-places'); await p.waitForTimeout(100);
  await p.click('#tn-arrange'); await p.waitForTimeout(150); await p.click('#tn-arrange-done'); await p.waitForTimeout(150);
  check('Plätze: Schaubild mit Spiel um Platz 3', (await p.getAttribute('#tn-diagram svg', 'viewBox')) === '0 0 240 106');
  await p.click('#tn-start'); await p.waitForTimeout(300);
  const duel = async (ri, mi, who) => { await p.click(`.tn-round >> nth=${ri} >> .tn-match >> nth=${mi}`); await p.click(`#tn-match .chip >> text=${who}`); await p.click('#tn-set'); await p.waitForTimeout(200); };
  // Paarung ändern, solange die Tische offen sind: Ben und Dora tauschen und wieder zurück
  const swapP = async (ri, mi, from, to) => { await p.click(`.tn-round >> nth=${ri} >> .tn-match >> nth=${mi}`); await p.click('#tn-swap'); await p.click(`#tn-swap-from .chip >> text=${from}`); await p.click(`#tn-swap-to .chip >> text=${to}`); await p.waitForTimeout(200); };
  await p.click('.tn-round >> nth=0 >> .tn-match >> nth=0'); await p.click('#tn-swap'); await p.click('#tn-swap-from .chip >> text=Ben'); await shot('52k-tn-swap'); await p.click('#tn-swap-to .chip >> text=Dora'); await p.waitForTimeout(200);
  const pairs = async () => (await p.locator('.tn-round >> nth=0 >> .tn-match').allTextContents()).map(t => t.replace(/Spielen|Play/g, '').trim()).join(' | ');
  check('Tauschen: Ben und Dora wechseln den Tisch', (await pairs()) === 'AAnaDDora | CCemBBen', await pairs());
  await swapP(0, 0, 'Dora', 'Ben');
  check('Tauschen: zurück wie vorher', (await pairs()) === 'AAnaBBen | CCemDDora', await pairs());
  await duel(0, 0, 'Ana');
  await p.click('.tn-round >> nth=0 >> .tn-match >> nth=1'); await p.waitForTimeout(150);
  check('Tauschen: entschiedene Tische nicht mehr', !(await p.isVisible('#tn-swap')));
  await p.click('#tn-match .chip >> text=Dora'); await p.click('#tn-set'); await p.waitForTimeout(200);
  check('Plätze: Spiel um Platz 3 getrennt vom Hauptbaum', (await text('#tn-places .tn-pl-title')) === 'Spiel um Platz 3' && !(await text('.tn-round >> nth=1')).includes('Platz 3') && (await p.locator('.tn-round >> nth=1 >> .tn-match').count()) === 1);
  // Ergebnis ändern, solange Finale und Spiel um Platz 3 offen sind
  await p.click('.tn-round >> nth=0 >> .tn-match >> nth=0'); await p.waitForTimeout(150);
  await p.click('#tn-win-chips .chip >> text=Ben'); await p.click('#tn-correct'); await p.waitForTimeout(200);
  check('Ändern: Ben statt Ana im Finale, Ana spielt um Platz 3', (await text('.tn-round >> nth=1')).includes('Ben') && (await text('#tn-places')).includes('Ana'));
  await p.click('.tn-round >> nth=0 >> .tn-match >> nth=0'); await p.waitForTimeout(150);
  await p.click('#tn-win-chips .chip >> text=Ana'); await p.click('#tn-correct'); await p.waitForTimeout(200);
  check('Ändern: wieder Ana im Finale', (await text('.tn-round >> nth=1')).includes('Ana') && (await text('#tn-places')).includes('Ben'));
  // Finale mittig zwischen den Halbfinals
  const mid = await p.evaluate(() => { const c = r => { const x = r.getBoundingClientRect(); return x.top + x.height / 2; }; const [a, b] = document.querySelectorAll('.tn-round')[0].querySelectorAll('.tn-match'); const f = document.querySelectorAll('.tn-round')[1].querySelector('.tn-match'); return Math.abs(c(f) - (c(a) + c(b)) / 2); });
  check('Plätze: Finale zwischen den Halbfinals', mid < 3, mid);
  await p.evaluate(() => document.querySelector('#tn-tree').scrollIntoView({ block: 'start' }));
  await shot('52h-tn-third');
  await duel(1, 0, 'Dora');
  await p.click('#tn-places .tn-match'); await p.click('#tn-match .chip >> text=Ben'); await p.click('#tn-set'); await p.waitForTimeout(200);
  const stand2 = await p.evaluate(() => [...document.querySelectorAll('#tn-standings .prow')].map(r => r.querySelector('.place').textContent + ' ' + r.querySelector('.nm').firstChild.textContent).join(', '));
  check('Plätze: Endstand 1 bis 4', stand2 === '1 Dora, 2 Ana, 3 Ben, 4 Cem', stand2);
  await p.evaluate(() => document.querySelector('#tn-champ').scrollIntoView({ block: 'start' })); await p.waitForTimeout(3500); await shot('52l-tn-champ'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('52m-tn-champ-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  check('Turnier: Auszeichnungen ohne Spielstände aus dem Baum', !(await p.isVisible('.award.a-pech')) && await p.isVisible('.award.a-siege'));
  await p.click('#tn-standings .prow >> nth=0'); await p.waitForTimeout(300);
  check('Profil: Turnierleistung', await p.isVisible('#pf-tournaments') && (await text('#pf-tournaments')).includes('Platz 1 von'), await text('#pf-tournaments').catch(() => ''));
  await p.evaluate(() => document.querySelector('#pf-tournaments').scrollIntoView({ block: 'center' })); await shot('55a-profile-tournaments');
  await p.click('#s-profile [aria-label="Zurück"]'); await p.waitForTimeout(300);
  check('Profil: Zurück ins Turnier', await p.isVisible('#tn-standings'));
  // Zurücknehmen: das Halbfinale erst, wenn Finale und Spiel um Platz 3 zurückgenommen sind
  const tapMatch = async (ri, mi) => { await p.click(`.tn-round >> nth=${ri} >> .tn-match >> nth=${mi}`); await p.waitForTimeout(200); };
  const closeSheet = async () => { await p.mouse.click(195, 40); await p.waitForTimeout(200); };
  await tapMatch(0, 0); await p.click('#tn-reset'); await p.waitForTimeout(100);
  check('Zurücknehmen: Halbfinale fragt nach, weil Finale und Platz 3 mit wegfallen', await p.isVisible('#tn-reset-yes') && (await p.locator('#tn-loss .row').count()) === 2 && (await text('#tn-loss')).includes('Finale') && (await text('#tn-loss')).includes('Spiel um Platz 3'), await text('#tn-loss').catch(() => ''));
  await shot('52q-tn-reset-confirm');
  await p.click('#tn-match .confirm-row .no'); await closeSheet();
  await tapMatch(1, 0); await shot('52i-tn-reset'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('52j-tn-reset-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.click('#tn-reset'); await p.waitForTimeout(200);
  await tapMatch(1, 0);
  check('Zurücknehmen: Finale wieder offen', await p.isVisible('#tn-set') && !(await p.isVisible('#tn-standings')));
  await closeSheet();
  await tapMatch(0, 0); await p.click('#tn-reset'); await p.waitForTimeout(100); await p.click('#tn-reset-yes'); await p.waitForTimeout(200);
  await tapMatch(0, 0);
  check('Zurücknehmen: Halbfinale offen, Finale und Platz 3 verschwinden', await p.isVisible('#tn-set') && (await p.locator('.tn-round:not(.plan)').count()) === 1 && !(await p.isVisible('#tn-places .tn-match:not(.tn-empty)')));
  await p.click('#tn-match .chip >> text=Ben'); await p.click('#tn-set'); await p.waitForTimeout(200);
  check('Ändern: neuer Sieger im Finale', (await text('.tn-round >> nth=1')).includes('Ben'));
  await p.click('#series-settings-open'); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#series-delete').scrollIntoView());
  await p.click('#series-delete'); await p.click('#series-delete-yes'); await p.waitForTimeout(300);

  // Serie jeder gegen jeden: Spielplan anlegen, verlegen, Gegner tauschen, löschen, dazunehmen, Ergebnisse, Ende
  await p.goto(URL); await p.waitForSelector('.wordmark'); await p.click('#tab-events'); await p.waitForTimeout(200);
  check('Anlegen: Serie, jeder gegen jeden, Turnier', !(await p.isVisible('#kind-liga')) && await p.isVisible('#series-create'));
  await newSeries('Schachrunde', 'plan', ['Ana', 'Ben', 'Cem', 'Dora'], '54a-plan-create');
  check('Spielplan: Spieltag 1 mit zwei Duellen, Tabelle mit allen', (await p.locator('#lg-schedule .lg-fix').count()) === 2 && (await text('.ser-hero small')) === 'Spieltag 1 von 3' && (await p.locator('#lg-table .prow').count()) === 4);
  await shot('54c-plan-start');
  // Gegner tauschen: heute andere Duelle, der Plan bleibt vollständig
  const pairsAll = async () => { await p.click('#lg-all'); const t = await p.evaluate(() => [...document.querySelectorAll('#lg-schedule .lg-fix')].map(f => [...f.querySelectorAll('.lg-side b')].map(b => b.textContent).sort().join('-')).sort()); await p.click('#lg-all'); return t; };
  const planBefore = await pairsAll();
  const day1 = async () => (await p.locator('#lg-schedule .lg-fix').allTextContents()).map(x => x.replace(/\s+/g, ''));
  const d1 = await day1();
  await p.click('#lg-schedule .lg-fix >> nth=0'); await p.waitForTimeout(150);
  await p.click('#lg-swap-from .chip >> nth=0'); await shot('54d-plan-swap'); await p.click('#lg-swap-to .chip >> nth=0'); await p.waitForTimeout(250);
  check('Tauschen: Spieltag 1 hat neue Duelle', (await day1()).join() !== d1.join(), (await day1()).join());
  check('Tauschen: trotzdem jeder einmal gegen jeden', (await pairsAll()).join() === planBefore.join(), (await pairsAll()).join());
  // Verlegen, löschen, dazunehmen
  await p.click('#lg-schedule .lg-fix >> nth=0'); await p.waitForTimeout(150);
  check('Duell verlegbar auf Spieltag 2, 3 oder neu', (await text('#lg-move')).replace(/\s+/g, '') === 'Spieltag2Spieltag3NeuerSpieltag', await text('#lg-move'));
  await p.click('#lg-move .chip >> text=Neuer Spieltag'); await p.waitForTimeout(250);
  check('Verlegt: Spieltag 1 mit einem Duell', (await p.locator('#lg-schedule .lg-fix').count()) === 1 && (await text('.ser-hero small')) === 'Spieltag 1 von 4');
  await p.click('#lg-schedule .lg-fix >> nth=0'); await p.click('#lg-drop'); await p.click('#lg-drop-yes'); await p.waitForTimeout(250);
  check('Gelöscht: Spieltag 1 fällt weg', (await text('.ser-hero small')) === 'Spieltag 1 von 3');
  await p.click('#series-settings-open'); await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelector('#plan-settings').scrollIntoView({ block: 'center' }));
  await p.click('#lgs-add-a .chip >> text="Ana"'); await p.click('#lgs-add-b .chip >> text="gegen Ben"'); await shot('54e-plan-add');
  await p.click('#lgs-add-day .chip >> text=Neuer Spieltag'); await p.waitForTimeout(200);
  await p.mouse.click(195, 40); await p.waitForTimeout(250);
  check('Dazugenommen: neuer Spieltag am Ende', (await text('.ser-hero small')) === 'Spieltag 1 von 4');
  // Alles eintragen, einmal zurücknehmen; der Plan endet die Serie
  for (let i = 0; i < 12 && await p.isVisible('#lg-schedule .lg-fix:not(.done)').catch(() => false); i++) {
    await p.click('#lg-schedule .lg-fix:not(.done) >> nth=0'); await p.waitForTimeout(150);
    if (i === 0) {
      // Duell spielen: Zurück führt in die Liga, gespeichert zählt es; das nächste Duell bietet dasselbe Spiel an
      const lgLast = await p.evaluate(k => localStorage.getItem(k), 'pz:lastPlayers');
      check('Liga: ohne gespielte Partie alle Spiele zur Wahl', !(await p.isVisible('#lg-play-last')) && (await p.locator('#lg-fixture .tn-game').count()) > 0);
      await p.click('#lg-fixture .tn-game >> text=Monopoly'); await p.waitForTimeout(300);
      await p.click('#s-game [aria-label="Zur Serie"]'); await p.waitForTimeout(300);
      check('Liga: Zurück aus der Partie führt in die Liga, das Duell zeigt „Weiter“', await p.isVisible('#lg-schedule') && (await text('#lg-schedule .lg-fix >> nth=0')).includes('Weiter'));
      await p.click('#lg-schedule .lg-fix:not(.done) >> nth=0'); await p.waitForTimeout(400);
      await p.click('.res-row >> nth=0'); await p.waitForTimeout(300); await p.click('#evaluate'); await p.waitForTimeout(200);
      await p.click('.bsheet .primary'); await p.waitForTimeout(400);
      check('Liga: Partie zählt fürs Duell', (await p.locator('#lg-schedule .lg-fix.done').count()) === 1);
      await p.click('#lg-schedule .lg-fix:not(.done) >> nth=0'); await p.waitForTimeout(150);
      check('Liga: dasselbe Spiel gleich als Knopf', (await p.isVisible('#lg-play-last')) && /^monopoly spielen$/i.test(await text('#lg-play-last')) && !(await p.isVisible('#lg-fixture .tn-game')), await p.evaluate(() => document.querySelector('.bsheet')?.innerText.slice(0, 200) ?? 'kein Blatt'));
      await shot('54e2-plan-last-game');
      await p.mouse.click(195, 40); await p.waitForTimeout(200);
      // Partie löschen: das Duell ist wieder offen
      await p.click('#lg-all'); await p.click('#lg-schedule .lg-fix.done >> nth=0'); await p.waitForTimeout(150);
      check('Liga: gespieltes Duell zeigt seine Partie', (await p.locator('#lg-played .ser-game').count()) === 1);
      await p.click('#lg-played .ser-game'); await p.waitForTimeout(250);
      await p.click('#hist-delete'); await p.waitForTimeout(100);
      check('Liga: Löschen fragt nach der Serie', (await text('#hist-q')).includes('nehmen?'), await text('#hist-q').catch(() => ''));
      await shot('53l-lg-delete-ask');
      await p.click('.hist-del .confirm-row .yes'); await p.waitForTimeout(300);
      check('Liga: aus der Serie genommene Partie öffnet das Duell wieder', (await p.locator('#lg-schedule .lg-fix.done').count()) === 0);
      // Partie verwerfen führt ebenfalls zurück in die Liga
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.click('#lg-schedule .lg-fix:not(.done) >> nth=0'); await p.waitForTimeout(150);
      await p.click('#lg-fixture .tn-game >> text=Monopoly'); await p.waitForTimeout(300);
      await p.click('#s-game [aria-label="Menü"]'); await p.click('.bsheet button.warn >> text=Partie verwerfen'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
      check('Liga: Verwerfen führt in die Liga', await p.isVisible('#lg-schedule'));
      await p.evaluate(() => document.querySelector('#lg-schedule').scrollIntoView({ block: 'start' })); await shot('54e3-plan-played');
      await p.evaluate(([k, v]) => { if (v) localStorage.setItem(k, v); }, ['pz:lastPlayers', lgLast]);
      await p.click('#lg-all'); await p.waitForTimeout(150);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.click('#lg-schedule .lg-fix:not(.done) >> nth=0'); await p.waitForTimeout(150);
    }
    await p.click(`#lg-result .chip >> nth=${i === 1 ? 2 : 0}`); await p.waitForTimeout(200);
    if (i === 1) { await p.evaluate(() => document.querySelector('#lg-schedule').scrollIntoView({ block: 'start' })); await shot('54f-plan-results'); }
    if (i === 2) { if (/ganzer/i.test(await text('#lg-all'))) await p.click('#lg-all'); await p.click('#lg-schedule .lg-fix.done >> nth=0'); await p.click('#lg-reset'); await p.waitForTimeout(200);
      check('Ergebnis zurückgenommen', (await p.locator('#lg-schedule .lg-fix.done').count()) === 2, String(await p.locator('#lg-schedule .lg-fix.done').count())); if (/nur/i.test(await text('#lg-all'))) await p.click('#lg-all'); }
    if (!(await p.isVisible('#lg-schedule .lg-fix:not(.done)')) && await p.isVisible('#lg-all')) { await p.click('#lg-all'); }
  }
  check('Spielplan durch: Serie beendet mit Siegerbild', await p.isVisible('#series-champ-top') && (await text('.ser-champ')).includes('gewinnt die Serie'));
  await p.evaluate(() => document.querySelector('.ser-awards')?.scrollIntoView({ block: 'center' })); await shot('54g-plan-done'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.evaluate(() => document.querySelector('#lg-table')?.scrollIntoView({ block: 'center' })); await shot('54h-plan-table-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });

  // Wie in der App: Einzelseiten ausgeblendet
  await p.evaluate(() => localStorage.setItem('pz:single', '0'));
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('[data-game="wizard"]'); await p.click('#quick-start'); await p.waitForTimeout(300);
  check('Ohne Einzelseiten: kein Umschalter, keine Spielerseiten', !(await p.isVisible('#mode-switch')) && (await p.locator('.pp-tab').count()) === 0);
  await p.click('.dock .primary'); await p.waitForTimeout(250);
  check('Wizard: Ansagen ohne „Einzeln“', await p.isVisible('.wz-bar') && !(await p.isVisible('#bid-manual')));
  await p.click('#s-game [aria-label="Menü"]'); await p.waitForTimeout(150);
  check('Menü ohne Spielerseiten und Eintragen', !(await p.isVisible('#toggle-pages')) && !(await p.isVisible('#toggle-mode')));
  await p.click('.bsheet button.warn >> text=Partie verwerfen'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('[data-game="binokel"]'); await p.click('#quick-start'); await p.waitForTimeout(300);
  await p.click('#round-go'); await p.waitForTimeout(200);
  const maker = (await raw('#bidder .rank-row >> nth=1')).trim();
  await p.click('#bidder .rank-row >> nth=1'); await p.click('#bidder-go'); await p.waitForTimeout(250);
  for (let k = 0; k < 6 && !(await p.isVisible('#out-1')); k++) { await p.click('#pad .pad-quick >> text="+20"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200); }
  check('Binokel: Spielmacher mit rotem Abgehen und grünem Bestätigen', await p.isVisible('#out-1') && (await p.getAttribute('#pad .pad-actions .primary', 'class')).includes('confirm'));
  await shot('56a-binokel-maker'); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await shot('56b-binokel-maker-light'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.click('#out-1'); await p.waitForTimeout(250);
  for (let k = 0; k < 6 && await p.isVisible('#pad'); k++) { await p.click('#pad .pad-quick >> text="+20"'); await p.click('#pad .pad-actions .primary'); await p.waitForTimeout(200); }
  check('Binokel: nach Abgehen ist die Runde ohne Stiche komplett', (await raw('#round-go')).startsWith('Meldungen Runde 2'), `${maker}: ${await raw('#round-go')}`);
  await shot('56c-binokel-conceded');
  await p.click('#s-game [aria-label="Menü"]'); await p.click('.bsheet button.warn >> text=Partie verwerfen'); await p.click('.confirm-row .yes'); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem('pz:single', '1'));

  // Partie in mehreren Serien: im Verlauf eine weitere Serie dazunehmen, bleibt nach Neuladen
  await p.goto(URL); await p.waitForSelector('.wordmark');
  await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.waitForTimeout(200);
  const pressed = () => p.locator('.bsheet .ser-chips .fchip[aria-pressed="true"]:not(.add)').count();
  // bis zwei Serien gewählt sind (Keine ist der erste Knopf und bleibt aus)
  for (let k = 0; k < 2 && (await pressed()) < 2; k++) { await p.click('.bsheet .ser-chips .fchip[aria-pressed="false"]:not(.add):not(:first-child) >> nth=0'); await p.waitForTimeout(200); }
  const after2 = await pressed();
  check('Zwei Serien gewählt', after2 === 2, String(after2));
  await p.reload(); await p.waitForSelector('.wordmark'); await p.click('#tab-history'); await p.click('.hist-row >> nth=0'); await p.waitForTimeout(200);
  check('Mehrere Serien bleiben nach Neuladen', (await pressed()) === after2);
  await shot('57-two-series');

  // Offline
  await c.setOffline(true); await p.reload(); await p.waitForTimeout(800);
  check('lädt offline', await p.isVisible('.wordmark'));
  await c.setOffline(false);

  // Datenschutzseiten: mit installiertem Service Worker die Seite selbst, nicht die App
  for (const [f, h] of [['datenschutz.html', 'Datenschutz'], ['privacy.html', 'Privacy']]) {
    await p.goto(URL + f); await p.waitForTimeout(400);
    check(`${f} zeigt die Seite, nicht die App`, !(await p.isVisible('.wordmark')) && (await p.evaluate(() => document.querySelector('h1')?.textContent ?? '')).startsWith(h));
  }

  check('keine Fehler in der Konsole', errors.length === 0, errors.join(' | '));
  if (SAFE) check('iPhone-Ränder: kein Bedienelement unter Statusleiste oder Home-Leiste', safeIssues.length === 0, '\n    ' + [...new Set(safeIssues)].join('\n    '));
  await b.close();
  console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
