import { JoinItem } from '../sync/JoinUi';
import { shown, LOCALE, plural, tr } from '../i18n';
import { forwardRef, useEffect, useState } from 'react';
import { act, useApp, type Edit } from '../store';
import { SeriesPicker } from './SeriesPicker';
import { unitName } from './lookup';
import { GAME_ART, ownArt } from './art';
import { highlights } from '../game/highlights';
import { loserRoom, themeRoom, trophyRoom } from './trophy';
import { haptic, hapticOn, setHapticOn } from '../lib/device';
import { singleHidden, entryMode, quipLevel, setQuipLevel } from '../lib/modes';
import { quip, type QuipEvent } from '../game/quips';
import { DEFAULT_POINTS, inEvent, newRecords, seriesOpts, suggestEvent, type HistGame } from '../game/stats';
import { seriesNews } from '../game/seriesNews';
import { newsWeight, rivalNews } from '../game/rivals';
import { rivalStory, seriesStory } from '../game/frontpage';
import { findMatch } from '../game/bracket';
import { mostlyByHand } from '../game/league';
import { RecordCards, recordOpts } from './Records';
import { names } from './Home';
import { isResultOnly, needsPages, isTable, isCats as isCatsS, unitOf, hasPhases, phasesDone, phaseIn, liveRounds, fieldsOf, fieldOf, fieldLabel, gebotOf, isNoteField, anyScore, ranking, roundNumber, scoreOf, seated, totals, type GameState, membersOf, isLives, isTokens, tokenState, playedRounds, blockEntry, zeroWins, roundWins, isOutKey, someoneOut } from '../game/engine';
import { fmt } from '../lib/color';
import { RaceChart } from './RaceChart';
import { stepsOf } from '../game/templates';
import { toggleTheme, useTheme } from '../useTheme';
import { Avatar } from './Avatar';
import { animalSvg } from './animals';
import { IconBackspace, IconClose } from './icons';
import type { QuickKey } from '../model/types';
import { EndPicker, endEditable } from './EndPicker';

/** Kategorie fester Spiele (Kniffel) in der Anzeigesprache */
const shownCat = (s?: string) => (s ? shown(s) : undefined);

const numOf = (buf: string) => (buf === '' || buf === '-' ? null : parseInt(buf, 10));

function Sheet({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={label}><div className="grab" /><div className="sheet-body">{children}</div></div>
    </>
  );
}

// ---------------------------------------------------------------- Ziffernblock im Überblick (Bearbeiten einer Zelle)

export const PadSheet = forwardRef<HTMLDivElement, { g: GameState; edit: Edit; keys?: QuickKey[] }>(function PadSheet({ g, edit, keys }, ref) {
  const players = seated(g), i = players.findIndex(p => p.id === edit.playerId), p = players[i];
  const v = numOf(edit.buf), cur = edit.ref === 'new' ? null : scoreOf(g, edit.ref, p.id);
  // Zweiteilige Runde (Binokel): Rundenwert ist Meldung plus Stiche
  const fs = edit.field && !isNoteField(edit.field) ? fieldsOf(g) : null;
  const other = fs && edit.ref !== 'new' ? fieldOf(g, edit.ref, p.id, fs.find(f => f.key !== edit.field)!.key) : null;
  const after = totals(g)[p.id] - (cur ?? 0) + (v ?? 0) + (other ?? 0);
  // Binokel: der Spielmacher kann abgehen oder hat verfehlt; Verfehlt wird vorgeschlagen, wenn er unter dem Gebot bleibt
  const bid = fs ? gebotOf(g, edit.ref) : null, maker = !!bid && bid.playerId === p.id;
  const short = maker && fs && edit.field === fs[1].key && v !== null && (other ?? 0) + v < bid!.gebot;
  const a = act();
  const solo = useApp().fromOverview;
  // Phase 10: Haken für die Phase dieser Runde direkt im Ziffernblock
  const ri = edit.ref === 'new' ? liveRounds(g).length : liveRounds(g).findIndex(r => r.id === edit.ref);
  const phaseNo = hasPhases(g) ? Math.min(phasesDone(g, p.id, ri) + 1, 10) : 0;
  const phaseOk = hasPhases(g) && edit.ref !== 'new' && phaseIn(g, edit.ref, p.id);
  const d = (n: number) => <button key={n} className="key" onClick={() => a.digit(n)}>{n}</button>;
  const q = (n: number) => <button className="key q" onClick={() => a.add(n)}>{n > 0 ? '+' + n : '−' + -n}</button>;
  // Die zwei größten Zählschritte der Vorlage
  const st = [...stepsOf(g.game.rules)].sort((x, y) => x - y);
  const [s1, s2] = st.length >= 2 ? st.slice(-2) : [st[0], st[0] * 5];
  const display = (
    <div className="pad-display">
      <span className={'val' + (v === null ? ' ph' : '') + (v !== null && v < 0 ? ' neg' : '')}>{v === null ? '0' : fmt(v)}</span>
      <span className="after">{keys ? tr('Summe', 'Total') : tr('Summe danach', 'New total')}<b>{fmt(after)}</b></span>
    </div>
  );
  return (
    <div className={'bsheet' + (keys ? ' compact' : '')} id="pad" role="dialog" aria-label={tr('Punkte eingeben', 'Enter points')} ref={ref}>
      <div className="grab" />
      <div className="sheet-body">
        <div className="pad-head">
          <span className="dot" style={{ ['--c' as string]: p.color, width: 14, height: 14 }} />
          <div className="who"><b>{p.name}</b><small>{shownCat(liveRounds(g).find(r => r.id === edit.ref)?.cat?.label) ?? (fs ? tr(`${fieldLabel(g, edit.field!)} in Runde ${roundNumber(g, edit.ref)}`, `${fieldLabel(g, edit.field!)} in round ${roundNumber(g, edit.ref)}`) : isResultOnly(g) ? unitName(unitOf(g)) : tr(`Runde ${roundNumber(g, edit.ref)}`, `Round ${roundNumber(g, edit.ref)}`))}</small></div>
          {keys && display}
          <button className="icon-btn" onClick={a.closePad} aria-label={tr('Ziffernblock schließen', 'Close keypad')}><IconClose /></button>
        </div>
        {keys ? <>
          {phaseNo > 0 && <button className={'pad-phase' + (phaseOk ? ' on' : '')} id="pad-phase" aria-pressed={phaseOk} onClick={() => a.togglePhase()}>
            <span className="ph-no">{phaseNo}</span><b>{phaseOk ? tr(`Phase ${phaseNo} geschafft`, `Phase ${phaseNo} complete`) : `Phase ${phaseNo}`}</b><i className="ph-tick" aria-hidden="true" />
          </button>}
          {maker && <div className="pad-out">
            <span className="gebot"><small>{tr('Gebot', 'Bid')}</small>{bid!.gebot}</span>
            <button id="out-1" className={short ? 'soft' : ''} onClick={() => a.binokelOut(1)}>{tr('Abgehen', 'Concede')} <b>−{bid!.gebot}</b></button>
            <button id="out-2" className={short ? 'suggest' : ''} onClick={() => a.binokelOut(2)}>{tr('Verfehlt', 'Bid missed')} <b>−{bid!.gebot * 2}</b></button>
          </div>}
          <div className="quick pad-quick">
            {keys.filter(k => !(isOutKey(k) && someoneOut(g, edit.ref, p.id))).map(k => <button key={k.label} className={k.label.length > 3 ? 'wide' : ''}
              onClick={() => {
                // Raus ist fertig eingetragen (bei Phase 10 mit Haken): gleich weiter zum Nächsten
                if (isOutKey(k) && !isCatsS(g)) { a.markOut(); return; }
                if (k.op === 'add') a.add(k.v); else if (k.op === 'mul') a.mul(k.v); else if (k.op === 'rest') a.rest(); else a.setValue(k.v);
                if (isOutKey(k)) a.next();
              }}>{shown(k.label)}</button>)}
          </div>
          <div className="keys">
            {d(1)}{d(2)}{d(3)}<button className="key fn" onClick={a.back} aria-label={tr('Löschen', 'Delete')}><IconBackspace /></button>
            {d(4)}{d(5)}{d(6)}<button className="key fn" onClick={a.sign} aria-label={tr('Vorzeichen', 'Sign')}>±</button>
            {d(7)}{d(8)}{d(9)}{d(0)}
          </div>
        </> : <>{display}<div className="keys">
          {d(1)}{d(2)}{d(3)}{q(s1)}
          {d(4)}{d(5)}{d(6)}{q(s2)}
          {d(7)}{d(8)}{d(9)}{q(-s1)}
          <button className="key fn" onClick={a.sign} aria-label={tr('Vorzeichen', 'Sign')}>±</button>{d(0)}
          <button className="key fn" onClick={a.back} aria-label={tr('Löschen', 'Delete')}><IconBackspace /></button>{q(-s2)}
        </div></>}
        <div className="pad-actions">
          {!keys && <button className="secondary" onClick={a.clear}>{tr('Leeren', 'Clear')}</button>}
          <button className={'primary' + (maker ? ' confirm' : '')} onClick={a.next}>{!solo && i < players.length - 1 ? tr(`Weiter zu ${players[i + 1].name}`, `Next: ${players[i + 1].name}`) : tr('Eintragen', 'Enter')}</button>
        </div>
      </div>
    </div>
  );
});

// ---------------------------------------------------------------- Menü

export function MenuSheet({ g }: { g: GameState }) {
  const [buzz, setBuzz] = useState(hapticOn);
  const [otter, setOtter] = useState(quipLevel);
  const theme = useTheme();
  const [confirm, setConfirm] = useState(false);
  const win = g.game.rules.win;
  const { pages, ownOnly, players } = useApp();
  // Kniffel, Qwixx mit Freunden: jede Person führt ihren eigenen Zettel (nur wo die Partie geleitet wird umschaltbar)
  const ownable = !ownOnly && !g.game.teams?.length && (isCatsS(g) || !!g.game.rules.params?.sheet)
    && seated(g).some(p => !!(players.find(x => x.id === p.id)?.linkedUserId ?? p.linkedUserId));
  return (
    <Sheet label={tr('Spielmenü', 'Game menu')}>
      <h3>{shown(g.game.rules.name)}</h3>
      <div className="field"><label>{tr('Gewinner', 'Winner')}</label>
        <div className="seg">
          <button aria-pressed={win === 'high'} onClick={() => act().setWin('high')}>{tr('Höchste Summe', 'Highest total')}</button>
          <button aria-pressed={win === 'low'} onClick={() => act().setWin('low')}>{tr('Niedrigste Summe', 'Lowest total')}</button>
        </div>
      </div>
      {endEditable(g.game.rules) && <EndPicker end={g.game.rules.end} onChange={e => act().setEnd(e)} pointsOk={g.game.rules.scoring !== 'rank'} points={g.game.rules.end.type === 'target' ? g.game.rules.end.value : 500} />}
      <div className="menu-list">
        {!singleHidden() && !needsPages(g) && !isCatsS(g) && !isTable(g) && !isResultOnly(g) && <button id="toggle-pages" onClick={() => act().togglePages()}>{tr('Spielerseiten', 'Player pages')} <small>{pages ? tr('An', 'On') : tr('Aus', 'Off')}</small></button>}
        <button onClick={toggleTheme}>{tr('Design', 'Theme')} <small>{theme === 'dark' ? tr('Dunkel', 'Dark') : tr('Hell', 'Light')}</small></button>
        {!singleHidden() && blockEntry(g) && g.game.rules.scoring !== 'categories' && <button id="toggle-mode" onClick={() => act().setEntryMode(g.game.rules.key, entryMode(g.game.rules.key) === 'block' ? 'simple' : 'block')}>{tr('Eintragen', 'Entry')} <small>{entryMode(g.game.rules.key) === 'block' ? tr('Im Block', 'Whole round') : tr('Einzeln', 'One by one')}</small></button>}
        <button id="toggle-haptic" onClick={() => { setHapticOn(!buzz); setBuzz(!buzz); if (!buzz) haptic(); }}>{tr('Vibration', 'Haptics')} <small>{buzz ? tr('An', 'On') : tr('Aus', 'Off')}</small></button>
        <div className="menu-seg"><span>Otter</span><div className="seg" role="group" aria-label="Otter">
          {(['brav', 'frech', 'atzig'] as const).map(l => <button key={l} id={`quip-${l}`} aria-pressed={otter === l} onClick={() => { setQuipLevel(l); setOtter(l); }}>{l === 'brav' ? tr('Brav', 'Nice') : l === 'frech' ? tr('Frech', 'Cheeky') : tr('Atzig', 'Savage')}</button>)}
        </div></div>
        {seated(g).length > 1 && <button id="open-seats" onClick={() => act().openSheet('seats')}>{tr('Reihenfolge am Tisch', 'Seating order')}</button>}
        <JoinItem g={g} />
        {ownable && <button id="toggle-own" onClick={() => act().setOwn(!g.game.own)}>{tr('Eigene Zettel', 'Own sheets')} <small>{g.game.own ? tr('An', 'On') : tr('Aus', 'Off')}</small></button>}
        {!!g.game.rules.params?.restTiles && <button id="open-rest" onClick={() => act().openSheet('rest')}>{tr('Reststeine verrechnen', 'Score unplayed tiles')}</button>}
        {g.game.rules.scoring === 'categories' && <button id="open-cats" onClick={() => act().openSheet('cats')}>{tr('Kategorien', 'Categories')}</button>}
        {g.game.rules.scoring === 'rounds' && !g.game.rules.params?.split && <button id="open-notes" onClick={() => act().openSheet('notes')}>{tr('Notizfelder', 'Note fields')} <small>{g.game.rules.params?.notes?.length || ''}</small></button>}
        {!ownOnly && <button onClick={() => act().openSheet('result')}>{tr('Beenden und speichern', 'Finish and save')}</button>}
        {!confirm
          ? <button className="warn" onClick={() => setConfirm(true)}>{tr('Partie verwerfen', 'Discard game')}</button>
          : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" onClick={() => act().discardGame()}>{tr('Wirklich verwerfen', 'Discard for good')}</button></div>}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- Ergebnis

export function ResultSheet({ g }: { g: GameState }) {
  const { events, history, players } = useApp();
  const [ids, setIds] = useState<string[]>(() => { const id = firstEvent(); return id ? [id] : []; });
  const eventId = ids[0] ?? null, also = ids.slice(1);
  function firstEvent(): string | null {
    // Turnier-Partie: ihr Turnier; sonst die passende laufende Serie (meiste bekannte Mitspieler), sonst die zuletzt gewählte
    const mt = g.game.matchId ? events.find(e => e.bracket && findMatch(e.bracket, g.game.matchId!)) : undefined; if (mt) return mt.id;
    // Aus der Liga gestartet: diese Liga
    if (g.game.eventId && events.some(e => e.id === g.game.eventId)) return g.game.eventId;
    const sug = suggestEvent(events.filter(e => e.active), history, seated(g).flatMap(p => membersOf(g, p.id))); if (sug) return sug;
    try { const id = localStorage.getItem('pz:lastEvent'); return id && events.some(e => e.id === id) ? id : null; } catch { return null; }
  }
  const [discard, setDiscard] = useState(false);
  const rk = ranking(g), started = anyScore(g), rules = g.game.rules;
  useEffect(() => { if (started) haptic('success'); }, []);
  const winners = rk.filter(x => x.place === 1);
  const icon = GAME_ART[rules.key]?.icon ?? ownArt(rules.key, rules.name, rules.params).icon;
  // Deckel-Spiele (Schocken, Chic): es zählt, wer verliert, also der traurige Otter mit dem Deckelstapel
  // Ergebnisspiele: eigene Szenen (Siedler auf der Insel, Monopoly im Geldregen, eigene auf der Bühne)
  const base = rules.params?.base ?? rules.key;
  const scene = isTokens(g) && tokenState(g).loser ? loserRoom(icon, 'deckel')
    : isResultOnly(g) ? themeRoom(base === 'siedler' ? 'insel' : base === 'monopoly' ? 'geld' : 'buehne') : trophyRoom(icon, undefined, winners.length === 1 ? { name: winners[0].player.name, color: winners[0].player.color, photo: winners[0].player.photo,
      // Tier nur, wenn es selbst als Profilbild gewählt ist (nicht das automatische)
      animal: players.find(p => p.id === winners[0].player.id)?.animal ?? null } : undefined);
  const stats = started ? highlights(g) : [];
  // Neue Rekorde: diese Partie gegen den Verlauf desselben Spiels
  const cur: HistGame = {
    id: g.game.id, key: rules.key, name: shown(rules.name), finishedAt: new Date().toISOString(),
    results: rk.flatMap(x => membersOf(g, x.player.id).map(pid => ({ playerId: pid, total: x.total, place: x.place, extra: { rn: playedRounds(g), ...(zeroWins(g) ? { wins: roundWins(g, x.player.id) } : {}) } })))
  };
  const fresh = started ? newRecords(history.filter(h => h.key === rules.key), cur, recordOpts(rules)) : [];
  // Gewählte Serie: was diese Partie an der Gesamttabelle ändert (Spitze, Kletterer, Stammplatz, ohne Sieg)
  const nm = (id: string) => players.find(p => p.id === id)?.name ?? '?';
  const sev = events.find(e => ids.includes(e.id) && (e.kind ?? 'serie') === 'serie' && !e.bracket && !mostlyByHand(e.league));
  const sn = started && sev ? seriesNews(history.filter(h => inEvent(h, sev.id) && h.id !== cur.id), [cur], { pts: sev.points ?? DEFAULT_POINTS, sort: sev.league ? 'points' : 'perf', opts: seriesOpts(sev), cuts: sev.league ? sev.cuts : undefined })[0] : undefined;
  // Sonst ein echter Zweikampf: was diese Partie im Dauerduell verändert (spannendste Nachricht)
  const rn = started && !sn ? rivalNews(history, [cur]).sort((x, y) => newsWeight(y) - newsWeight(x))[0] : undefined;
  // Tisch-Modus: Leben bzw. verlorene Hälften statt Punkte; bei Schocken zählt, wer verliert
  const ts = isTokens(g) ? tokenState(g) : null;
  // Ohne Hälften (Chic): wer verloren oder aus dem Rohr gewürfelt hat, „zahlt“, die anderen zeigen ihre Deckel
  const pts = (v: number, id: string) => (isLives(g) ? plural(v, 'Leben', 'Leben', 'life', 'lives') : ts ? (v ? (ts.need === 1 ? tr('zahlt', 'pays') : plural(v, 'Hälfte', 'Hälften', 'half', 'halves')) : ts.gone[id] ? tr('raus', 'out') : plural(ts.taken[id], 'Deckel', 'Deckel', 'lid', 'lids')) : fmt(v));
  const loser = ts ? seated(g).find(p => p.id === ts.loser) : undefined;
  // Otter-Spruch: Verlierer bei Deckel-Spielen, sonst knapp, deutlich oder einfach gewonnen (stabil je Partie)
  const level = quipLevel();
  const pointsGame = !isLives(g) && !ts && rk.length > 1 && rules.params?.unit !== 'Platz';
  const gap = pointsGame ? Math.abs(rk[0].total - rk[1].total) : 0, top = Math.max(1, Math.abs(rk[0]?.total ?? 1));
  const qe: QuipEvent = loser ? 'last' : pointsGame && rk[0].place !== rk[1].place && gap <= Math.max(2, top * .03) ? 'close' : pointsGame && gap >= top * .4 ? 'blowout' : 'win';
  // Große Neuigkeit in der Serie (neue Spitze, Kletterer, erster Sieg): die sagt der Otter selbst
  const big = sn && !loser && sn.weight >= 5 ? seriesStory(sn, nm, level).headline.replace(/\*/g, '') : null;
  // Der Otter meldet sich nur, wenn es etwas Besonderes gibt: Neuigkeit in der Serie, knappes Ende oder Kantersieg
  const line = big ?? (started && winners.length && (qe === 'close' || qe === 'blowout') ? quip(qe, level, names(winners.map(x => x.player.name)), g.game.id) : null);
  // Punkte des Siegers neben dem Namen (nur bei einem Sieger in einem Punktespiel)
  const score = started && !loser && pointsGame && rules.win !== 'low' && winners.length === 1 ? fmt(rk[0].total) : null;
  // Sieger stehen in der Überschrift, darunter die übrigen Plätze
  const rest = started && !loser ? rk.filter(x => x.place > 1) : rk;
  const note = sn && !big ? { k: sev!.name, t: seriesStory(sn, nm, 'brav').text } : rn ? { k: tr('Dauerduell', 'Long-running duel'), t: rivalStory(rn, nm, 'brav').text } : null;
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet victory" role="dialog" aria-label={tr('Ergebnis', 'Result')}>
        <div className="v-hero">
          <div className="v-scene" dangerouslySetInnerHTML={{ __html: scene }} />
        </div>
        <div className="sheet-body">
          <div className="eyebrow v-meta">{shown(rules.name)}, {new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <h3 className="v-title">{loser ? tr(`${loser.name} verliert`, `${loser.name} loses`) : started ? names(winners.map(x => x.player.name)) + (winners.length > 1 || membersOf(g, winners[0].player.id).length > 1 ? tr(' gewinnen', ' win') : tr(' gewinnt', ' wins')) : tr('Noch keine Punkte', 'No points yet')}{score && <span className="v-score"> {score}</span>}</h3>
          {line && <div className={'v-quip q-' + level} id="v-quip"><span className="v-otter" aria-hidden="true" dangerouslySetInnerHTML={{ __html: animalSvg('otter', '#f8e1bf') }} /><p>{line}</p></div>}
          <div className="podium v-list">
            {rest.map(x => (
              <div key={x.player.id} className="prow">
                <span className="place">{x.place}</span><Avatar p={x.player} /><span className="nm">{x.player.name}</span><span className="pts">{pts(x.total, x.player.id)}</span>
              </div>
            ))}
          </div>
          {started && <RaceChart g={g} />}
          {note && <p className="v-rival" id="v-rival"><small>{note.k}</small>{note.t}</p>}
          {fresh.length > 0 && <div className="v-records"><RecordCards list={fresh} fresh /></div>}
          {stats.length > 0 && (
            <div className="v-stats">
              {stats.map(h => <div key={h.label} className="v-stat"><small>{h.label}</small><b>{h.value}</b>{h.who && <span>{h.who}</span>}</div>)}
            </div>
          )}
          <div className="field"><label>{tr('Serie', 'Series')}</label><SeriesPicker value={ids} onChange={setIds} /></div>
          <div className="pad-actions">
            <button className="secondary" onClick={() => act().closeSheet()}>{tr('Weiterspielen', 'Keep playing')}</button>
            <button className="primary" id="v-done" onClick={() => act().finishGame(eventId, also)}>{tr('Fertig', 'Done')}</button>
          </div>
          {started && <button className="again" id="oina-no" onClick={() => act().oinaNo(eventId, also)}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-14 50 52)"><rect x="25" y="28" width="50" height="50" rx="13" fill="#c9bda5"/><rect x="25" y="23" width="50" height="50" rx="13" fill="#f3ead6"/><circle cx="50" cy="48" r="8" fill="#ef7a5c"/></g></svg>
            Oina no?</button>}
          <div className="menu-list v-discard">
            {!discard
              ? <button className="warn" id="v-discard" onClick={() => setDiscard(true)}>{tr('Partie verwerfen', 'Discard game')}</button>
              : <div className="confirm-row"><button className="no" onClick={() => setDiscard(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="v-discard-yes" onClick={() => act().discardGame()}>{tr('Wirklich verwerfen', 'Discard for good')}</button></div>}
          </div>
        </div>
      </div>
    </>
  );
}
