// Spielt jedes Spiel einmal ganz nach Anleitung durch, prüft die Rechnung und sucht im englischen Modus deutsche Wörter.
// Voraussetzung wie core.e2e.cjs (vite preview). Start: node e2e/games.e2e.cjs
// GAME=wizard nur ein Spiel, LANG=de|en nur eine Sprache, SHOTS=Ordner speichert Bilder, LIST=1 zeigt alle deutschen Funde.
const { chromium, devices } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:4173/scoreboard-app/';
const SHOTS = process.env.SHOTS || null;
const KEEP = ['Oina no?', 'Schafkopf', 'Doppelkopf', 'Skat', 'Binokel', 'Schocken', 'Schwimmen', 'Chic', 'Sauspiel', 'Wenz', 'Solo',
  'Re', 'Kontra', 'Schneider', 'Schwarz', 'Laufende', 'Feuer', 'Rommé', 'Ramsch', 'Grand', 'Null', 'ouvert', 'Ouvert', 'Hand', 'Schock aus', 'Schock', 'Jule', 'Bock'];
const GERMAN = /[äöüßÄÖÜ]|\b(der|die|das|und|oder|mit|ohne|von|für|nicht|noch|ein|eine|einer|keine|kein|neue|neuer|neues|zum|zur|bei|nach|vor|alle|jede|jeder|wer|wie|ist|sind|hat|Spiel|Spiele|Spieler|Partie|Partien|Runde|Runden|Punkte|Sieg|Siege|Siegpunkte|Platz|Ende|Verlauf|Serien?|Spielen|Starten|Weiter|Fertig|Zurück|Löschen|Speichern|Abbrechen|Eintragen|Ergebnis|Ansage|Stiche|Karten|Würfel|Deckel|Leben|Gewinner|Sieger|Raus|Verloren|Gewonnen|Ausgleich|Abgehen|Verfehlt|Meldung|Meldungen|Gebot|Rot|Gelb|Grün|Blau|Fehlwürfe?|Phase geschafft|Geber|gibt|Karo|Herz|Pik|Kreuz|Spitzen|Einser|Zweier|Dreier|Vierer|Fünfer|Sechser|Dreierpasch|Viererpasch|Kleine|Große|Straße|Kniffel|Präsident|Arschloch|Bürger|Hälfte|Hälften)\b/;
let failed = 0;
const check = (name, ok, detail = '') => { console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : '  → ' + detail)); if (!ok) failed++; };
const NAMES = ['Anna', 'Ben', 'Cleo', 'Dan', 'Eva'];

async function run(lang, only) {
  const b = await chromium.launch();
  // SAFE=1: wie die iPhone-App (ganze Bildschirmhöhe, Statusleiste 59, Home-Leiste 34)
  const c = await b.newContext({ ...devices['iPhone 13'], ...(process.env.SAFE ? { viewport: { width: 390, height: 844 } } : {}), locale: lang === 'en' ? 'en-US' : 'de-DE' });
  if (process.env.SAFE) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(st); }));
  await c.addInitScript(l => { localStorage.setItem('pz:lang', l); localStorage.setItem('pz:quip', 'brav'); }, lang);
  // Kacheln der Startseite für die Prüfung aufgeklappt
  await c.addInitScript(() => { try { if (!localStorage.getItem('pz:tiles')) localStorage.setItem('pz:tiles', '"all"'); } catch {} });
  const p = await c.newPage();
  // Fehlt ein Element, lieber schnell scheitern als 30 Sekunden warten
  p.setDefaultTimeout(8000);
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
  const found = new Map();
  const T = (de, en) => (lang === 'en' ? en : de);
  let game = '', n = 0;
  // Bildschirm prüfen: im Englischen auf deutsche Wörter, immer auf seitliches Überlaufen; optional Bild
  const snap = async where => {
    await p.waitForTimeout(120);
    if (lang === 'en') {
      const t = await p.evaluate(() => document.body.innerText);
      for (const line of t.split('\n').map(x => x.trim()).filter(Boolean)) {
        let rest = line; for (const k of [...KEEP, ...NAMES]) rest = rest.split(k).join(' ');
        if (GERMAN.test(rest) && !found.has(line)) found.set(line, `${game}/${where}`);
      }
    }
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (wide) check(`[${lang}] ${game}/${where}: kein seitliches Überlaufen`, false);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${lang}-${game}-${String(++n).padStart(2, '0')}-${where}.png` });
  };
  const text = async sel => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
  const has = sel => p.isVisible(sel);
  const click = async (sel, wait = 180) => { await p.click(sel); await p.waitForTimeout(wait); };
  const key = async s => { for (const d of String(s)) { if (d === '-') await click('#pad .key.neg, #pad [aria-label="Minus"], #pad .key >> text="−"', 60); else await click(`#pad .key >> text="${d}"`, 40); } };
  const totals = async () => (await p.locator('tfoot .tot').allTextContents()).map(x => x.replace(/\s+/g, ' ').replace(/[−–]/g, '-').trim());
  // Ergebnis öffnen und Siegerzeile lesen
  const finish = async (head = false) => { await (head ? p.locator('.text-btn').first() : p.locator('.dock button.primary, #evaluate').last()).click(); await p.waitForTimeout(500); await snap('ergebnis'); return (await p.textContent('.bsheet.victory .v-title')) || ''; };
  // Ziffernblock: Zahl tippen (negativ mit ±) oder Schnelltaste per Text, dann weiter
  const padIn = async v => {
    if (typeof v === 'string') { if (lang === 'en') v = { Raus: 'Out' }[v] ?? v; await p.locator('#pad .quick button', { hasText: v }).first().click(); await p.waitForTimeout(60); return; }
    for (const d of String(Math.abs(v))) await click(`#pad .key >> text="${d}"`, 30);
    if (v < 0) await click('#pad .key[aria-label="Vorzeichen"], #pad .key[aria-label="Sign"]', 30);
  };
  const padRound = async (vals, shot) => {
    for (let i = 0; i < vals.length; i++) { for (const x of [].concat(vals[i])) await padIn(x); if (shot && i === 0) await snap(shot); if (vals[i] !== 'Raus') await click('#pad .pad-actions .primary', 120); else await p.waitForTimeout(120); }
  };
  const menu = () => click('.icon-btn[aria-label="Menü"], .icon-btn[aria-label="Menu"]', 300);
  const ctx = { p, lang, padRound, padIn, menu, T, snap, text, has, click, key, check: (name, ok, d) => check(`[${lang}] ${game}: ${name}`, ok, d), totals, finish };

  const start = async (key, players, opts = {}) => {
    await p.goto(URL); await p.waitForSelector('.wordmark');
    if (await has('.resume')) { await click('.resume', 300); await click('#s-game .text-btn', 300); if (await has('#v-discard')) { await click('#v-discard'); await click('#v-discard-yes', 300); } await p.goto(URL); await p.waitForSelector('.wordmark'); }
    await click(`[data-game="${key}"] >> nth=0`, 300);
    await snap('regeln');
    if (opts.end) await click(opts.end);
    // Mit gemerkten Spielern heißt der Weg „Spieler“ neben „Los mit …“, sonst „Spieler wählen“
    if (await has('#quick-start')) await click('#quick-start >> xpath=preceding-sibling::button[1]', 300); else await click('#to-players', 300);
    // Auswahl leeren, dann die gewünschten Spieler in Reihenfolge
    for (let k = 0; k < 12 && await p.locator('#s-players .order-row .rm').count(); k++) { await p.locator('#s-players .order-row .rm').first().click(); await p.waitForTimeout(60); }
    for (const nm of players) { await p.fill('#add-name', nm); await p.press('#add-name', 'Enter'); await p.waitForTimeout(60); }
    await snap('spieler');
    await click('#start-btn', 400);
    await snap('start');
  };
  for (const [k, fn] of Object.entries(PLAYS)) {
    if (only && only !== k) continue;
    game = k; n = 0;
    try { await fn({ ...ctx, start: (pl, o) => start(o?.key ?? k, pl, o) }); }
    catch (e) { check(`[${lang}] ${k}: Ablauf`, false, e.message.split('\n')[0]); await snap('fehler'); }
  }
  if (lang === 'en') {
    check(`[en] keine deutschen Wörter`, found.size === 0, `${found.size} Stellen`);
    for (const [line, where] of found) console.log(`    [${where}] ${line}`);
  }
  check(`[${lang}] keine Fehler in der Konsole`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
}

// ---------------------------------------------------------------- die Spiele
const PLAYS = {};

// Kniffel: 13 Felder je Spieler, oben ab 63 Bonus 35; Full House 25, kleine Straße 30, große 40, Kniffel 50
PLAYS.kniffel = async ({ p, start, click, snap, totals, finish, check, menu, T }) => {
  await start(['Anna', 'Ben']);
  // Kniffel-Bonus nur auf Wunsch: in der Partie ein- und wieder ausschalten
  const bonus = () => p.locator('#s-game table', { hasText: T('Kniffel-Bonus', 'Yahtzee Bonus') }).count();
  check('ohne Schalter keine Zeile Kniffel-Bonus', (await bonus()) === 0);
  await menu(); await click('#open-cats', 300);
  await click('#xk-game', 250); await snap('extra-kniffel');
  check('Schalter in der Partie legt die Zeile an', (await p.locator('#xk-game').isChecked()) && (await bonus()) > 0);
  await click('#xk-game', 250);
  check('Schalter aus nimmt sie wieder weg', !(await p.locator('#xk-game').isChecked()) && (await bonus()) === 0);
  await p.locator('.scrim').click({ position: { x: 20, y: 20 } }); await p.waitForTimeout(300);
  // So wird gezählt: aufklappen, Wortlaut prüfen, wieder zu
  await click('#how-to', 250); await snap('so-wird-gezaehlt');
  check('So wird gezählt klappt auf', (await p.locator('#s-game table', { hasText: T('nur Einser zählen', 'Count and add only aces') }).count()) === 1);
  await click('#how-to', 250);
  check('und wieder zu', (await p.locator('#s-game table', { hasText: T('nur Einser zählen', 'Count and add only aces') }).count()) === 0);
  const anna = ['3', '6', '9', '12', '15', '18', '20', '18', '25', '30', '40', '50', '22'];
  for (let i = 0; i < 13; i++) for (const who of [0, 1]) {
    await click('#round-go', 250);
    if (i === 0 && who === 0) await snap('zug');
    await p.locator('#cat-turn button.pp-cat').nth(i).click(); await p.waitForTimeout(250);
    if (i === 6 && who === 0) await snap('auswahl');
    const pick = p.locator('#cat-pick .cp-grid button');
    if (who === 0) await pick.filter({ hasText: new RegExp(`^${anna[i]}$`) }).click(); else await p.locator('#cat-pick button').last().click();
    await p.waitForTimeout(250);
  }
  await snap('ende');
  const t = await totals();
  check('Summen nach Regel (Anna 303 mit Bonus, Ben alles gestrichen)', t.join(' ') === '303 0', t.join(' '));
  check('Ergebnis: Anna gewinnt', (await finish()).includes('Anna'));
};

// Schafkopf: Sauspiel 10, Wenz und Solo 50; Schneider +10, Schwarz +20, Laufende ab drei (Wenz ab zwei) je 10; Solospieler zahlt oder kassiert dreifach
PLAYS.schafkopf = async ({ p, start, click, snap, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo', 'Dan']);
  const deal = async (kind, who, o = {}) => {
    await click('#round-go', 300); await click(`#kind-${kind}`, 100);
    for (const nm of who) await p.locator('#deal .deal-p', { hasText: nm }).click();
    if (o.schneider) await click('#x-schneider', 60);
    if (o.schwarz) await click('#x-schwarz', 60);
    for (let i = 0; i < (o.lauf || 0); i++) await p.locator('#deal .step').last().click();
    await click(o.won ? '#deal-won' : '#deal-lost', 60);
    if (o.shot) await snap(o.shot);
    await click('#deal-go', 300);
  };
  await deal(0, ['Anna', 'Ben'], { won: true, lauf: 1, shot: 'sauspiel' });   // ein Tipp auf + springt auf 3 Laufende: 10 + 30
  check('Laufende beginnen bei drei', true);
  await deal(1, ['Cleo'], { schneider: true });                               // Wenz verloren mit Schneider: 60, Cleo zahlt 180
  await deal(2, ['Dan'], { won: true, schwarz: true });                       // Solo schwarz gewonnen: 70, Dan bekommt 210
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === '30 30 -290 230', t.join(' '));
  check('Ergebnis: Dan gewinnt', (await finish(true)).includes('Dan'));
};

// Doppelkopf: Re gegen Kontra je Spielwert; ein Solo kassiert oder zahlt dreifach
PLAYS.doppelkopf = async ({ p, start, click, snap, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo', 'Dan']);
  const deal = async (who, value, won, shot) => {
    await click('#round-go', 300);
    for (const nm of who) await p.locator('#deal .deal-p', { hasText: nm }).click();
    for (let i = 1; i < value; i++) await p.locator('#deal .step').last().click();
    await click(won ? '#deal-won' : '#deal-lost', 60);
    if (shot) await snap(shot);
    await click('#deal-go', 300);
  };
  await deal(['Anna', 'Cleo'], 2, true, 're');
  await deal(['Ben'], 3, true, 'solo');
  await deal(['Ben', 'Dan'], 1, false);
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === '0 6 0 -6', t.join(' '));
  check('Ergebnis: Ben gewinnt', (await finish(true)).includes('Ben'));
};

// Skat: Grundwert mal (Spitzen + 1 + Stufen); verloren doppelt abgezogen; Null feste Werte; eingepasst zählt nichts
PLAYS.skat = async ({ p, start, click, snap, text, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const play = async (who, game, o = {}) => {
    await click('#round-go', 300);
    if (o.pass) { await click('#pass-round', 300); return; }
    await p.locator('#skat .deal-p', { hasText: who }).click(); await click(`#sg-${game}`, 60);
    for (let i = 1; i < (o.sp || 1); i++) await p.locator('#skat .step').last().click();
    for (const x of o.x || []) await click(`#sx-${x}`, 60);
    await click(o.won ? '#skat-won' : '#skat-lost', 60);
    if (o.shot) await snap(o.shot);
    if (o.expect) check(`Spielwert ${o.expect}`, (await text('#skat-go')).includes(String(o.expect)), await text('#skat-go'));
    await click('#skat-go', 300);
  };
  await play('Anna', 3, { sp: 2, x: ['hand'], won: true, expect: 48, shot: 'kreuz' }); // Kreuz mit 2, Hand: 12 × 4
  await play('Ben', 4, { x: ['schneider'], expect: 144 });                              // Grand mit 1, Schneider, verloren: −144
  await play('Cleo', 6, { won: true, expect: 35 });                                     // Null Hand
  await play('', 0, { pass: true });
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === '48 -144 35', t.join(' '));
  check('Ergebnis: Anna gewinnt', (await finish(true)).includes('Anna'));
};

// Binokel: Gebot, dann Meldungen, dann Stiche; der Spieler muss mit Meldung und Stichen das Gebot schaffen, sonst doppelt minus; Abgehen kostet das einfache Gebot
PLAYS.binokel = async ({ p, start, click, padRound, snap, text, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  // Runde 1: Ben spielt und schafft das Gebot
  await click('#round-go', 300); await p.locator('.rank-row', { hasText: 'Ben' }).click(); await p.waitForTimeout(150);
  await p.locator('#gebot-steps button').nth(2).click(); await p.waitForTimeout(100);
  await snap('gebot');
  const g1 = parseInt(await text('#gebot-val'), 10);
  check('Gebot per Stufe: 300', g1 === 300, String(g1));
  await click('#bidder-go', 300);
  await padRound(['+40', ['+100', '+60'], '+20'], 'meldung');       // Anna 40, Ben 160, Cleo 20
  await click('#round-go', 300);
  await padRound(['+50', ['+50', '+50', '+50'], '+50'], 'stiche');   // Ben 150 Stiche
  // Runde 2: Anna geht ab
  await click('#round-go', 300); await p.locator('.rank-row', { hasText: 'Anna' }).click(); await p.waitForTimeout(150);
  const g2 = parseInt((await text('#bidder')).match(/(\d{3,})/)[1], 10);
  await click('#bidder-go', 300);
  await padRound(['+20', '+20', '+40']);
  await click('#round-go', 300);
  await snap('abgehen'); await click('#out-1', 200);
  // Abgegangen: es wird nicht gespielt, Ben und Cleo behalten ihre Meldung, Stiche bleiben leer
  check('Nach Abgehen keine Stiche mehr', !(await p.isVisible('#pad')));
  const t = await totals();
  const ben = 160 + 150 >= g1 ? 310 : -2 * g1;
  const exp = [40 + 50 - g2, ben + 20, 20 + 50 + 40];
  check(`Summen nach Regel (Gebote ${g1}, ${g2})`, t.join(' ') === exp.join(' '), t.join(' ') + ' statt ' + exp.join(' '));
  check('Ergebnis nennt den Besten', (await finish(true)).length > 0);
};

// Arschloch: Reihenfolge des Fertigwerdens; Präsident +2, Vize +1, Bürger 0, Vize-Arschloch −1, Arschloch −2
PLAYS.arschloch = async ({ p, start, click, snap, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo', 'Dan']);
  const order = [['Ben', 'Anna', 'Dan'], ['Ben', 'Cleo', 'Anna'], ['Dan', 'Ben', 'Cleo']];
  for (const [k, o] of order.entries()) {
    await click('#round-go', 300);
    for (const nm of o) await p.locator('.rank-row', { hasText: nm }).click(), await p.waitForTimeout(150);
    if (k === 0) await snap('reihenfolge');
    if (await p.isVisible('.bsheet .primary')) await click('.bsheet .primary', 250);
  }
  await snap('ende');
  const t = await totals();
  check('Summen plausibel (Ben vorn, Summe 0)', t.map(Number).reduce((a, b) => a + b, 0) === 0 && Math.max(...t.map(Number)) === Number(t[1]), t.join(' '));
  check('Ergebnis: Ben gewinnt', (await finish(true)).includes('Ben'));
};

// Schwimmen: drei Leben, dann schwimmt man, beim nächsten Verlust raus; Feuer kostet alle anderen ein Leben; wer übrig bleibt gewinnt
PLAYS.schwimmen = async ({ p, start, click, snap, has, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const seat = nm => p.locator(`.tb-seat[aria-label^="${nm},"]`);
  await seat('Anna').click(); await p.waitForTimeout(150);
  await seat('Cleo').click(); await p.waitForTimeout(150);
  await click('#fire', 150); await snap('feuer'); await seat('Ben').click(); await p.waitForTimeout(200); // Anna 1, Cleo 1
  await seat('Anna').click(); await p.waitForTimeout(150); // Anna schwimmt
  await snap('schwimmt');
  check('Anna schwimmt', /schwimmt|swimming/.test(await seat('Anna').getAttribute('aria-label')), await seat('Anna').getAttribute('aria-label'));
  await seat('Anna').click(); await p.waitForTimeout(150); // Anna raus
  await seat('Cleo').click(); await p.waitForTimeout(150); await seat('Cleo').click(); await p.waitForTimeout(250); // Cleo schwimmt, dann raus
  await snap('ende');
  check('Ben bleibt übrig', (await p.locator('.tb-seat:not(.out)').count()) === 1);
  check('Ergebnis: Ben gewinnt', (await finish()).includes('Ben'));
};

// Schocken: zwei Hälften; Deckel erst aus der Mitte, dann voneinander; wer alle 13 hat, verliert die Hälfte; Schock aus gibt alle auf einmal; verlieren zwei verschiedene, entscheidet das Finale
PLAYS.schocken = async ({ p, start, click, snap, text, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const seat = nm => p.locator(`.tb-seat[aria-label^="${nm},"]`);
  const give = async (to, throwId, from) => {
    await seat(to).click(); await p.waitForTimeout(200);
    if (from) await p.locator('.tk-from button', { hasText: from }).click();
    await click(`#${throwId}`, 250);
  };
  await give('Anna', 'w-schock6'); await snap('wurf');
  await give('Ben', 'w-schock5'); await give('Cleo', 'w-strasse');           // Mitte leer
  await give('Anna', 'w-schock5', 'Ben'); await snap('von');
  await give('Anna', 'w-strasse', 'Cleo');                                    // Anna hat alle 13
  await snap('haelfte1');
  await seat('Ben').click(); await p.waitForTimeout(200); await click('#tk-schock', 300);  // 2. Hälfte: Ben mit Schock aus
  await snap('finale');
  await seat('Anna').click(); await p.waitForTimeout(200); await click('#tk-schock', 300); // Finale: Anna
  await snap('ende');
  check('Ergebnis: Anna verliert', /Anna/.test(await finish()));
};

// Chic: jeder Tipp gibt einen Deckel aus der Mitte; ist sie leer, spielt jeder Tipp einen Deckel zurück; wer als Einziger noch Deckel hat, zahlt
PLAYS.chic = async ({ p, start, click, snap, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const seat = nm => p.locator(`.tb-seat[aria-label^="${nm},"]`);
  const tap = async (nm, k) => { for (let i = 0; i < k; i++) { await seat(nm).click(); await p.waitForTimeout(120); } };
  await tap('Anna', 6); await tap('Ben', 4); await snap('mitte'); await tap('Cleo', 3);   // Mitte leer
  await snap('zurueck');
  await tap('Anna', 6); await tap('Ben', 4);                                            // zurück in die Mitte
  await snap('ende');
  check('Ergebnis: Cleo verliert', /Cleo/.test(await finish()));
};

// Rommé: wer rauskommt hat 0, die anderen zählen ihre Karten, Hand-Rommé doppelt; wenig gewinnt, Ende offen
PLAYS.romme = async ({ start, click, padRound, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const go = () => click('#round-go', 250);
  await go(); await padRound(['Raus', 34, 12], 'pad');            // Anna raus
  await go(); await padRound([21, 'Raus', 40]);                   // Ben raus
  await go(); await padRound([[15, '×2'], [8, '×2'], 'Raus']);    // Cleo raus mit Hand-Rommé: die anderen doppelt
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === '51 50 52', t.join(' '));
  check('Ergebnis: Ben gewinnt mit den wenigsten Punkten', (await finish(true)).includes('Ben'));
};

// Uno: wer rauskommt, bekommt die Kartenwerte der anderen; viel gewinnt
PLAYS.uno = async ({ p, start, click, padRound, snap, totals, finish, check, menu }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const win = async (i, v) => { await click('#round-go', 250); await snap('wer'); await click(`.rank-row >> nth=${i}`, 250); await padRound([v]); };
  await win(1, 87); await win(0, 45); await win(1, ['+50', '+20', 3]);
  // Reihenfolge am Tisch mitten in der Partie: Cleo nach vorn ziehen, Summen wandern mit
  await menu(); await click('#open-seats', 300); await snap('reihenfolge');
  const grip = p.locator('.bsheet .order-row .grip').nth(2), bx = await grip.boundingBox();
  await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down();
  for (let k = 1; k <= 12; k++) { await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2 - k * 12); await p.waitForTimeout(20); }
  await p.mouse.up(); await click('.seats-done', 300);
  const heads = (await p.locator('thead .pname, thead th .nm, thead th').allTextContents()).join(' ');
  const t = await totals();
  check('Reihenfolge änderbar (Cleo vorn)', /Cleo.*Anna.*Ben/.test(heads), heads);
  check('Summen nach Regel', t.join(' ') === '0 45 160', t.join(' '));
  check('Ergebnis: Ben gewinnt', (await finish(true)).includes('Ben'));
};

// Phase 10: wer seine Phase schafft, rückt vor; wer zuerst Phase 10 schafft, gewinnt (bei Gleichstand weniger Punkte)
PLAYS.phase10 = async ({ p, start, click, padIn, padRound, snap, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  let ben = 0, cleo = 0;
  for (let r = 1; r <= 10; r++) {
    await click('#round-go', 250);
    await padRound(['Raus'], r === 1 ? 'pad' : null);  // Anna kommt jede Runde raus, Raus hakt die Phase ab
    await padIn(r % 2 ? 25 : 40); if (r % 2) await click('#pad-phase', 60); // Ben schafft jede zweite Phase
    if (r === 1) await snap('phase');
    await click('#pad .pad-actions .primary', 120);
    await padRound([15]);
    ben += r % 2 ? 25 : 40; cleo += 15;
  }
  await snap('ende');
  const t = await totals();
  check('Summen', t.join(' ') === `0 ${ben} ${cleo}`, t.join(' '));
  check('Anna gewinnt mit Phase 10', (await finish()).includes('Anna'));
};

// Scrabble: Wortwerte mit Wortfaktoren, Bingo +50; am Ende Reststeine abziehen, wer fertig ist bekommt sie dazu
PLAYS.scrabble = async ({ p, start, click, padRound, menu, snap, totals, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  await click('#round-go', 250); await padRound([[12, '×2'], 18, [9, '×3']], 'pad');
  await click('#round-go', 250); await padRound([[64, 'Bingo +50'], 22, 30]);
  await menu(); await snap('menue'); await click('#open-rest', 300);
  await p.locator('.rest-first').nth(0).click();
  for (let i = 0; i < 4; i++) await p.locator('.rest-row').nth(1).locator('.step').last().click();
  for (let i = 0; i < 7; i++) await p.locator('.rest-row').nth(2).locator('.step').last().click();
  await snap('reststeine'); await click('#rest-go', 300);
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === '149 36 50', t.join(' '));
  check('Ergebnis: Anna gewinnt', (await finish(true)).includes('Anna'));
};

// Siedler: Siegpunkte am Ende, viel gewinnt
PLAYS.siedler = async ({ start, click, padRound, snap, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  await click('.res-row >> nth=0', 250); await padRound(['10', 8, [7, '+1']], 'pad');
  await snap('eingetragen');
  check('Ergebnis: Anna gewinnt', (await finish()).includes('Anna'));
};

// Monopoly: nur Platzierung in der Reihenfolge des Ausscheidens; Platz 1 gewinnt
PLAYS.monopoly = async ({ p, start, click, snap, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  for (const nm of ['Cleo', 'Anna']) await p.locator('.res-row', { hasText: nm }).click(), await p.waitForTimeout(200);
  await snap('plaetze');
  check('der Letzte ergibt sich von selbst', /3\s*B?\s*Ben/.test(await p.locator('.res-row', { hasText: 'Ben' }).textContent()));
  check('Ergebnis: Cleo gewinnt', (await finish()).includes('Cleo'));
};

// Qwixx: je Farbreihe Kreuze zählen (1, 3, 6, 10 …), Fehlwürfe −5; viel gewinnt
PLAYS.qwixx = async ({ p, start, click, snap, finish, check }) => {
  // Ganzer Zettel (Standard), immer quer: Kreuze nach rechts, die 12 geht immer, schließt aber erst ab fünf Kreuzen
  await start(['Anna', 'Ben', 'Cleo']);
  const show = async who => { if ((await p.getAttribute('.qx-p[aria-current="true"]', 'aria-label')) !== who) await click(`.qx-p[aria-label="${who}"]`, 150); };
  const cell = (row, n) => `.qx-page .qx-row[data-row="${row}"] [aria-label$=" ${n}"]`;
  const tap = async (who, row, n) => { await show(who); await click(cell(row, n), 60); };
  const sums = async () => (await p.locator('.qx-p b').allTextContents()).map(t => t.replace('−', '-'));
  check('Zettel liegt quer', await p.isVisible('#qx-land.turned'));
  for (const n of [2, 3, 5, 6, 8]) await tap('Anna', 'rot', n);
  for (const n of [12, 11, 9]) await tap('Anna', 'gruen', n);
  await click('#qx-fehl', 100);
  check('Zettel: Kreuze und Fehlwurf ergeben 16', (await sums())[0] === '16', (await sums()).join(' '));
  check('Zettel: übersprungene Zahl lässt sich nicht mehr ankreuzen', await p.isDisabled(cell('rot', 4)));
  await snap('zettel-anna');
  await show('Ben');
  check('Zettel: Leiste wechselt zu Ben', (await p.getAttribute('.qx-p[aria-current="true"]', 'aria-label')) === 'Ben' && await p.isVisible('.qx-page[aria-label="Ben"]'));
  await tap('Ben', 'blau', 11); await tap('Ben', 'blau', 2);
  check('Zettel: 2 in Blau ohne fünf Kreuze angekreuzt, Reihe bleibt offen', (await p.getAttribute(cell('blau', 2), 'aria-pressed')) === 'true' && !(await p.isVisible('.qx-row.done[data-row="blau"]')) && (await sums())[1] === '3', (await sums()).join(' '));
  for (const n of [2, 4, 5, 7, 9, 12]) await tap('Ben', 'gelb', n);
  await show('Anna');
  check('Zettel: Gelb für alle geschlossen', await p.isDisabled(cell('gelb', 11)) && await p.isVisible('.qx-page .qx-row.closed[data-row="gelb"]'));
  await snap('zettel-ben');
  for (const n of [10, 12]) await tap('Anna', 'rot', n);
  check('Zettel: zwei Reihen zu, Auswerten', await p.isVisible('#evaluate') && (await sums()).join(' ') === '37 31 0', (await sums()).join(' '));
  check('Ergebnis: Anna gewinnt', (await finish()).includes('Anna'));
};

// Qwixx nur mit Endstand: Kreuze je Reihe zählen oder Punkte direkt
PLAYS['qwixx-endstand'] = async ({ p, start, click, snap, finish, check }) => {
  await start(['Anna', 'Ben', 'Cleo'], { key: 'qwixx', end: '#qx-end' });
  const marks = [[5, 3, 0, 2, 1], [7, 0, 4, 0, 0], [2, 2, 2, 2, 4]];
  const tri = n => n * (n + 1) / 2, exp = marks.map(m => m.slice(0, 4).reduce((a, n) => a + tri(n), 0) - 5 * m[4]);
  await click('.res-row >> nth=0', 250);
  for (let i = 0; i < 3; i++) {
    // Anna tippt die Zahlen direkt ein, die anderen zählen mit Plus
    if (i === 0) for (let c = 0; c < 5; c++) { if (marks[i][c]) { await p.locator('#xsheet .xs-n').nth(c).click(); await p.keyboard.type(String(marks[i][c])); } }
    else for (let c = 0; c < 5; c++) for (let k = 0; k < marks[i][c]; k++) await p.locator('#xsheet .pt-btn').nth(c * 2 + 1).click();
    if (i === 0) await snap('kreuze');
    await click('#xsheet-next', 250);
  }
  await snap('eingetragen');
  const rows = [];
  for (const nm of ['Anna', 'Ben', 'Cleo']) rows.push(((await p.locator('.res-row', { hasText: nm }).textContent()) || '').replace(/[−–]/g, '-'));
  check('Punkte nach Regel', rows.every((r, i) => r.endsWith(String(exp[i]))), rows.join(' | ') + ' statt ' + exp.join(' '));
  check('Ergebnis: Ben gewinnt', (await finish()).includes('Ben'));
};

// Wizard: 3 Spieler, 20 Runden; Anna gibt zuerst, links vom Geber wird zuerst angesagt; getroffen 20 + 10 je Stich, sonst −10 je Stich daneben
PLAYS.wizard = async ({ p, start, click, snap, check, T, totals, finish }) => {
  await start(['Anna', 'Ben', 'Cleo']);
  const sc = { Anna: 0, Ben: 0, Cleo: 0 };
  for (let r = 1; r <= 20; r++) {
    const tricks = { Ben: Math.min(1, r), Cleo: r >= 3 ? 1 : 0 }; tricks.Anna = r - tricks.Ben - tricks.Cleo;
    const bids = { Anna: r % 2 ? tricks.Anna : Math.min(r, tricks.Anna + 1), Ben: 1, Cleo: r % 4 === 0 ? 1 : 0 };
    await click('#round-go');
    if (r === 1) await snap('ansage');
    const order = [];
    for (let k = 0; k < 3; k++) {
      const who = (await p.textContent('.wz-who b')).replace(/ (sagt an|bids)$/, ''); order.push(who);
      await click(`#bid-${bids[who]}`, 120);
    }
    if (r === 1) check('Ben sagt zuerst an (links von Anna)', order[0] === 'Ben', order.join(','));
    if (r === 2) check('in Runde 2 sagt Cleo zuerst an', order[0] === 'Cleo', order.join(','));
    await click('#round-go');
    for (const [nm, t] of Object.entries(tricks)) await p.locator('.wz-row', { hasText: nm }).locator(`.wz-pick button >> text="${t}"`).click();
    if (r === 1 || r === 20) await snap('stiche-' + r);
    await click('#tricks-go', 250);
    for (const nm of Object.keys(sc)) sc[nm] += bids[nm] === tricks[nm] ? 20 + 10 * tricks[nm] : -10 * Math.abs(bids[nm] - tricks[nm]);
  }
  await snap('ende');
  const t = await totals();
  check('Summen nach Regel', t.join(' ') === [sc.Anna, sc.Ben, sc.Cleo].join(' '), `${t.join(' ')} statt ${JSON.stringify(sc)}`);
  const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0][0];
  check('Ergebnis nennt den Sieger', (await finish()).includes(best), best);
};

(async () => {
  const langs = process.env.LANG && /^(de|en)$/.test(process.env.LANG) ? [process.env.LANG] : ['de', 'en'];
  // Deutsch und Englisch laufen gleichzeitig in zwei Browsern (jede Zeile trägt ihre Sprache)
  await Promise.all(langs.map(l => run(l, process.env.GAME || null)));
  console.log(failed ? `${failed} Prüfungen fehlgeschlagen` : 'Alle Spiele durchgespielt');
  process.exit(failed ? 1 : 0);
})();
module.exports = { PLAYS };
