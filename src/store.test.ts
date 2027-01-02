import { tournamentState } from './store';
import { champion, createBracket, setWinners, tournamentLines } from './game/bracket';
import { describe, expect, it } from 'vitest';
import { createStore, type Prefs } from './store';
import type { Repo } from './db';
import type { Clock } from './lib/id';
import type { Player } from './model/types';
import type { GameState } from './game/engine';
import { endState, fieldOf, liveRounds, ranking, seated, totals, dealerOf, phaseIn, phaseAt, lowerSum, gebotOf, outOf, scoreOf, nextStep, tokenState, roundFull } from './game/engine';
import { TPL } from './test/fixtures';
import { GAMES } from './game/games';
import type { Result, Template } from './model/types';

function testClock(): Clock {
  let n = 0; let t = Date.UTC(2026, 0, 1);
  return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() };
}
/** Speicher im Arbeitsspeicher, merkt sich den zuletzt gespeicherten Stand */
const nextStepKind = (g: Parameters<typeof nextStep>[0]) => nextStep(g).kind;
function memPrefs(): Prefs { let last: string[] = []; return { getLast: () => last, setLast: ids => { last = ids; } }; }
function memRepo() {
  const players: Player[] = []; let saved: GameState | null = null; let saves = 0; const templates: Template[] = []; const results: Result[] = [];
  const repo: Repo = {
    saveResults: async r => { results.push(...r); }, loadHistory: async () => [],
    exportAll: async () => ({ app: 'punktezettel', version: 1, exportedAt: '', tables: {} }), importAll: async () => 0,
    loadEvents: async () => [], loadDeletedTemplateKeys: async () => [], saveEvent: async () => undefined, setGameEvent: async () => undefined, deleteGame: async () => undefined,
    loadTemplates: async () => templates, saveTemplate: async t => { const i = templates.findIndex(x => x.key === t.key); if (i >= 0) templates[i] = t; else templates.push(t); },
    loadPlayers: async () => players.filter(p => !p.deletedAt), savePlayer: async p => { const i = players.findIndex(x => x.id === p.id); if (i >= 0) players[i] = p; else players.push(p); },
    loadDeletedPlayers: async () => players.filter(p => !!p.deletedAt),
    loadRunningGame: async () => (saved && saved.game.status === 'running' ? saved : null),
    loadRunningGames: async () => (saved && saved.game.status === 'running' ? [saved] : []),
    saveGame: async s => { saved = s; saves++; }
  };
  return { repo, last: () => saved, saves: () => saves, templates, results };
}
async function setup(tplKey = 'free', names = ['Anna', 'Ben', 'Clara']) {
  const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
  await a.init();
  a.pickTemplate(TPL[tplKey]);
  for (const n of names) await a.addPlayer(n);
  a.start();
  return { st, a, mem };
}
const type = (a: ReturnType<typeof createStore>['actions'], n: number) => String(n).split('').forEach(d => a.digit(+d));

describe('Ablauf einer Runde', () => {
  it('trägt ohne Spielerseiten direkt im Zettel ein, Spieler für Spieler', async () => {
    const { st, a } = await setup();
    a.roundGo();
    expect(st.get()).toMatchObject({ page: -1, pad: true, edit: { playerId: 'id1' } });
    type(a, 12); a.next();
    expect(st.get()).toMatchObject({ page: -1, pad: true, edit: { playerId: 'id2' } });
    type(a, 7); a.next(); type(a, 30); a.next();
    expect(st.get()).toMatchObject({ page: -1, pad: false });
    expect(st.get().toast?.text).toBe('Runde 1 komplett');
    expect(totals(st.get().game!)).toEqual({ id1: 12, id2: 7, id3: 30 });
  });

  it('mit Spielerseiten: startet im Überblick und führt Spieler für Spieler zurück zum Überblick', async () => {
    const { st, a, mem } = await setup();
    a.togglePages();
    expect(st.get().screen).toBe('game');
    expect(st.get().page).toBe(-1);
    a.roundGo();
    expect(st.get().page).toBe(0);
    type(a, 12); a.next();
    expect(st.get().page).toBe(1);
    type(a, 7); a.next();
    type(a, 30); a.next();
    expect(st.get().page).toBe(-1);
    expect(st.get().toast?.text).toBe('Runde 1 komplett');
    expect(totals(st.get().game!)).toEqual({ id1: 12, id2: 7, id3: 30 });
    expect(totals(mem.last()!)).toEqual({ id1: 12, id2: 7, id3: 30 });
  });

  it('legt die nächste Runde erst beim ersten Wert an', async () => {
    const { st, a } = await setup('free', ['A', 'B']);
    a.roundGo(); type(a, 1); a.next(); type(a, 2); a.next();
    a.roundGo();
    expect(st.get().edit?.ref).toBe('new');
    expect(liveRounds(st.get().game!)).toHaveLength(1);
    a.next(); // ohne Eingabe weiter
    expect(st.get().edit?.ref).toBe('new');
    type(a, 5);
    expect(liveRounds(st.get().game!)).toHaveLength(2);
  });

  it('Schnelltasten, Vorzeichen und Löschen wirken auf den Wert', async () => {
    const { st, a } = await setup('free', ['A']);
    a.roundGo();
    a.add(10); a.add(5); a.add(-1);
    expect(totals(st.get().game!).id1).toBe(14);
    a.sign();
    expect(totals(st.get().game!).id1).toBe(-14);
    a.back(); a.back();
    expect(st.get().edit?.buf).toBe('-');
    expect(totals(st.get().game!).id1).toBe(0);
  });

  it('nach einer Plus-Taste wird die getippte Zahl dazugezählt (Uno: +50 +20, dann 3)', async () => {
    const { st, a } = await setup('free', ['A']);
    a.roundGo();
    a.add(50); a.add(20); type(a, 3);
    expect(totals(st.get().game!).id1).toBe(73);
    a.digit(5);
    expect(totals(st.get().game!).id1).toBe(105);
    a.back();
    expect(totals(st.get().game!).id1).toBe(73);
    a.back();
    expect(totals(st.get().game!).id1).toBe(70);
  });

  it('ersetzt beim ersten Tippen einen vorhandenen Wert', async () => {
    const { st, a } = await setup('free', ['A']);
    const r0 = liveRounds(st.get().game!)[0].id;
    a.openPad(r0, 'id1'); type(a, 40); a.closePad();
    a.openPad(r0, 'id1'); type(a, 9);
    expect(totals(st.get().game!).id1).toBe(9);
  });
});

describe('Bearbeiten im Überblick', () => {
  it('Ziffernblock springt zum nächsten Spieler und schließt nach dem letzten', async () => {
    const { st, a } = await setup('free', ['A', 'B']);
    const r0 = liveRounds(st.get().game!)[0].id;
    a.openPad(r0, 'id1'); type(a, 3); a.next();
    expect(st.get().pad).toBe(true);
    expect(st.get().edit?.playerId).toBe('id2');
    type(a, 4); a.next();
    expect(st.get().pad).toBe(false);
    expect(st.get().page).toBe(-1);
    expect(liveRounds(st.get().game!)).toHaveLength(1);
  });
});

describe('Rückgängig', () => {
  it('nimmt eine Feld-Eingabe als Ganzes zurück', async () => {
    const { st, a } = await setup('free', ['A', 'B']);
    a.roundGo(); type(a, 123); a.next(); type(a, 5);
    expect(st.get().undo).toHaveLength(2);
    a.undo();
    expect(totals(st.get().game!)).toEqual({ id1: 123, id2: 0 });
    a.undo();
    expect(totals(st.get().game!)).toEqual({ id1: 0, id2: 0 });
    expect(st.get().undo).toHaveLength(0);
  });
  it('entfernt eine neu angelegte Runde wieder', async () => {
    const { st, a } = await setup('free', ['A']);
    a.roundGo(); type(a, 1); a.next();
    a.roundGo(); type(a, 2);
    expect(liveRounds(st.get().game!)).toHaveLength(2);
    a.undo();
    expect(liveRounds(st.get().game!)).toHaveLength(1);
    expect(st.get().edit?.ref).toBe('new');
  });
});

describe('Spieler', () => {
  it('ändert die Reihenfolge am Tisch und startet in dieser Reihenfolge', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.pickTemplate(TPL.free);
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.moveSelected(0, 2);
    expect(st.get().selected).toEqual(['id2', 'id3', 'id1']);
    a.moveSelected(2, 0); a.moveSelected(1, 1); a.moveSelected(5, 0);
    expect(st.get().selected).toEqual(['id1', 'id2', 'id3']);
    a.moveSelected(2, 1); a.start();
    expect(seated(st.get().game!).map(p => p.name)).toEqual(['A', 'C', 'B']);
  });
  it('erkennt Namen ohne Groß-/Kleinschreibung und vergibt feste Farben', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.pickTemplate(TPL.free);
    await a.addPlayer('Anna'); await a.addPlayer(' anna '); await a.addPlayer('Ben');
    expect(st.get().players.map(p => p.name)).toEqual(['Anna', 'Ben']);
    expect(st.get().players[0].color).not.toBe(st.get().players[1].color);
    a.start();
    expect(seated(st.get().game!).map(p => p.color)).toEqual(st.get().players.map(p => p.color));
  });
  it('merkt sich die letzte Auswahl für die nächste Partie', async () => {
    const { st, a } = await setup('free', ['A', 'B']);
    a.goHome(); a.pickTemplate(TPL.t500);
    expect(st.get().selected).toEqual(['id1', 'id2']);
  });
});

describe('Eigene Spiele bearbeiten und löschen', () => {
  it('ändert die Vorlage, behält den Schlüssel und lässt laufende Partien unberührt', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openSetup(true); a.updateSetup({ name: 'Wohnzimmer' }); a.setupNext();
    await a.addPlayer('A'); a.start();
    const key = st.get().templates[0].key;
    a.goHome(); a.editTemplate(st.get().templates[0]);
    expect(st.get().setup.name).toBe('Wohnzimmer');
    a.updateSetup({ name: 'Küche', win: 'low' }); a.saveSetupHome();
    expect(st.get().templates[0]).toMatchObject({ key, name: 'Küche', win: 'low', version: 2 });
    expect(st.get().game!.game.rules).toMatchObject({ name: 'Wohnzimmer', win: 'high' });
    a.editTemplate(st.get().templates[0]); a.saveSetupHome();
    expect(st.get().templates[0].version).toBe(2);
  });
  it('löscht weich und legt die Vorlage beim Beenden nicht neu an', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openSetup(true); a.updateSetup({ name: 'Garten' }); a.setupNext();
    await a.addPlayer('A'); a.start();
    a.roundGo(); a.add(5); a.next();
    const key = st.get().templates[0].key;
    a.goHome(); a.deleteTemplate(key);
    expect(st.get().templates).toHaveLength(0);
    expect(mem.templates[0].deletedAt).toBeTruthy();
    a.finishGame();
    expect(st.get().templates).toHaveLength(0);
    expect(st.get().history[0].name).toBe('Garten');
  });
});

describe('Notizfelder', () => {
  it('zählen nicht zur Summe, bleiben beim Ändern der Punkte erhalten und landen im Ergebnis', async () => {
    const { st, a, mem } = await setup('free', ['A', 'B']);
    a.setGameNotes(['Straße', ' ', 'Straße']);
    expect(st.get().game!.game.rules.params?.notes).toEqual(['Straße']);
    a.roundGo(); a.add(10);
    a.selectField('n:Straße'); a.digit(2); a.next();
    expect(st.get().edit?.field).toBeUndefined();
    a.digit(5);
    const g = st.get().game!, r = liveRounds(g)[0];
    expect(totals(g).id1).toBe(5);
    expect(fieldOf(g, r.id, 'id1', 'n:Straße')).toBe(2);
    a.next(); a.add(3); a.next();
    a.finishGame();
    expect(mem.results.find(x => x.playerId === 'id1')!.extra).toMatchObject({ 'n:Straße': 2 });
    expect(r).toBeTruthy();
  });
});

describe('Arschloch', () => {
  it('verteilt Rollen per Antippen, der Letzte bleibt automatisch übrig, erneutes Antippen nimmt heraus', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'arschloch')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start();
    a.roundGo();
    expect(st.get().sheet).toBe('ranks');
    a.rankTap('id2'); a.rankTap('id1');
    expect(st.get().sheet).toBeNull();
    expect(totals(st.get().game!)).toEqual({ id1: 0, id2: 2, id3: -2 });
    a.roundGo(); a.rankTap('id3'); a.rankTap('id3');
    expect(st.get().sheet).toBe('ranks');
    a.rankTap('id1'); a.rankTap('id3');
    a.finishGame();
    const ex = Object.fromEntries(mem.results.map(r => [r.playerId, r.extra]));
    // Runde 1: B, A, C; Runde 2: A, C, B
    expect(ex.id2).toMatchObject({ praes: 1, arsch: 1, praesStreak: 1 });
    expect(ex.id1).toMatchObject({ praes: 1, arsch: 0 });
    expect(ex.id3).toMatchObject({ praes: 0, arsch: 1 });
  });  it('das Arschloch der letzten Runde gibt', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'arschloch')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D']) await a.addPlayer(n);
    a.start();
    expect(dealerOf(st.get().game!)?.id).toBe('id1');
    a.roundGo(); a.rankTap('id3'); a.rankTap('id1'); a.rankTap('id4');
    expect(dealerOf(st.get().game!)?.id).toBe('id2');
    a.roundGo(); a.rankTap('id2'); a.rankTap('id1'); a.rankTap('id3');
    expect(dealerOf(st.get().game!)?.id).toBe('id4');
  });
});

describe('Kniffel im Block', () => {
  it('Feld antippen öffnet die Auswahl im Block, auch bei der Chance; danach sagt die App, wer dran ist', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' as const }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'kniffel')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.start();
    const rounds = liveRounds(st.get().game!), einser = rounds[0], chance = rounds[rounds.length - 1];
    a.openPad(einser.id, 'id1');
    expect(st.get()).toMatchObject({ sheet: 'catpick', pad: false, page: -1, edit: { playerId: 'id1' } });
    a.pick(3);
    expect(st.get()).toMatchObject({ sheet: null, edit: null, fromOverview: false });
    expect(st.get().toast?.text).toBe('B ist dran');
    a.openPad(chance.id, 'id2');
    expect(st.get()).toMatchObject({ sheet: 'catpick', pad: false });
    a.pick(22);
    expect(st.get()).toMatchObject({ sheet: null, edit: null });
    expect(totals(st.get().game!)).toEqual({ id1: 3, id2: 22 });
    expect(lowerSum(st.get().game!, 'id2')).toBe(22);
  });
});

describe('Kniffel ohne Spielerseiten', () => {
  it('Zug öffnet die Kategorien des Spielers, auch ohne Block-Einstellung; keine Einzelseiten', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'kniffel')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.start();
    a.roundGo();
    expect(st.get()).toMatchObject({ sheet: 'catturn', page: -1, edit: { playerId: 'id1' } });
    const einser = liveRounds(st.get().game!)[0];
    a.openPad(einser.id, 'id1');
    expect(st.get()).toMatchObject({ sheet: 'catpick', page: -1 });
    a.pick(4);
    expect(st.get()).toMatchObject({ sheet: null, page: -1, edit: null });
    a.goPage(1);
    expect(st.get().page).toBe(-1);
    expect(totals(st.get().game!)).toEqual({ id1: 4, id2: 0 });
  });
});

describe('Binokel im Block', () => {
  async function binokel() {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' as const }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'binokel')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start(); return { st, a };
  }
  it('Wer spielt mit Gebot, dann Meldungen und Stiche im Block; Verfehlt zählt das Gebot doppelt negativ', async () => {
    const { st, a } = await binokel();
    expect(dealerOf(st.get().game!)?.id).toBe('id1');
    a.roundGo();
    expect(st.get().sheet).toBe('bidder');
    a.setBidder('id2', 250);
    expect(st.get()).toMatchObject({ sheet: null, pad: true, edit: { playerId: 'id1', field: 'meld' } });
    a.add(20); a.next(); a.add(100); a.next(); a.add(40); a.next();
    expect(st.get().pad).toBe(false);
    a.roundGo();
    expect(st.get()).toMatchObject({ pad: true, edit: { playerId: 'id1', field: 'play' } });
    a.add(50); a.next();
    a.add(100); a.binokelOut(2);
    a.add(60); a.next();
    const g = st.get().game!, r = liveRounds(g)[0];
    expect(totals(g)).toEqual({ id1: 70, id2: -500, id3: 100 });
    expect(gebotOf(g, r.id)).toEqual({ playerId: 'id2', gebot: 250 });
    expect(outOf(g, r.id, 'id2')).toBe(2);
    expect(dealerOf(g)?.id).toBe('id2');
  });
  it('Abgehen schon bei den Meldungen: die anderen behalten ihre Meldung, Stiche bleiben leer; ohne Gebot geht es direkt zu den Meldungen', async () => {
    const { st, a } = await binokel();
    a.roundGo(); a.setBidder('id1', 200);
    a.binokelOut(1);
    expect(st.get().edit).toMatchObject({ playerId: 'id2', field: 'meld' });
    const g = st.get().game!, r = liveRounds(g)[0];
    expect(scoreOf(g, r.id, 'id1')).toBe(-200);
    expect(outOf(g, r.id, 'id1')).toBe(1);
    a.add(40); a.next(); a.add(20); a.next();
    const g2 = st.get().game!;
    expect(roundFull(g2, r.id)).toBe(true);
    expect(fieldOf(g2, r.id, 'id2', 'play')).toBeNull();
    expect(totals(g2)).toEqual({ id1: -200, id2: 40, id3: 20 });
    a.roundGo(); expect(st.get().sheet).toBe('bidder');
    a.setBidder(null, null);
    expect(st.get()).toMatchObject({ sheet: null, pad: true, edit: { ref: 'new', field: 'meld' } });
  });
});

describe('Doppelkopf und Schafkopf im Block', () => {
  it('Doppelkopf zu fünft: der Geber setzt aus; Bock danach verdoppelt die nächsten Runden', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' as const }); const a = st.actions;
    await a.init();
    const t = GAMES.find(g => g.template.key === 'doppelkopf')!.template;
    a.openGame({ ...t, params: { ...t.params, bock: true } }); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D', 'E']) await a.addPlayer(n);
    a.start(); a.roundGo();
    expect(st.get().sheet).toBe('deal');
    a.setDeal({ declarers: ['id2', 'id3'], kind: 0, value: 2, won: true, bockAdd: true });
    expect(totals(st.get().game!)).toEqual({ id1: 0, id2: 2, id3: 2, id4: -2, id5: -2 });
    a.roundGo(); a.setDeal({ declarers: ['id3'], kind: 1, value: 1, won: false });
    // Bockrunde: doppelt; Geber B setzt aus, Solo C verliert dreifach
    expect(totals(st.get().game!)).toEqual({ id1: 2, id2: 2, id3: -4, id4: 0, id5: 0 });
  });
  it('Schafkopf: Sauspiel mit Schneider, die Summe ist immer 0', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' as const }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'schafkopf')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D']) await a.addPlayer(n);
    a.start(); a.roundGo(); a.setDeal({ declarers: ['id1', 'id4'], kind: 0, value: 20, won: false });
    const tt = totals(st.get().game!);
    expect(tt).toEqual({ id1: -20, id2: 20, id3: 20, id4: -20 });
    expect(Object.values(tt).reduce((x, y) => x + y, 0)).toBe(0);
  });
});

describe('Chic am Tisch', () => {
  it('Antippen gibt je einen Deckel, in der zweiten Phase zurück; Sonderknöpfe wirken auf den nächsten Tipp', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'chic')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start();
    for (let k = 0; k < 13; k++) a.tableTap(k < 7 ? 'id1' : 'id2');
    let ts = tokenState(st.get().game!);
    expect([ts.hold.id1, ts.hold.id2, ts.middle, ts.phase]).toEqual([7, 6, 0, 2]);
    expect(ts.out.id3).toBe(true);
    a.setChicMode('loss'); a.tableTap('id1');
    expect(tokenState(st.get().game!).chic.id1).toBe(1);
    for (let k = 0; k < 6; k++) a.tableTap('id2');
    ts = tokenState(st.get().game!);
    expect(ts.loser).toBe('id1');
    expect(st.get().chicMode).toBeNull();
  });
});

describe('Otter im Spiel', () => {
  it('brav: sachliche Meldung; atzig: Spruch mit Otter', async () => {
    for (const level of ['brav', 'atzig'] as const) {
      const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getQuip: () => level }); const a = st.actions;
      await a.init(); a.openGame(GAMES.find(g => g.template.key === 'chic')!.template); a.toPlayers();
      for (const n of ['A', 'B']) await a.addPlayer(n);
      a.start(); a.setChicMode('loss'); a.tableTap('id1');
      const t = st.get().toast!;
      if (level === 'brav') expect(t).toMatchObject({ text: 'A zahlt die Runde' });
      else { expect(t.otter).toBe(true); expect(t.text).toContain('A'); }
    }
  });
});

describe('Spieler im Reiter Spieler', () => {
  it('legt an, ohne auszuwählen; doppelte Namen gibt es nicht', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); await a.addPlayer(' Lena ', false);
    expect(st.get().players.map(p => p.name)).toEqual(['Lena']);
    expect(st.get().selected).toEqual([]);
    await a.addPlayer('lena', false);
    expect(st.get().players).toHaveLength(1);
    expect(st.get().toast?.text).toBe('Lena gibt es schon');
  });
});

describe('Turnier', () => {
  it('Duelle: auslosen, Partie für den Tisch spielen, Sieger rückt vor, von Hand entscheiden, Turniersieger', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init();
    a.openGame(GAMES.find(g => g.template.key === 'uno')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D']) await a.addPlayer(n);
    a.goHome();
    const ev = a.startEvent('Pokal', 'turnier')!;
    expect(st.get().events.find(e => e.id === ev.id)?.kind).toBe('turnier');
    a.bracketCreate(ev.id, ['id1', 'id2', 'id3', 'id4'], { size: 2, advance: 1, bestOf: 1 });
    const b0 = st.get().events.find(e => e.id === ev.id)!.bracket!;
    const [m1, m2] = b0.rounds[0].matches;
    // Duell 1 als echte Partie Skyjo
    a.bracketPlay(ev.id, m1.id, GAMES.find(g => g.template.key === 'romme')!.template);
    expect(st.get().game!.game.matchId).toBe(m1.id);
    expect(seated(st.get().game!).map(p => p.id)).toEqual(['id1', 'id2']);
    a.roundGo(); a.setValue(0); a.next(); a.add(30); a.next();
    a.finishGame();
    let b = st.get().events.find(e => e.id === ev.id)!.bracket!;
    expect(b.rounds[0].matches[0].winners).toEqual(['id1']);
    a.bracketWinners(ev.id, m2.id, ['id4']);
    b = st.get().events.find(e => e.id === ev.id)!.bracket!;
    expect(b.rounds[1].matches[0].players).toEqual(['id1', 'id4']);
    a.bracketWinners(ev.id, b.rounds[1].matches[0].id, ['id4']);
    expect(st.get().toast?.text).toBe('D gewinnt das Turnier');
  });
  it('Teams: Teams treten am Tisch an, die Partie zählt für das Team, der Titel für jedes Mitglied', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init();
    a.openGame(GAMES.find(g => g.template.key === 'uno')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D']) await a.addPlayer(n);
    a.goHome();
    const ev = a.startEvent('Teampokal', 'turnier')!;
    const teams = [{ id: 'team-x-0', name: 'A & B', color: '#f3a98f', members: ['id1', 'id2'] }, { id: 'team-x-1', name: 'C & D', color: '#86cbb8', members: ['id3', 'id4'] }];
    a.bracketCreate(ev.id, ['team-x-0', 'team-x-1'], { size: 2, advance: 1, bestOf: 1, teams });
    const m = st.get().events.find(e => e.id === ev.id)!.bracket!.rounds[0].matches[0];
    expect(m.players).toEqual(['team-x-0', 'team-x-1']);
    a.bracketPlay(ev.id, m.id, GAMES.find(g => g.template.key === 'romme')!.template);
    const g = st.get().game!;
    expect(seated(g).map(p => p.id)).toEqual(['team-x-0', 'team-x-1']);
    expect(g.game.teams!.map(x => x.members)).toEqual([['id1', 'id2'], ['id3', 'id4']]);
    a.roundGo(); a.setValue(0); a.next(); a.add(30); a.next();
    a.finishGame();
    const b = st.get().events.find(e => e.id === ev.id)!.bracket!;
    expect(b.rounds[0].matches[0].winners).toEqual(['team-x-0']);
    expect(champion(b)).toBe('team-x-0');
    expect(tournamentLines(st.get().events, 'id2')[0]).toMatchObject({ champ: true, place: 1 });
    expect(tournamentLines(st.get().events, 'id4')[0]).toMatchObject({ champ: false, place: 2 });
  });
  it('Fertige Partie von einem anderen Gerät bekommt ihr Endergebnis', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init();
    a.openGame(GAMES.find(g => g.template.key === 'romme')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.start(); a.roundGo(); a.setValue(0); a.next(); a.add(30); a.next();
    a.finishGame();
    const done = mem.last()!; expect(done.game.status).toBe('finished');
    // So sieht es auf dem Gerät des Freundes aus: Partie da, Endergebnis fehlt
    mem.results.length = 0;
    mem.repo.loadUnsettled = async () => (mem.results.length ? [] : [done]);
    expect(await a.settleRemote()).toBe(1);
    expect(mem.results.map(r => [r.playerId, r.place])).toEqual([['id1', 1], ['id2', 2]]);
    expect(await a.settleRemote()).toBe(0);
  });
  it('Turnierpartie von einem anderen Gerät: Ergebnis kommt in den Baum, doppelt zählt nicht', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init();
    a.openGame(GAMES.find(g => g.template.key === 'uno')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.goHome();
    const ev = a.startEvent('Pokal', 'turnier')!;
    a.bracketCreate(ev.id, ['id1', 'id2'], { size: 2, advance: 1, bestOf: 1 });
    const m = st.get().events.find(e => e.id === ev.id)!.bracket!.rounds[0].matches[0];
    // Fertige Partie, die Lena auf ihrem Gerät eingetragen hat
    mem.repo.loadHistory = async () => [{ id: 'fremd', key: 'uno', name: 'Uno', finishedAt: '2026-01-02T00:00:00.000Z', eventId: ev.id, matchId: m.id,
      results: [{ playerId: 'id2', total: 10, place: 1 }, { playerId: 'id1', total: 0, place: 2 }] }];
    await a.applyShared('fremd');
    const b = st.get().events.find(e => e.id === ev.id)!.bracket!;
    expect(b.rounds[0].matches[0].winners).toEqual(['id2']);
    expect(st.get().toast?.text).toBe('B gewinnt das Turnier');
    await a.applyShared('fremd');
    expect(st.get().events.find(e => e.id === ev.id)!.bracket!.rounds[0].matches[0].games).toEqual(['fremd']);
  });
});

describe('Uno und Phase 10 im Block', () => {
  const blockPrefs = () => ({ ...memPrefs(), getMode: () => 'block' as const });
  it('Uno: Sieger wählen, nur er trägt im Block ein, dann zurück; Geber rotiert', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), blockPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'uno')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start();
    expect(dealerOf(st.get().game!)?.id).toBe('id1');
    a.roundGo(); expect(st.get().sheet).toBe('winner');
    a.pickWinner('id2');
    expect(st.get()).toMatchObject({ pad: true, page: -1, edit: { playerId: 'id2' } });
    a.add(50); a.add(20); a.next();
    expect(st.get()).toMatchObject({ pad: false, edit: null, fromOverview: false });
    expect(totals(st.get().game!)).toEqual({ id1: 0, id2: 70, id3: 0 });
    expect(dealerOf(st.get().game!)?.id).toBe('id2');
  });
  it('Phase 10: im Block eintragen und Phase abhaken', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), blockPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'phase10')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.start(); a.roundGo();
    expect(st.get()).toMatchObject({ pad: true, edit: { playerId: 'id1' } });
    a.setValue(0); a.togglePhase(); a.next();
    a.add(25); a.next();
    const g = st.get().game!, r = liveRounds(g)[0];
    expect(phaseIn(g, r.id, 'id1')).toBe(true);
    expect(phaseIn(g, r.id, 'id2')).toBe(false);
    expect(phaseAt(g, 1, 'id1')).toBe(2);
    expect(phaseAt(g, 1, 'id2')).toBe(1);
  });
});

describe('Erstellungsmodus: Wertung, Nullsumme, eigene Tasten', () => {
  async function fresh() {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); return { mem, st, a };
  }
  it('Zwei Werte je Runde: Summe zählt', async () => {
    const { st, a } = await fresh();
    a.openSetup(true); a.updateSetup({ name: 'Tichu', kind: 'split', splitNames: ['Ansage', 'Karten'] }); a.setupNext();
    await a.addPlayer('A'); await a.addPlayer('B'); a.start();
    expect(st.get().game!.game.rules.params?.split?.map(f => f.label)).toEqual(['Ansage', 'Karten']);
    a.roundGo(); a.add(100); a.next(); a.add(-100); a.next();
    a.roundGo(); a.add(30); a.next(); a.add(70); a.next();
    // id1 ist die Vorlage, die Spieler beginnen bei id2
    expect(totals(st.get().game!)).toEqual({ id2: 130, id3: -30 });
  });
  it('Rang je Runde: Rollen wie bei Arschloch', async () => {
    const { st, a } = await fresh();
    a.openSetup(true); a.updateSetup({ name: 'Bohnanza', kind: 'rank' }); a.setupNext();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start();
    expect(st.get().game!.game.rules).toMatchObject({ scoring: 'rank', win: 'high', players: { min: 3 } });
    a.roundGo(); a.rankTap('id4'); a.rankTap('id2');
    expect(totals(st.get().game!)).toEqual({ id2: 0, id3: -2, id4: 2 });
  });
  it('Nullsumme mit Ausgleich und eigene Tasten bleiben beim Bearbeiten erhalten', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(true); a.updateSetup({ name: 'Skat-Liste', zeroSum: true, keys: [{ label: 'Grand', op: 'add', v: 24 }] }); a.saveNewTemplate();
    const t = mem.templates[0];
    expect(t.params).toMatchObject({ zeroSum: true, keys: [{ label: 'Grand', op: 'add', v: 24 }] });
    expect(st.get().setup).toMatchObject({ kind: 'points', zeroSum: true });
    a.updateSetup({ name: 'Skat' }); a.saveSetupHome();
    expect(mem.templates[0].params).toMatchObject({ zeroSum: true, keys: [{ label: 'Grand' }] });
  });
  it('Kopie von Wizard behält ihre Wertung beim Bearbeiten', async () => {
    const { st, a } = await fresh();
    a.customizeGame(GAMES.find(g => g.template.key === 'wizard')!.template);
    a.updateSetup({ name: 'Wizard Haus' }); a.saveSetupHome();
    expect(st.get().templates[0]).toMatchObject({ scoring: 'bids', name: 'Wizard Haus' });
  });
});

describe('Teams', () => {
  it('bildet Teams aus einzelnen Spielern; Mitglieder bekommen Platz und Punkte ihres Teams', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.pickTemplate(TPL.free);
    for (const n of ['Anna', 'Ben', 'Clara', 'Dora']) await a.addPlayer(n);
    a.setTeamMode(true);
    expect(st.get().teamOf).toEqual({ id1: 0, id2: 1, id3: 0, id4: 1 });
    a.start();
    const g = st.get().game!;
    expect(seated(g).map(p => p.name)).toEqual(['Anna & Clara', 'Ben & Dora']);
    a.roundGo(); a.add(30); a.next(); a.add(10); a.next();
    a.deletePlayer('id3');
    expect(st.get().toast?.text).toBe('Clara spielt gerade mit');
    a.finishGame();
    const r = Object.fromEntries(mem.results.map(x => [x.playerId, [x.place, x.total]]));
    expect(r).toEqual({ id1: [1, 30], id3: [1, 30], id2: [2, 10], id4: [2, 10] });
    expect(st.get().history[0].results).toHaveLength(4);
  });
  it('braucht mindestens zwei Teams; Spieler wechseln per Antippen', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.pickTemplate(TPL.free);
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.setTeamMode(true); a.cycleTeam('id2');
    a.start();
    expect(st.get().game).toBeNull();
    a.cycleTeam('id2'); a.addTeam(); a.start();
    expect(seated(st.get().game!).map(p => p.name)).toEqual(['A', 'B']);
  });
  it('mehr als zwei Teams und bei jedem Spiel, auch Kniffel', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'kniffel')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) await a.addPlayer(n);
    a.setTeamMode(true); a.addTeam();
    expect(st.get().teamCount).toBe(3);
    expect(Object.values(st.get().teamOf)).toEqual([0, 1, 2, 0, 1, 2]);
    a.removeTeam(); a.removeTeam();
    expect(st.get().teamCount).toBe(2);
    a.addTeam(); a.start();
    expect(seated(st.get().game!).map(p => p.name)).toEqual(['A & D', 'B & E', 'C & F']);
    expect(st.get().game!.game.rules.scoring).toBe('categories');
  });
});

describe('Spieler löschen', () => {
  it('nicht während er mitspielt; danach weg aus Auswahl und Liste, Name bleibt im Verlauf', async () => {
    const { st, a, mem } = await setup('free', ['Anna', 'Ben']);
    a.roundGo(); a.add(5); a.next(); a.add(3); a.next();
    a.deletePlayer('id2');
    expect(st.get().players).toHaveLength(2);
    expect(st.get().toast?.text).toBe('Ben spielt gerade mit');
    a.finishGame();
    a.deletePlayer('id2');
    expect(st.get().players.map(p => p.name)).toEqual(['Anna']);
    expect(st.get().formerPlayers.map(p => p.name)).toEqual(['Ben']);
    expect(st.get().history[0].results.map(r => r.playerId)).toContain('id2');
    expect(mem.repo).toBeTruthy();
    a.pickTemplate(TPL.free);
    expect(st.get().selected).toEqual(['id1']);
  });
});

describe('Freund eines früheren Kontos', () => {
  it('lässt sich löschen, ein Freund des angemeldeten Kontos nicht', async () => {
    const { st, a } = await setup('free', ['Anna']);
    await a.ensureFriendPlayers([{ id: 'u-simon', name: 'Simon', color: null }, { id: 'u-lena', name: 'Lena', color: null }]);
    const id = (n: string) => st.get().players.find(p => p.name === n)!.id;
    a.deletePlayer(id('Simon'));
    expect(st.get().players.some(p => p.name === 'Simon')).toBe(true); // Freund: gesperrt
    // anderes Konto: nur noch Lena ist befreundet
    await a.ensureFriendPlayers([{ id: 'u-lena', name: 'Lena', color: null }]);
    a.deletePlayer(id('Simon'));
    expect(st.get().players.some(p => p.name === 'Simon')).toBe(false);
    a.deletePlayer(id('Lena'));
    expect(st.get().players.some(p => p.name === 'Lena')).toBe(true);
  });
});

describe('Laufende Partie beim Neustart', () => {
  it('parkt die laufende Partie beim Neustart und setzt beide fort', async () => {
    const { st, a, mem } = await setup('free', ['A', 'B']);
    a.roundGo(); a.add(10); a.next(); a.add(5); a.next();
    const first = st.get().game!.game.id;
    a.goHome(); a.pickTemplate(TPL.t500); a.start();
    const second = st.get().game!.game.id;
    expect(second).not.toBe(first);
    expect(st.get().parked.map(x => x.game.id)).toEqual([first]);
    a.roundGo(); a.add(7); a.next();
    a.goHome(); a.resume(first);
    expect(st.get().game!.game.id).toBe(first);
    expect(st.get().parked.map(x => x.game.id)).toEqual([second]);
    expect(st.get().screen).toBe('game');
    expect(totals(st.get().game!).id1).toBe(10);
    a.finishGame();
    expect(st.get().history[0].id).toBe(first);
    expect(st.get().parked.map(x => x.game.id)).toEqual([second]);
    a.resume(second);
    expect(st.get().game!.game.id).toBe(second);
    expect(mem.saves()).toBeGreaterThan(0);
  });
  it('parkt auch eine Partie, in der nur ein Haken gesetzt ist', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'phase10')!.template); a.toPlayers();
    await a.addPlayer('A'); await a.addPlayer('B'); a.start();
    a.roundGo(); a.togglePhase();
    a.goHome(); a.pickTemplate(TPL.free); a.start();
    expect(st.get().parked).toHaveLength(1);
  });
  it('verwirft eine leere laufende Partie beim Neustart, statt sie zu parken', async () => {
    const { st, a, mem } = await setup('free', ['A']);
    a.goHome(); a.pickTemplate(TPL.t500); a.start();
    expect(st.get().parked).toHaveLength(0);
    expect(st.get().game!.game.rules.key).toBe('t500');
    expect(mem.last()!.game.rules.key).toBe('t500');
  });
  it('benennt Spieler um, auch in der laufenden Partie', async () => {
    const { st, a } = await setup('free', ['Anna', 'Ben']);
    a.renamePlayer('id1', 'Anne');
    expect(st.get().players[0].name).toBe('Anne');
    expect(seated(st.get().game!)[0].name).toBe('Anne');
    a.renamePlayer('id2', 'anne');
    expect(st.get().players[1].name).toBe('Ben');
  });
  it('ändert Farbe und Foto, das Foto bleibt aus der Partie heraus', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); await a.addPlayer('Anna', false); await a.addPlayer('Ben', false);
    a.setPlayerPhoto('id1', 'data:image/jpeg;base64,AAAA');
    a.setPlayerColor('id2', '#bba8e6');
    expect(st.get().players[0].photo).toBe('data:image/jpeg;base64,AAAA');
    a.pickTemplate(TPL.free); a.toggleSelect('id1'); a.toggleSelect('id2'); a.start();
    expect(st.get().game!.players.every(p => !('photo' in p))).toBe(true);
    a.setPlayerColor('id1', '#97c4e3');
    expect(seated(st.get().game!)[0].color).toBe('#97c4e3');
    expect(mem.last()!.players[0].color).toBe('#97c4e3');
    a.setPlayerPhoto('id1', null);
    expect(st.get().players[0].photo).toBeNull();
  });
  it('markiert genau einen Spieler als „Das bin ich“', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); await a.addPlayer('Anna', false); await a.addPlayer('Ben', false);
    a.setSelf('id1');
    expect(st.get().players.filter(p => p.self).map(p => p.name)).toEqual(['Anna']);
    a.setSelf('id2');
    expect(st.get().players.filter(p => p.self).map(p => p.name)).toEqual(['Ben']);
    a.setSelf(null);
    expect(st.get().players.some(p => p.self)).toBe(false);
    await a.addSelf('Clara');
    expect(st.get().players.find(p => p.self)?.name).toBe('Clara');
    await a.addSelf('anna');
    expect(st.get().players.find(p => p.self)?.name).toBe('Anna');
    expect(st.get().players).toHaveLength(3);
  });
});

describe('Ende', () => {
  it('bietet nach Erreichen des Ziels das Ergebnis an und beendet die Partie', async () => {
    const { st, a, mem } = await setup('t500', ['A', 'B']);
    a.roundGo(); type(a, 600); a.next(); type(a, 10); a.next();
    a.roundGo();
    expect(st.get().sheet).toBe('result');
    a.finishGame();
    expect(st.get().game).toBeNull();
    expect(mem.last()!.game.status).toBe('finished');
    expect(st.get().screen).toBe('home');
  });
  it('setzt beim Wechsel von Gewinner-Regel einen Rückgängig-Schritt', async () => {
    const { st, a } = await setup('free', ['A']);
    a.setWin('low');
    expect(st.get().game!.game.rules.win).toBe('low');
    a.undo();
    expect(st.get().game!.game.rules.win).toBe('high');
  });
});

describe('Freies Spiel', () => {
  async function fresh() {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); return { mem, st, a };
  }
  it('übernimmt Gewinner, Ende und Zählschritte in die Partie', async () => {
    const { st, a } = await fresh();
    a.openSetup();
    a.updateSetup({ name: 'Rommé bei Oma', win: 'low', end: { type: 'target', value: 300 }, steps: [10, 5, 25] });
    a.setupNext();
    expect(st.get().screen).toBe('players');
    await a.addPlayer('A'); a.start();
    const rules = st.get().game!.game.rules;
    expect(rules).toMatchObject({ name: 'Rommé bei Oma', win: 'low', end: { type: 'target', value: 300 }, custom: true });
    expect(rules.params?.steps).toEqual([5, 10, 25]);
  });
  it('speichert die Vorlage beim Start, wenn gewünscht', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(); a.updateSetup({ name: 'Mein Spiel', save: true }); a.setupNext();
    await a.addPlayer('A'); a.start();
    expect(st.get().templates.map(t => t.name)).toEqual(['Mein Spiel']);
    expect(mem.templates).toHaveLength(1);
    expect(mem.templates[0].lastUsedAt).toBeTruthy();
    expect(mem.templates[0].key).toBe(st.get().game!.game.rules.key);
  });
  it('Freies Spiel bleibt eine Einmal-Partie: keine Vorlage, aber im Verlauf', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(); a.setupNext();
    await a.addPlayer('A'); a.start();
    a.roundGo(); a.add(5); a.next();
    a.finishGame();
    expect(mem.templates).toHaveLength(0);
    expect(st.get().history).toHaveLength(1);
    expect(st.get().toast?.text).toBe('Partie gespeichert');
  });
  it('Eigene Endwertung: nur das Ergebnis, nach Platz gewertet', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(true, 'result'); a.updateSetup({ name: 'Azul', unit: 'Platz', notes: ['Reihen'] }); a.setupNext();
    await a.addPlayer('A'); await a.addPlayer('B'); a.start();
    const r = st.get().game!.game.rules;
    expect(r).toMatchObject({ win: 'low', end: { type: 'rounds', value: 1 }, params: { resultOnly: true, unit: 'Platz', notes: ['Reihen'] } });
    expect(r.params?.quick?.[0]).toMatchObject({ label: '1.', op: 'set', v: 1 });
    a.roundGo(); a.setValue(2); a.next(); a.setValue(1); a.next();
    expect(ranking(st.get().game!)[0].player.name).toBe('B');
    a.goHome(); a.editTemplate(mem.templates[0]);
    expect(st.get().setup).toMatchObject({ mode: 'result', unit: 'Platz' });
    a.updateSetup({ unit: 'Punkte', win: 'high' }); a.saveSetupHome();
    expect(st.get().templates[0]).toMatchObject({ win: 'high', params: { resultOnly: true, unit: 'Punkte' } });
    expect(st.get().templates[0].params?.quick).toBeUndefined();
  });
  it('Festes Spiel anpassen: Kopie mit eigenem Schlüssel, Regeln und Schnelltasten bleiben, Original unverändert', async () => {
    const { st, a, mem } = await fresh();
    const romme = GAMES.find(g => g.template.key === 'romme')!.template;
    a.customizeGame(romme);
    const c = st.get().templates[0];
    expect(c).toMatchObject({ name: 'Rommé eigen', custom: true, scoring: 'rounds', win: 'low', params: { base: 'romme' } });
    expect(c.key).not.toBe('romme');
    expect(st.get().setupEditing).toBe(true);
    a.updateSetup({ name: 'Rommé bei Oma', notes: ['Joker'] }); a.saveSetupHome();
    const saved = mem.templates.find(t => t.key === c.key)!;
    expect(saved).toMatchObject({ name: 'Rommé bei Oma', params: { base: 'romme', notes: ['Joker'] } });
    expect(saved.params?.quick?.[0]).toMatchObject({ label: 'Raus' });
    expect(romme.name).toBe('Rommé');
  });
  it('Kniffel anpassen: Kategorien und Bonus ändern, Partie spielt mit dem neuen Zettel', async () => {
    const { st, a, mem } = await fresh();
    a.customizeGame(GAMES.find(g => g.template.key === 'kniffel')!.template);
    const c = st.get().templates[0];
    expect(st.get().setup.cats).toHaveLength(13);
    const cats = st.get().setup.cats.filter(x => x.label !== 'Chance').map(x => (x.label === 'Full House' ? { ...x, fixed: 30 } : x));
    a.updateSetup({ cats: [...cats, { label: 'Doppel-Kniffel', section: 'low', fixed: 100 }, { label: 'Zwillinge', section: 'up', quick: [7, 14, 21, 28, 35] }], bonus: { at: 70, value: 50 } });
    a.saveSetupHome();
    const saved = mem.templates.find(t => t.key === c.key)!;
    const labels = saved.params!.categories!.map(x => x.label);
    expect(labels).toHaveLength(14);
    expect(labels.indexOf('Zwillinge')).toBe(6);
    expect(labels).not.toContain('Chance');
    expect(saved.params!.categories!.find(x => x.label === 'Full House')).toMatchObject({ fixed: 30 });
    expect(saved).toMatchObject({ scoring: 'categories', params: { bonus: { at: 70, value: 50 }, base: 'kniffel' } });
    expect(saved.params?.steps).toBeUndefined();
    a.toPlayers(); await a.addPlayer('A'); a.start();
    expect(liveRounds(st.get().game!).map(r => r.cat?.label)).toEqual(labels);
  });
  it('Kopie von Siedler behält Einheit und Schnelltasten', async () => {
    const { st, a } = await fresh();
    a.customizeGame(GAMES.find(g => g.template.key === 'siedler')!.template);
    a.updateSetup({ notes: ['Häfen'] }); a.saveSetupHome();
    expect(st.get().templates[0].params).toMatchObject({ resultOnly: true, unit: 'Siegpunkte', notes: ['Häfen'] });
    expect(st.get().templates[0].params?.quick?.length).toBeGreaterThan(0);
  });
  it('Eigene Vorlage erstellen speichert sofort, mit Notizfeldern', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(true); a.updateSetup({ name: 'Carcassonne', notes: ['Wiesen'] }); a.setupNext();
    await a.addPlayer('A'); a.start();
    expect(mem.templates[0]).toMatchObject({ name: 'Carcassonne', params: { notes: ['Wiesen'] } });
    expect(st.get().game!.game.rules.params?.notes).toEqual(['Wiesen']);
  });
  it('spielt eine gespeicherte Vorlage erneut mit demselben Schlüssel', async () => {
    const { st, a, mem } = await fresh();
    a.openSetup(true); a.updateSetup({ name: 'X' }); a.setupNext(); await a.addPlayer('A'); a.start();
    const key = st.get().game!.game.rules.key;
    a.finishGame();
    expect(st.get().toast?.text).toBe('Partie gespeichert');
    a.pickTemplate(st.get().templates[0]); a.start();
    expect(st.get().game!.game.rules.key).toBe(key);
    expect(mem.templates).toHaveLength(1);
  });
  it('führt von der Spielerauswahl zurück zu den Einstellungen, solange die Vorlage neu ist', async () => {
    const { st, a } = await fresh();
    a.openSetup(); a.setupNext(); a.playersBack();
    expect(st.get().screen).toBe('setup');
  });
});

describe('Feste Spiele', () => {
  it('Rommé im Block: Runde direkt im Block eintragen, Spieler für Spieler; Umschalten auf Einzelseiten', async () => {
    let mode = 'block';
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => mode as 'block', setMode: (_k, m) => { mode = m; } }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'romme')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start(); a.roundGo();
    expect(st.get()).toMatchObject({ pad: true, page: -1, edit: { playerId: 'id1' } });
    a.setValue(0); a.next();
    expect(st.get().edit?.playerId).toBe('id2');
    a.add(20); a.add(5); a.mul(2); a.next();
    a.add(10); a.next();
    expect(st.get().pad).toBe(false);
    expect(totals(st.get().game!)).toEqual({ id1: 0, id2: 50, id3: 10 });
    a.switchEntry('romme');
    expect(mode).toBe('simple');
    expect(st.get()).toMatchObject({ pad: true, page: -1, edit: { playerId: 'id1' } });
  });
  it('Wizard-Ansageleiste wandert nicht in die nächste Partie (Rommé)', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'wizard')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start(); a.roundGo();
    expect(st.get().bidBar).not.toBeNull();
    a.goHome(); a.openGame(GAMES.find(g => g.template.key === 'romme')!.template); a.start();
    expect(st.get().game!.game.rules.key).toBe('romme');
    expect(st.get().bidBar).toBeNull();
  });
  it('Rommé: Raus, Schnelltasten und ×2, Ende per Option, keine eigene Vorlage', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init();
    a.openGame(GAMES.find(g => g.template.key === 'romme')!.template);
    expect(st.get().screen).toBe('gamepage');
    a.setTemplateEnd({ type: 'target', value: 1000 });
    a.toPlayers(); await a.addPlayer('A'); await a.addPlayer('B');
    a.playersBack(); expect(st.get().screen).toBe('gamepage');
    a.start();
    const g = () => st.get().game!;
    expect(g().game.rules).toMatchObject({ key: 'romme', win: 'low', end: { type: 'target', value: 1000 } });
    a.roundGo(); a.setValue(0); a.next();
    a.add(20); a.add(5); a.mul(2); a.next();
    expect(totals(g())).toEqual({ id1: 0, id2: 50 });
    expect(st.get().page).toBe(-1);
    a.finishGame();
    expect(mem.templates).toHaveLength(0);
    expect(GAMES.find(g => g.template.key === 'romme')!.template.end).toEqual({ type: 'none' });
  });
  it('startet direkt mit den letzten Spielern', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.pickTemplate(TPL.free); await a.addPlayer('A'); await a.addPlayer('B'); a.start(); a.finishGame();
    a.openGame(GAMES.find(g => g.template.key === 'skyjo')!.template);
    expect(st.get().selected).toHaveLength(2);
    a.start();
    expect(st.get().game!.game.rules.key).toBe('skyjo');
  });
});

describe('Wizard', () => {
  async function wiz() {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'wizard')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start();
    return { st, a };
  }
  it('legt 60 ÷ Spieler Runden an und startet im Überblick', async () => {
    const { st } = await wiz();
    expect(liveRounds(st.get().game!)).toHaveLength(20);
    expect(st.get().page).toBe(-1);
  });
  it('führt durch Ansagen, zurück zum Überblick, dann Stiche, und rechnet', async () => {
    const { st, a } = await wiz();
    a.roundGo();
    expect(st.get().page).toBe(1);            // B beginnt, A gibt
    expect(st.get().edit?.field).toBe('bid');
    a.pick(1); expect(st.get().page).toBe(2);
    a.pick(0); expect(st.get().page).toBe(0);
    a.pick(0);
    expect(st.get().page).toBe(-1);
    expect(st.get().toast?.text).toBe('Ansagen komplett');
    a.roundGo();
    expect(st.get().edit?.field).toBe('tricks');
    a.pick(1); a.pick(0); a.pick(0);
    expect(st.get().page).toBe(-1);
    expect(st.get().toast?.text).toBe('Runde 1 komplett');
    expect(totals(st.get().game!)).toEqual({ id1: 20, id2: 30, id3: 20 });
    a.roundGo();
    expect(st.get().page).toBe(2);            // Runde 2: B gibt, C beginnt
    expect(st.get().edit?.field).toBe('bid');
  });
  it('begrenzt Werte auf die Kartenzahl und erlaubt Korrektur über das Feld', async () => {
    const { st, a } = await wiz();
    a.roundGo(); a.digit(7);
    expect(st.get().edit?.buf).toBe('1');
    a.selectField('tricks'); a.digit(0);
    a.selectField('bid'); a.digit(0);
    expect(totals(st.get().game!).id2).toBe(20);
    a.undo();
    expect(totals(st.get().game!).id2).toBe(-10);
  });
  it('öffnet beim Antippen einer Zelle die Spielerseite statt des Ziffernblocks', async () => {
    const { st, a } = await wiz();
    a.openPad(liveRounds(st.get().game!)[0].id, 'id3');
    expect(st.get().pad).toBe(false);
    expect(st.get().page).toBe(2);
  });
});

describe('Weitere Spiele', () => {
  async function play(key: string, names = ['A', 'B', 'C'], end?: Template['end']) {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === key)!.template); if (end) a.setTemplateEnd(end); a.toPlayers();
    for (const n of names) await a.addPlayer(n);
    a.start();
    return { st, a };
  }
  it('Binokel: erst alle Meldungen, dann Stiche; Rundenwert ist die Summe', async () => {
    const { st, a } = await play('binokel');
    a.roundGo();
    expect(st.get().edit).toMatchObject({ field: 'meld', playerId: 'id1' });
    a.add(40); a.next(); a.add(20); a.next(); a.next();
    expect(st.get().page).toBe(-1);
    a.roundGo();
    expect(st.get().edit).toMatchObject({ field: 'play', playerId: 'id1' });
    a.add(50); a.add(50); a.next(); a.add(20); a.next(); a.digit(3); a.digit(0); a.digit(0); a.mul(-2); a.next();
    const g = st.get().game!;
    expect(totals(g)).toEqual({ id1: 140, id2: 40, id3: -600 });
    expect(liveRounds(g)).toHaveLength(1);
  });
  it('Schafkopf: Ausgleich ergänzt die Runde zu 0', async () => {
    const { st, a } = await play('schafkopf', ['A', 'B', 'C', 'D']);
    a.roundGo(); a.add(20); a.next(); a.add(20); a.next(); a.add(-20); a.next(); a.rest(); a.next();
    expect(totals(st.get().game!)).toEqual({ id1: 20, id2: 20, id3: -20, id4: -20 });
  });
  it('alle festen Spiele haben eindeutige Schlüssel und gültige Spielerzahlen', () => {
    const keys = GAMES.map(g => g.template.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const g of GAMES) expect(g.template.players.min).toBeLessThanOrEqual(g.template.players.max);
  });
  it('Monopoly: nur Platzierung, eine Eingabe je Spieler, dann Ergebnis', async () => {
    const { st, a } = await play('monopoly');
    expect(liveRounds(st.get().game!)).toHaveLength(1);
    a.roundGo(); a.setValue(2); a.next(); a.setValue(1); a.next(); a.setValue(3); a.next();
    expect(st.get().toast?.text).toBe('Ergebnis komplett');
    expect(ranking(st.get().game!).map(r => r.player.name)).toEqual(['B', 'A', 'C']);
    expect(endState(st.get().game!)?.done).toBe(true);
    a.roundGo();
    expect(st.get().sheet).toBe('result');
  });
  it('Siedler: höchste Siegpunkte gewinnen', async () => {
    const { st, a } = await play('siedler');
    a.roundGo(); a.setValue(10); a.next(); a.add(2); a.add(2); a.add(1); a.next(); a.digit(7); a.next();
    expect(totals(st.get().game!)).toEqual({ id1: 10, id2: 5, id3: 7 });
    expect(ranking(st.get().game!)[0].player.name).toBe('A');
  });
  it('Monopoly: Plätze per Antippen, der letzte ergibt sich, nochmal tippen nimmt zurück', async () => {
    const { st, a } = await play('monopoly', ['A', 'B', 'C', 'D']);
    const r = () => liveRounds(st.get().game!)[0].id, pl = (id: string) => scoreOf(st.get().game!, r(), id);
    a.placeTap('id2'); a.placeTap('id4');
    expect([pl('id1'), pl('id2'), pl('id3'), pl('id4')]).toEqual([null, 1, null, 2]);
    a.placeTap('id1');
    expect([pl('id1'), pl('id3')]).toEqual([3, 4]);
    expect(nextStepKind(st.get().game!)).toBe('result');
    a.placeTap('id4');
    expect([pl('id1'), pl('id2'), pl('id3'), pl('id4')]).toEqual([2, 1, 3, null]);
    a.undo();
    expect(pl('id4')).toBe(2);
    expect(ranking(st.get().game!)[0].player.name).toBe('B');
  });
  it('Uno endet bei 500, Scrabble rechnet mit ×3', async () => {
    const u = await play('uno', ['A', 'B'], { type: 'target', value: 500 });
    u.a.roundGo();
    expect(u.st.get().sheet).toBe('winner');
    u.a.pickWinner('id1');
    expect(u.st.get().edit?.playerId).toBe('id1');
    u.a.digit(5); u.a.digit(0); u.a.digit(0); u.a.next();
    expect(u.st.get().page).toBe(-1);
    expect(totals(u.st.get().game!)).toEqual({ id1: 500, id2: 0 });
    expect(endState(u.st.get().game!)?.done).toBe(true);
    const s = await play('scrabble', ['A', 'B']);
    s.a.roundGo(); s.a.add(10); s.a.add(1); s.a.add(1); s.a.mul(3);
    expect(totals(s.st.get().game!).id1).toBe(36);
  });
});

describe('Verlauf und Statistik', () => {
  it('speichert beim Beenden Platz und Endpunktzahl je Spieler samt Serie', async () => {
    const { st, a, mem } = await setup('free', ['A', 'B']);
    a.roundGo(); a.add(10); a.next(); a.add(5); a.next();
    const ev = a.createEvent('Urlaub')!;
    a.finishGame(ev.id);
    expect(mem.results.map(r => [r.playerId, r.place, r.total])).toEqual([['id1', 1, 10], ['id2', 2, 5]]);
    expect(st.get().history).toHaveLength(1);
    expect(st.get().history[0]).toMatchObject({ occasion: 'Urlaub', results: [{ playerId: 'id1', place: 1 }, { playerId: 'id2', place: 2 }] });
    expect(mem.last()!.game.eventId).toBe(ev.id);
    a.updateEvent(ev.id, { name: 'Südamerika 2026', points: [5, 3, 1] });
    expect(st.get().history[0].occasion).toBe('Südamerika 2026');
    expect(st.get().events[0].points).toEqual([5, 3, 1]);
    a.setGameEvent(st.get().history[0].id, null);
    expect(st.get().history[0]).toMatchObject({ eventId: null, occasion: null });
  });
  it('speichert keine Ergebnisse für eine Partie ohne Punkte', async () => {
    const { st, a, mem } = await setup('free', ['A']);
    a.finishGame();
    expect(mem.results).toHaveLength(0);
    expect(st.get().history).toHaveLength(0);
  });
  it('Wizard: merkt sich getroffene Ansagen für die Statistik', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), memPrefs()); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'wizard')!.template); a.toPlayers();
    for (const n of ['A', 'B', 'C']) await a.addPlayer(n);
    a.start(); a.roundGo(); a.pick(1); a.pick(0); a.pick(0); a.roundGo(); a.pick(1); a.pick(0); a.pick(1);
    a.finishGame();
    const ex = Object.fromEntries(mem.results.map(r => [r.playerId, r.extra]));
    expect(ex.id2).toEqual({ v: 4, rounds: 1, hits: 1, rn: 1 });
    expect(ex.id1).toEqual({ v: 4, rounds: 1, hits: 0, rn: 1 });
  });
  it('öffnet Profil und setzt Filter', async () => {
    const { st, a } = await setup('free', ['A', 'B']);
    a.openProfile('id1'); a.setProfile({ time: '30', vs: ['id2'] });
    expect(st.get().screen).toBe('profile');
    expect(st.get().profile).toMatchObject({ id: 'id1', time: '30', vs: ['id2'] });
    a.openTab('history');
    expect(st.get().profile).toBeNull();
  });
});

describe('Zurück', () => {
  it('führt zur Seite, von der man gekommen ist, Reiter fangen neu an', async () => {
    const { st, a } = await setup();
    const id = st.get().players[0].id;
    a.goHome(); a.openGame(TPL.free);
    expect(a.goBack()).toBe(true);
    expect(st.get().screen).toBe('home');
    a.openTab('people'); a.openProfile(id); a.openGame(TPL.free);
    a.goBack(); expect(st.get()).toMatchObject({ screen: 'profile', profile: { id } });
    a.goBack(); expect(st.get().screen).toBe('people');
    a.openProfile(id); a.openTab('history');
    expect(a.goBack(() => a.openTab('home'))).toBe(false);
    expect(st.get().screen).toBe('home');
  });
});

describe('Turnier endet von selbst', () => {
  const uid = (() => { let n = 0; return () => 'u' + (++n); })();
  const ev = (b: ReturnType<typeof createBracket>, active: boolean, endedAt: string | null = null) => ({ id: 'e', name: 'T', kind: 'turnier', bracket: b, active, endedAt, createdAt: 't0', updatedAt: 't0' });
  it('fertig gespielt: beendet; zurückgenommen: läuft wieder; von Hand beendet bleibt beendet', () => {
    let b = createBracket(['a', 'b'], { size: 2, advance: 1, bestOf: 1 }, uid);
    expect(tournamentState(ev(b, true), 't1')).toEqual(ev(b, true));
    b = setWinners(b, b.rounds[0].matches[0].id, ['a'], uid);
    expect(tournamentState(ev(b, true), 't1')).toMatchObject({ active: false, endedAt: 't1' });
    const open = createBracket(['a', 'b'], { size: 2, advance: 1, bestOf: 1 }, uid);
    expect(tournamentState(ev(open, false, 't1'), 't2')).toMatchObject({ active: true, endedAt: null });
    expect(tournamentState(ev(open, false, 't1'), 't2', false)).toMatchObject({ active: false, endedAt: 't1' });
  });
});

describe('Eigene Zettel', () => {
  it('Kniffel startet mit eigenen Zetteln; als Mitspielerin öffnet sich nur der eigene Platz, Beenden bleibt beim Gastgeber', async () => {
    const mem = memRepo(); const st = createStore(mem.repo, testClock(), { ...memPrefs(), getMode: () => 'block' as const }); const a = st.actions;
    await a.init(); a.openGame(GAMES.find(g => g.template.key === 'kniffel')!.template); a.toPlayers();
    for (const n of ['A', 'B']) await a.addPlayer(n);
    a.start();
    expect(st.get().game!.game.own).toBe(true);
    a.setOwnOnly('id2');
    const rounds = liveRounds(st.get().game!);
    a.openPad(rounds[0].id, 'id1');
    expect(st.get()).toMatchObject({ sheet: null, edit: null });
    a.roundGo();
    expect(st.get()).toMatchObject({ sheet: 'catturn', edit: { playerId: 'id2', ref: rounds[0].id } });
    a.finishGame();
    expect(st.get().game).not.toBeNull();
    a.setOwnOnly(null); a.setOthersOwn(['id2']);
    a.openPad(rounds[0].id, 'id2');
    expect(st.get()).toMatchObject({ edit: null, sheet: 'take', takeAsk: 'id2' });
    // Freund sitzt ohne Handy da: hier übernehmen, dann lässt sich sein Platz eintragen
    a.takeOver('id2');
    expect(st.get()).toMatchObject({ sheet: null, takeAsk: null, othersOwn: [], taken: { pids: ['id2'] } });
    a.openPad(rounds[0].id, 'id2');
    expect(st.get().edit).toMatchObject({ playerId: 'id2' });
    a.setOwn(false);
    expect(st.get().game!.game.own).toBeUndefined();
  });
});
