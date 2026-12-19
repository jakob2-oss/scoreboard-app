/**
 * Erzeugt die Beispiel-Welt (src/demo/beispiel.json): eine Sicherung im Format der App, gespielt mit der echten Spiel-Logik.
 * Aufruf: npx vite-node scripts/beispiel.ts
 * Inhalt: ich (Alex) mit drei Freunden mit Konto (Lena, Tom, Mia) und vier lokalen Spielern, gut drei Monate Partien,
 * ein beendetes Hüttenwochenende, ein offener Spieleabend, ein fertiges Turnier, ein halb gespielter Spielplan,
 * eine laufende gemeinsame Partie und eine Strichliste. Die App verschiebt beim Laden alle Daten auf „heute“.
 */
import './beispiel-de';
import 'fake-indexeddb/auto';
import { writeFileSync } from 'node:fs';
import { PzDb, createRepo } from '../src/db';
import { createStore } from '../src/store';
import { GAMES } from '../src/game/games';
import { playOut, rng } from '../src/game/playout';
import { findMatch, champion, finished } from '../src/game/bracket';
import { DEMO_FRIENDS } from '../src/sync/useCommunity';
import type { Template } from '../src/model/types';

const NOW = Date.UTC(2026, 11, 19, 17, 0);
let t = NOW - 100 * 864e5, n = 0;
const clock = { uid: () => 'bsp' + (++n).toString(36).padStart(5, '0'), now: () => new Date(t += 1000).toISOString() };
const at = (daysAgo: number, hour: number) => { const d = new Date(NOW - daysAgo * 864e5); d.setUTCHours(hour - 1, Math.floor(r() * 50), 0, 0); t = d.getTime(); };
const r = rng(2026);
const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
const tpl = (k: string): Template => GAMES.find(g => g.template.key === k)!.template;

(async () => {
  const st = createStore(createRepo(new PzDb('beispiel-gen')), clock, { getLast: () => [], setLast: () => undefined });
  const a = st.actions;
  await a.init();
  const settle = () => new Promise(res => setTimeout(res, 30));
  await a.addSelf('Alex');
  await a.ensureFriendPlayers(DEMO_FRIENDS);
  for (const name of ['Oma Rosi', 'Ben', 'Clara', 'Jonas']) await a.addPlayer(name, false);
  await settle();
  const id = (name: string) => st.get().players.find(p => p.name === name)!.id;

  /** Eine Partie zu Ende spielen; eventId: zählt für diese Serie */
  const play = async (key: string, names: string[], eventId: string | null = null, rounds = 6) => {
    a.goHome();
    const T = tpl(key);
    a.openGame(T); a.toPlayers();
    for (const x of [...st.get().selected]) a.toggleSelect(x);
    for (const nm of names) a.toggleSelect(id(nm));
    a.start();
    if (!st.get().game) throw new Error('Start ging nicht: ' + key + ' ' + names);
    playOut(st, r, rounds);
    a.finishGame(eventId);
    await settle();
  };

  // Alltag: gut drei Monate gemischte Partien
  const crowd = ['Alex', 'Lena', 'Tom', 'Mia', 'Ben', 'Clara', 'Oma Rosi', 'Jonas'];
  const mixes: [string, number, number][] = [['kniffel', 2, 4], ['wizard', 3, 5], ['romme', 2, 4], ['uno', 3, 5], ['phase10', 2, 4], ['qwixx', 2, 4], ['skyjo', 3, 5], ['schwimmen', 3, 5]];
  for (let k = 0; k < 26; k++) {
    at(98 - k * 3.4, 19 + Math.floor(r() * 3));
    const [key, lo, hi] = pick(mixes), size = lo + Math.floor(r() * (hi - lo + 1));
    const others = crowd.slice(1).sort(() => r() - .5).slice(0, size - 1);
    await play(key, ['Alex', ...others], null, 5 + Math.floor(r() * 4));
  }

  // Hüttenwochenende im Oktober: beendet, mit Sieger
  at(70, 18);
  const hut = a.startEvent('Hüttenwochenende', 'serie', false, { members: [id('Alex'), id('Lena'), id('Tom'), id('Ben')], banner: 3 })!;
  for (let k = 0; k < 9; k++) {
    at(70 - k * 0.33, 15 + (k % 3) * 3);
    await play(pick(['kniffel', 'wizard', 'romme', 'schwimmen']), ['Alex', 'Lena', 'Tom', 'Ben'], hut.id);
  }
  a.endEvent(hut.id);

  // Spieleabend: läuft immer weiter, jede Woche in anderer Runde
  at(56, 19);
  const abend = a.startEvent('Spieleabend', 'serie', false, { members: [id('Alex'), id('Lena'), id('Tom'), id('Mia')], banner: 1 })!;
  for (let w = 0; w < 8; w++) {
    const day = 56 - w * 7;
    const guests = ['Lena', 'Tom', 'Mia', 'Clara', 'Jonas'].filter(() => r() < .7).slice(0, 3);
    const table = ['Alex', ...(guests.length >= 2 ? guests : ['Lena', 'Tom'])];
    for (let k = 0; k < 2; k++) { at(day, 19 + k * 2); await play(pick(['wizard', 'kniffel', 'phase10', 'skyjo']), table, abend.id); }
  }

  // Weihnachtsturnier: acht Leute, Duelle im Kniffel, fertig gespielt
  at(6, 15);
  const tn = a.startEvent('Weihnachtsturnier', 'turnier', false, { members: crowd.map(id), banner: 4 })!;
  a.bracketCreate(tn.id, [...crowd].sort(() => r() - .5).map(id), { size: 2, advance: 1, bestOf: 1, game: 'kniffel', places: true });
  for (let guard = 0; guard < 60; guard++) {
    const ev = st.get().events.find(e => e.id === tn.id)!, b = ev.bracket!;
    if (finished(b)) break;
    const m = b.rounds.flatMap(x => x.matches).find(x => !x.winners && !x.bye && x.players.length === 2);
    if (!m) break;
    t += 40 * 60e3;
    a.bracketPlay(tn.id, m.id, tpl('kniffel'));
    playOut(st, r, 13);
    a.finishGame(tn.id);
    await settle();
    const still = findMatch(st.get().events.find(e => e.id === tn.id)!.bracket!, m.id);
    if (still && !still.winners) a.bracketWinners(tn.id, m.id, [m.players[0]]);
  }

  // Uno-Liga im Büro: jeder gegen jeden, gut die Hälfte gespielt
  at(20, 12);
  const liga = a.startEvent('Uno in der Mittagspause', 'serie', true, { members: [id('Alex'), id('Lena'), id('Tom'), id('Mia')], banner: 0 })!;
  const fixtures = st.get().events.find(e => e.id === liga.id)!.league!.schedule;
  for (const f of fixtures.slice(0, 4)) {
    t += 2 * 864e5;
    a.leaguePlay(liga.id, [f.a, f.b], tpl('uno'), f.id);
    playOut(st, r, 6);
    a.finishGame(liga.id);
    await settle();
  }

  // Strichliste Tischkicker gegen Tom
  at(3, 13);
  const tally = a.newTally([id('Alex'), id('Tom')], 'Tischkicker');
  if (tally) for (let k = 0; k < 17; k++) { t += 3 * 3600e3; a.openTally(tally); a.tallyDo(r() < .55 ? 0 : 1); }
  a.openTally(null);

  // Laufende gemeinsame Partie: Rommé mit Lena und Tom, ein paar Runden gespielt
  at(0, 18);
  a.goHome(); a.openGame(tpl('romme')); a.toPlayers();
  for (const x of [...st.get().selected]) a.toggleSelect(x);
  for (const nm of ['Alex', 'Lena', 'Tom']) a.toggleSelect(id(nm));
  a.start(); playOut(st, r, 4); a.goHome();
  await settle(); await new Promise(res => setTimeout(res, 300));

  const backup = await createRepo(new PzDb('beispiel-gen')).exportAll();
  backup.exportedAt = new Date(NOW).toISOString();
  writeFileSync('src/demo/beispiel.json', JSON.stringify(backup));
  const s = st.get();
  console.log(`Spieler ${s.players.length}, Partien ${s.history.length}, Serien ${s.events.length}, läuft ${s.game ? 1 : 0}+${s.parked.length}, Strichlisten ${s.tallies.length}`);
  console.log('Turnier fertig:', finished(s.events.find(e => e.id === tn.id)!.bracket!));
  process.exit(0);
})();
