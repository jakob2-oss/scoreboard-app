// Prüft die englische Fassung auf übrig gebliebenes Deutsch. Voraussetzung wie core.e2e.cjs (vite preview).
// Start: node e2e/en.e2e.cjs  (LIST=1 zeigt alle Funde, SHOTS=Ordner speichert Bilder)
const { chromium, devices } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:4173/scoreboard-app/';
const SHOTS = process.env.SHOTS || null;

// Deutsche Begriffe, die laut docs/GLOSSAR.md bleiben (Spielnamen und Fachwörter), plus App-Name und Testnamen
const KEEP = ['Oina no?', 'Schafkopf', 'Doppelkopf', 'Skat', 'Binokel', 'Schocken', 'Schwimmen', 'Chic', 'Sauspiel', 'Wenz', 'Solo',
  'Re', 'Kontra', 'Schneider', 'Schwarz', 'Laufende', 'Feuer', 'Rommé', 'Deutsch', 'Ramsch', 'Grand', 'Null', 'ouvert', 'Ouvert', 'Hand'];
const GERMAN = /[äöüßÄÖÜ]|\b(der|die|das|und|oder|mit|ohne|von|für|nicht|noch|ein|eine|einer|keine|kein|neue|neuer|neues|zum|zur|bei|nach|vor|alle|jede|jeder|wer|wie|ist|sind|hat|Spiel|Spiele|Spieler|Partie|Partien|Runde|Runden|Punkte|Sieg|Siege|Siegpunkte|Platz|Ende|Verlauf|Serien?|Spielen|Starten|Weiter|Fertig|Zurück|Löschen|Speichern|Abbrechen|Eintragen|Ergebnis|Ansage|Stiche|Karten|Würfel|Deckel|Leben|Gewinner|Sieger)\b/i;

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'], locale: 'en-US' });
  // Kacheln der Startseite für die Prüfung aufgeklappt
  await c.addInitScript(() => { try { if (!localStorage.getItem('pz:tiles')) localStorage.setItem('pz:tiles', '"all"'); } catch {} });
  const p = await c.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const found = new Map();
  const scan = async where => {
    const t = await p.evaluate(() => document.body.innerText);
    for (let line of t.split('\n').map(x => x.trim()).filter(Boolean)) {
      let rest = line; for (const k of KEEP) rest = rest.split(k).join(' ');
      if (GERMAN.test(rest)) { if (!found.has(line)) found.set(line, where); }
    }
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/en-${where.replace(/[^a-z0-9]+/gi, '-')}.png` });
  };
  await p.goto(URL); await p.waitForSelector('.wordmark');
  const lang = await p.evaluate(() => document.documentElement.lang);
  console.log((lang === 'en' ? '✓' : '✗') + ' Sprache Englisch aktiv (' + lang + ')');
  await scan('home');
  for (const tab of ['events', 'history', 'people']) { await p.click('#tab-' + tab); await p.waitForTimeout(150); await scan(tab); }
  await p.click('#tab-home');
  const keys = await p.locator('.row.tpl[data-game]').evaluateAll(es => es.map(e => e.getAttribute('data-game')));
  for (const k of keys) {
    await p.click(`.row.tpl[data-game="${k}"]`); await p.waitForTimeout(200); await scan('game-' + k);
    await p.goto(URL); await p.waitForSelector('.wordmark');
  }
  await p.click('#new-own'); await p.waitForTimeout(150); await scan('setup');
  // Partien: jedes Spiel mit vier Spielern starten, Eingabe, Menü und Ergebnis ansehen, dann verwerfen
  const tryClick = async (sel, ms = 1500) => { try { await p.click(sel, { timeout: ms }); await p.waitForTimeout(200); return true; } catch { return false; } };
  let first = true;
  for (const k of keys) {
    await p.goto(URL); await p.waitForSelector('.wordmark');
    await p.click(`.row.tpl[data-game="${k}"]`); await p.waitForTimeout(200);
    if (!(await tryClick('#quick-start', 500))) {
      await tryClick('#to-players');
      if (first) { for (const n of ['Anna', 'Ben', 'Cleo', 'Dan']) { await p.fill('#add-name', n); await p.press('#add-name', 'Enter'); } first = false; }
      await tryClick('#start-btn');
    }
    await scan('play-' + k);
    if (await tryClick('#round-go')) { await scan('entry-' + k); await tryClick('.scrim'); }
    else if (await tryClick('td.cell')) { await scan('entry-' + k); await tryClick('.scrim'); }
    await p.goto(URL); await p.waitForSelector('.wordmark'); await tryClick('.resume', 800);
    if (await tryClick('button[aria-label="Menu"]')) await scan('menu-' + k);
    await p.goto(URL); await p.waitForSelector('.wordmark'); await tryClick('.resume', 800);
    if (await tryClick('.text-btn')) { await scan('result-' + k); if (await tryClick('#v-discard')) await tryClick('#v-discard-yes'); }
    else console.log('  (kein Ergebnis bei ' + k + ')');
  }
  console.log(`${found.size} Stellen mit deutschem Text`);
  if (process.env.LIST) for (const [line, where] of found) console.log(`  [${where}] ${line}`);
  if (errors.length) console.log('Fehler: ' + errors.join(' | '));
  await b.close();
  process.exit(lang === 'en' && !found.size && !errors.length ? 0 : 1);
})();
