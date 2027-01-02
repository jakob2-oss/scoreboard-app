import { SyncDot } from '../sync/SyncDot';
import { isEn, shown, tr, ordinal } from '../i18n';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { unitName } from './lookup';
import { act, useApp, type Edit } from '../store';
import {
  anyScore, hasPhases, isCats, phaseIn, phasesDone, upperSum, roundFull, canAddRound, bidPhase, isResultOnly, sheetOf, sheetPoints, unitOf, fieldOf, inputOrder, isBids, defaultRef, endState, liveRounds, nextStep, ranking, roundNumber, scoreOf, seated, totals,
  currentRoundIndex, bidTurn, roundLow, isDoubled, SKAT_GAMES, skatValue, schafkopfValue, bockLeft, blockEntry, zeroWins, runningTotals, phaseAt, lowerSum, gebotOf, outOf, dealerOf, isTable, isRanks, rankIn, roleOf, fieldsOf, fieldLabel, isSplit, catChoices, notesOf, noteKey, isNoteField, isOutKey, someoneOut, type GameState, type RoundRef,
  needsPages, isExtraCat, EXTRA_CAT,
} from '../game/engine';
import { fmt, onColor } from '../lib/color';
import { stepsOf } from '../game/templates';
import type { Player, QuickKey } from '../model/types';
import { Avatar } from './Avatar';
import { Crown, IconBack, IconBackspace, IconClose, IconDots, IconGrid, IconUndo } from './icons';
import { MenuSheet, PadSheet, ResultSheet } from './Sheets';
import { keepAwake } from '../lib/device';
import { TableDock, TableView, TokenSheet } from './Table';
import { BidBar, MiniHand, TricksSheet } from './Wizard';
import { singleHidden, entryMode } from '../lib/modes';
import { accentStyle } from './accent';
import { useReorder } from './PlayerSelect';
import { QwixxBoard } from './Qwixx';
import { isQxFull } from '../game/qwixx';

const css = (vars: Record<string, string>) => vars as React.CSSProperties;
const numOf = (buf: string) => (buf === '' || buf === '-' ? null : parseInt(buf, 10));

/** Schnelltasten aus den Zählschritten der Vorlage: −10 −5 −1 +1 +5 +10 */
export function quickKeys(g: GameState): QuickKey[] {
  const p = g.game.rules.params, own = p?.quick;
  const s = [...stepsOf(g.game.rules)].sort((a, b) => a - b);
  let keys: QuickKey[] = own && own.length ? own : [...s].reverse().map(n => -n).concat(s).map(n => ({ label: n > 0 ? '+' + n : '\u2212' + -n, op: 'add' as const, v: n }));
  // Nullsumme: Ausgleich-Taste; eigene Tasten aus dem Erstellungsmodus dahinter
  if (p?.zeroSum && !keys.some(k => k.op === 'rest')) keys = [...keys, { label: tr('Ausgleich', 'Balance'), op: 'rest', v: 0 }];
  if (p?.keys?.length) keys = [...keys, ...p.keys];
  return keys;
}

export function GameScreen() {
  const s = useApp();
  const g = s.game!;
  const players = seated(g);
  const swipe = useRef<HTMLDivElement>(null);
  const settle = useRef<number>();
  const padRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLElement>(null);

  // Seite per Code ansteuern (Knöpfe, Punkte, Weiter)
  const first = useRef(true);
  useLayoutEffect(() => {
    const sw = swipe.current; if (!sw) return;
    const left = (s.page + 1) * sw.clientWidth;
    if (Math.abs(sw.scrollLeft - left) < 2) { first.current = false; return; }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sw.scrollTo({ left, behavior: first.current || reduce ? 'auto' : 'smooth' });
    first.current = false;
  }, [s.page]);

  // Wischen: nach dem Einrasten die Seite übernehmen
  const onScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const sw = swipe.current; if (!sw || !sw.isConnected || !sw.clientWidth) return;
      const i = Math.round(sw.scrollLeft / sw.clientWidth) - 1;
      if (i !== s.page) act().goPage(i);
    }, 90);
  };
  useEffect(() => () => window.clearTimeout(settle.current), []);

  // Platz für den Ziffernblock im Bottom-Sheet freihalten (die Home-Leiste hält #root schon frei, das Blatt reicht darüber)
  useLayoutEffect(() => {
    const el = screenRef.current; if (!el) return;
    el.style.paddingBottom = s.pad && padRef.current ? `max(0px, calc(${padRef.current.offsetHeight}px - var(--safe-bottom)))` : '';
  });

  const wizBlock = isBids(g) && entryMode(g.game.rules.key) === 'block';
  // Bildschirm bleibt an, solange die Partie offen ist
  useEffect(() => keepAwake(), []);

  const end = endState(g);
  // Spielerseiten nur auf Wunsch (oder wo das Spiel sie braucht); sonst wird direkt im Zettel eingetragen
  const qxFull = isQxFull(g);
  const back = !g.game.matchId ? tr('Zum Start', 'Home') : s.events.some(e => e.id === g.game.eventId && e.bracket) ? tr('Zum Turnier', 'To tournament') : tr('Zur Serie', 'To series');
  const pages = !singleHidden() && !isCats(g) && (s.pages || needsPages(g));
  return (
    <section className={'screen' + (s.pad ? ' pad-open' : '') + (wizBlock ? ' wz' : '') + (wizBlock && s.bidBar ? ' bidding' : '')} id="s-game" ref={screenRef} style={accentStyle(g.game.rules.key)}>
      {!qxFull && <div className="top gutter">
        <button className="icon-btn" onClick={() => act().leaveGame()} aria-label={back}><IconBack /></button>
        <div className="grow"><h2>{shown(g.game.rules.name)}<SyncDot /></h2></div>
        {!s.ownOnly && <button className="text-btn" onClick={() => act().openSheet('result')}>{tr('Beenden', 'Finish')}</button>}
        <button className="icon-btn" onClick={() => act().openSheet('menu')} aria-label={tr('Menü', 'Menu')}><IconDots /></button>
      </div>}

      {isTable(g) ? <TableView g={g} /> : isResultOnly(g) ? (qxFull ? <QwixxBoard g={g} back={back} canUndo={s.undo.length > 0} /> : <ResultBoard g={g} edit={s.pad ? s.edit : null} />) : <div className="sheet-wrap pp-mode">
        {pages && <div className="pp-tabs gutter" role="tablist">
          <button className="pp-tab" role="tab" aria-label={tr('Überblick', 'Overview')} aria-current={s.page === -1} onClick={() => act().goPage(-1)}><IconGrid /></button>
          {players.map((p, i) => (
            <button key={p.id} className="pp-tab" role="tab" aria-label={p.name} aria-current={s.page === i}
              style={css({ '--c': p.color })} onClick={() => act().goPage(i)}><span className="dot" /></button>
          ))}
        </div>}
        <div className="pp-swipe" ref={swipe} onScroll={onScroll}>
          <section className="pp-page ov" aria-label={tr('Überblick', 'Overview')}><div className="ov-scroll">
            <Board g={g} edit={s.pad ? s.edit : null} /></div></section>
          {pages && players.map((p, i) => (
            <section key={p.id} className="pp-page gutter" aria-label={p.name} style={css({ '--c': p.color })}>
              <PlayerPage g={g} p={p} i={i} edit={s.page === i ? s.edit : null} />
            </section>
          ))}
        </div>
      </div>}

      {end && !s.pad && !isTable(g) && !isResultOnly(g) && (
        <div className="banner gutter">
          <div className="grow"><b>{end.done ? tr('Spielende erreicht', 'Game over') : tr('Fast geschafft', 'Almost there')}</b><br /><span>{end.text}</span></div>
          {end.done && <button onClick={() => act().openSheet('result')}>{tr('Ergebnis', 'Result')}</button>}
        </div>
      )}

      {!s.pad && !qxFull && (
        <div className="dock gutter">
          {isTable(g) ? <TableDock g={g} canUndo={s.undo.length > 0} />
            : wizBlock && s.bidBar && s.page < 0 ? <BidBar g={g} roundId={s.bidBar} />
            : s.page < 0 || isRanks(g) ? <OverviewDock g={g} canUndo={s.undo.length > 0} />
            : s.edit && (isCats(g) && s.edit.ref !== 'new' && catChoices(g.rounds.find(r => r.id === s.edit!.ref)?.cat)
              ? <CatPicker g={g} edit={s.edit} canUndo={s.undo.length > 0} />
              : <Keypad g={g} edit={s.edit} canUndo={s.undo.length > 0} />)}
        </div>
      )}

      {s.pad && s.edit && <PadSheet ref={padRef} g={g} edit={s.edit} keys={isCats(g) ? catKeys(g, s.edit.ref) : isSplit(g) ? splitPadKeys(g, s.edit) : g.game.rules.params?.quick ? quickKeys(g) : undefined} />}
      {s.sheet === 'menu' && <MenuSheet g={g} />}
      {s.sheet === 'result' && <ResultSheet g={g} />}
      {s.sheet === 'cats' && <CatSheet g={g} />}
      {s.sheet === 'notes' && <NotesSheet g={g} />}
      {s.sheet === 'seats' && <SeatsSheet g={g} />}
      {s.sheet === 'take' && s.takeAsk && <TakeSheet g={g} pid={s.takeAsk} />}
      {s.sheet === 'ranks' && s.rankRef && <RankSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'winner' && s.rankRef && <WinnerSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'tokens' && s.tokenTo && <TokenSheet key={s.tokenTo} g={g} to={s.tokenTo} />}
      {s.sheet === 'catpick' && s.edit && <CatPickSheet g={g} edit={s.edit} />}
      {s.sheet === 'catturn' && s.edit && <CatTurnSheet g={g} playerId={s.edit.playerId} />}
      {s.sheet === 'xsheet' && s.edit && <XSheet g={g} edit={s.edit} />}
      {s.sheet === 'bidder' && s.rankRef && <BidderSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'ender' && s.rankRef && <EnderSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'deal' && s.rankRef && <DealSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'skat' && s.rankRef && <SkatSheet g={g} roundRef={s.rankRef} />}
      {s.sheet === 'rest' && <RestSheet g={g} />}
      {s.sheet === 'tricks' && s.rankRef && s.rankRef !== 'new' && <TricksSheet key={s.rankRef} g={g} roundId={s.rankRef} />}
    </section>
  );
}

// ---------------------------------------------------------------- Überblick (Spielbrett)

/** Kniffel: So wird gezählt, im Wortlaut der gedruckten Blöcke (deutsch und Milton Bradley) */
const HOW: Record<string, [string, string]> = {
  Einser: ['nur Einser zählen', 'Count and add only aces'], Zweier: ['nur Zweier zählen', 'Count and add only twos'],
  Dreier: ['nur Dreier zählen', 'Count and add only threes'], Vierer: ['nur Vierer zählen', 'Count and add only fours'],
  'Fünfer': ['nur Fünfer zählen', 'Count and add only fives'], Sechser: ['nur Sechser zählen', 'Count and add only sixes'],
  Dreierpasch: ['alle Augen zählen', 'Add total of all dice'], Viererpasch: ['alle Augen zählen', 'Add total of all dice'],
  'Full House': ['25 Punkte', 'Score 25'], 'Kleine Straße': ['30 Punkte', 'Sequence of 4, score 30'],
  'Große Straße': ['40 Punkte', 'Sequence of 5, score 40'], Kniffel: ['50 Punkte', '5 of a kind, score 50'],
  Chance: ['alle Augen zählen', 'Add total of all dice'],
  'Kniffel-Bonus': ['100 Punkte je weiterem Kniffel', 'Score 100 per extra Yahtzee'], 'Yahtzee Bonus': ['100 Punkte je weiterem Kniffel', 'Score 100 per extra Yahtzee']
};
const howTo = (c: { label: string; fixed?: number; range?: [number, number] }) => {
  const h = HOW[c.label];
  if (h) return tr(h[0], h[1]);
  if (c.fixed) return tr(`${c.fixed} Punkte`, `Score ${c.fixed}`);
  return c.range ? tr('alle Augen zählen', 'Add total of all dice') : null;
};
/** Kleiner, leicht schräger Würfel mit fünf Augen für die Ecke des Kniffel-Zettels (wie die Karten bei Wizard) */
function MiniDie() {
  return <span className="kn-die" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</span>;
}
const readHow = () => { try { return localStorage.getItem('pz:howto') === '1'; } catch { return false; } };

function Board({ g, edit }: { g: GameState; edit: Edit | null }) {
  // Beim Bearbeiten das aktive Feld sichtbar halten
  const tableRef = useRef<HTMLTableElement>(null);
  useEffect(() => {
    if (!edit) return;
    const cell = tableRef.current?.querySelector<HTMLElement>('td.cell.active');
    const box = tableRef.current?.parentElement;
    if (!cell || !box) return;
    const c = cell.getBoundingClientRect(), b = box.getBoundingClientRect(), head = 70;
    if (c.top < b.top + head) box.scrollTop -= b.top + head - c.top;
    else if (c.bottom > b.bottom) box.scrollTop += c.bottom - b.bottom + 8;
  }, [edit?.ref, edit?.playerId]);
  const players = seated(g), rounds = liveRounds(g), t = totals(g), rk = ranking(g), started = anyScore(g);
  const lead = started ? rk.filter(x => x.place === 1).map(x => x.player.id) : [];
  const end = g.game.rules.end, dealer = dealerOf(g);
  const blockMode = isBids(g) && entryMode(g.game.rules.key) === 'block', bar = useApp().bidBar;
  // Kniffel: Spalte dessen, der dran ist, leise hervorheben
  const catStep = isCats(g) ? nextStep(g) : null;
  const catTurnId = catStep && catStep.kind !== 'result' ? players[catStep.playerIndex].id : null;
  // Kniffel: So wird gezählt, aufklappbar über das Fragezeichen oder eine Kategorie; gemerkt auf dem Gerät
  const [how, setHow] = useState(readHow);
  const flipHow = () => setHow(v => { try { localStorage.setItem('pz:howto', v ? '0' : '1'); } catch { /* privater Modus */ } return !v; });
  const bonus = g.game.rules.params?.bonus, hc = isCats(g) && how;
  const howCell = (txt: string | null = null) => hc ? <td className="how-col">{txt}</td> : null;
  // Während der Ansagen: die Zelle dessen, der dran ist, in den sichtbaren Bereich holen
  const turnId = bar ? bidTurn(g, bar) : null;
  useEffect(() => {
    if (!bar) return;
    // Nur den Block senkrecht scrollen (scrollIntoView würde auch die Seiten zum Wischen verschieben)
    const cell = tableRef.current?.querySelector<HTMLElement>('td.cell.turn'), box = tableRef.current?.closest<HTMLElement>('.ov-scroll');
    if (!cell || !box) return;
    const c = cell.getBoundingClientRect(), bx = box.getBoundingClientRect();
    box.scrollTop += c.top - bx.top - (bx.height - c.height) / 2;
  }, [bar, turnId]);
  return (
    <>
      <table className={'grid' + (isCats(g) ? ' cats' : '')} ref={tableRef}>
        <thead>
          <tr>
            <th className="corner">{blockMode ? <MiniHand cards={handCards(g)} /> : (g.game.rules.params?.base ?? g.game.rules.key) === 'binokel' ? <BinokelMark />
              : isCats(g) ? <span className="kn-corner"><MiniDie /><button className={'how-btn' + (how ? ' on' : '')} id="how-to" aria-pressed={how} aria-label={tr('So wird gezählt', 'How to score')} onClick={flipHow}>?</button></span> : '#'}</th>
            {hc && <th className="how-col">{tr('So wird gezählt', 'How to score')}</th>}
            {players.map((p, i) => (
              <th key={p.id} onClick={isCats(g) ? undefined : () => act().goPage(i)}><div className="pn"><Avatar p={p} /><span>{p.name}</span>{hasPhases(g) && <small className="ph-n">Phase {Math.min(phasesDone(g, p.id) + 1, 10)}</small>}{dealer?.id === p.id && <i className="dealer-tag" role="img" aria-label={tr(`${p.name} gibt`, `${p.name} deals`)} />}</div></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rounds.map((r, ri) => (<Fragment key={r.id}>
            <tr key={r.id} className={isBids(g) && ri === currentRoundIndex(g) ? 'cur' : ''}>
              {r.cat ? <th className="cat">{shown(r.cat.label ?? '')}{!hc && r.cat.fixed ? <small>{r.cat.fixed} {tr('Punkte', 'points')}</small> : null}</th>
                : <th className="rn">{ri + 1}{players.some(p => fieldOf(g, r.id, p.id, 'bock') === 1) && <small className="bk">Bock</small>}{players.some(p => fieldOf(g, r.id, p.id, 'restRound') === 1) && <small className="rest">Rest</small>}</th>}
              {r.cat && howCell(howTo(r.cat))}
              {players.map(p => {
                const v = scoreOf(g, r.id, p.id);
                const active = !!edit && edit.ref === r.id && edit.playerId === p.id;
                const cls = ['cell', v === null ? 'empty' : '', v !== null && v < 0 ? 'neg' : '', v === 0 ? 'zero' : '', active ? 'active' : ''].join(' ');
                if (isRanks(g)) {
                  const rk2 = rankIn(g, r.id, p.id), role = rk2 === null ? null : roleOf(rk2, players.length);
                  return (
                    <td key={p.id} className={'cell rank' + (role ? ' r-' + role.short.toLowerCase() : ' empty')} onClick={() => act().openPad(r.id, p.id)} aria-label={tr(`${p.name}, Runde ${ri + 1}`, `${p.name}, round ${ri + 1}`)}>
                      {role && <>{role.short === 'P' ? <RoleIcon kind="p" /> : role.short === 'A' ? <RoleIcon kind="a" /> : role.abbr}<small>{role.points > 0 ? '+' + role.points : fmt(role.points)}</small></>}
                    </td>
                  );
                }
                const fs = fieldsOf(g);
                if (fs) {
                  const b = fieldOf(g, r.id, p.id, fs[0].key), t2 = fieldOf(g, r.id, p.id, fs[1].key), has = b !== null || t2 !== null;
                  const wiz = isBids(g);
                  // Wizard im Block: Ansage groß, solange die Stiche fehlen; danach Punkte mit Treffer-Punkt und „2 von 2“
                  if (wiz && blockMode) {
                    const turn = bar === r.id && bidTurn(g, r.id) === p.id;
                    return (
                      <td key={p.id} className={'cell wzc ' + (has ? 'pend' : 'empty') + (v !== null && v < 0 ? ' neg' : '') + (turn ? ' turn' : '')}
                        onClick={() => (bar === r.id ? undefined : act().openPad(r.id, p.id))} aria-label={tr(`${p.name}, Runde ${ri + 1}`, `${p.name}, round ${ri + 1}`)}>
                        {v !== null ? <>{fmt(v)}<small>{b}/{t2}</small></>
                          : b !== null ? <span className="bidn">{b}</span> : turn ? <span className="bidn q">?</span> : ''}
                      </td>
                    );
                  }
                  // Binokel: Spielmacher mit Gebot in der Ecke; abgegangen und verfehlt markiert; sonst Rundenbester grün
                  const bid = wiz ? null : gebotOf(g, r.id), out = wiz ? 0 : outOf(g, r.id, p.id);
                  const best = !wiz && v !== null && roundFull(g, r.id) && !players.some(x => outOf(g, r.id, x.id) === 1) && out === 0
                    && players.every(x => (scoreOf(g, r.id, x.id) ?? 0) <= v) && v > 0;
                  return (
                    <td key={p.id} className={'cell ' + (has ? 'pend' : 'empty') + (v !== null && v < 0 ? ' neg' : '') + (active ? ' active' : '') + (out === 1 ? ' out1' : out === 2 ? ' out2' : '') + (best ? ' best' : '')}
                      onClick={() => act().openPad(r.id, p.id)} aria-label={tr(`${p.name}, Runde ${ri + 1}${bid?.playerId === p.id ? `, spielt mit ${bid.gebot}` : ''}${out === 1 ? ', abgegangen' : out === 2 ? ', verfehlt' : ''}`, `${p.name}, round ${ri + 1}${bid?.playerId === p.id ? `, plays at ${bid.gebot}` : ''}${out === 1 ? ', conceded' : out === 2 ? ', bid missed' : ''}`)}>
                      {bid?.playerId === p.id && <small className="gb">{bid.gebot}</small>}
                      {v === null ? (wiz || b === null ? '' : fmt(b)) : fmt(v)}
                      {has && (wiz ? <small>{b ?? '–'}/{t2 ?? '–'}</small> : v !== null && t2 !== null && <small>{fmt(b ?? 0)} + {fmt(t2)}</small>)}
                    </td>
                  );
                }
                const struck = !!r.cat && v === 0;
                const myTurn = catTurnId === p.id && v === null;
                const nts = notesOf(g).map(n => [n, fieldOf(g, r.id, p.id, noteKey(n))] as const).filter(([, x]) => x !== null && x !== 0);
                const dk = (g.game.rules.params?.deal ?? (g.game.rules.params?.skatCalc ? 'skat' : undefined)) as string | undefined, dl = dk ? fieldOf(g, r.id, p.id, 'decl') : null;
                // Rundensieg: Rommé 0, Skyjo niedrigste Runde, Skat der Alleinspieler bei Gewinn, Uno der Sieger
                const won = v !== null && (zeroWins(g) ? v === 0 : g.game.rules.params?.lowCrown ? roundLow(g, r.id, p.id)
                  : g.game.rules.params?.skatCalc ? !!dl && v > 0 : !!g.game.rules.params?.winnerOnly && v > 0);
                const dbl = v !== null && !!g.game.rules.params?.ender && isDoubled(g, r.id, p.id);
                // Phase 10: geschafft grün hinterlegt; Nummer der Phase, an der gearbeitet wurde
                const ph = hasPhases(g) && v !== null ? phaseAt(g, ri, p.id) : 0, phOk = ph > 0 && phaseIn(g, r.id, p.id);
                return <td key={p.id} className={cls + (struck ? ' struck' : '') + (won ? ' won' : '') + (myTurn ? ' myturn' : '') + (ph ? ' ph' + (phOk ? ' ph-ok' : ' ph-no') : '') + (dbl ? ' ph dbl' : '') + (dl ? ' ph decl' : '')}
                  onClick={() => act().openPad(r.id, p.id)} aria-label={`${p.name}, ${r.cat ? shown(r.cat.label ?? '') : tr('Runde ', 'round ') + (ri + 1)}${won ? tr(', Rundensieg', ', round won') : ''}${ph ? `, Phase ${ph} ${phOk ? tr('geschafft', 'complete') : tr('nicht geschafft', 'not complete')}` : ''}`}>
                  {ph > 0 && <small className="phb">{ph}</small>}{dbl && <small className="phb dbl">×2</small>}{!!dl && <small className="phb dl">{shown(DEAL_KINDS[dk!]?.[dl - 1] ?? '')}</small>}{won && <Crown />}{v === null ? '' : struck ? <i className="strike-mark" role="img" aria-label={tr('gestrichen', 'scratched')} /> : fmt(v)}{nts.length > 0 && <small className="nt">{nts.map(([n, x]) => `${n} ${fmt(x!)}`).join(', ')}</small>}</td>;
              })}
            </tr>
            {r.cat?.section === 'up' && rounds[ri + 1]?.cat?.section !== 'up' && g.game.rules.params?.bonus && (<>
              <tr className="calc"><th className="cat">{tr('Summe oben', 'Upper total')}</th>{howCell()}{players.map(p => { const u = upperSum(g, p.id); return <td key={p.id} className={u.bonus ? 'hit' : ''}>{u.sum}</td>; })}</tr>
              <tr className="calc bonus"><th className="cat">Bonus</th>{howCell(bonus ? tr(`plus ${bonus.value} bei ${bonus.at} oder mehr`, `Score ${bonus.value} if ${bonus.at} or over`) : null)}{players.map(p => <td key={p.id}><BonusMark g={g} pid={p.id} /></td>)}</tr>
            </>)}
            {r.cat && r.cat.section !== 'up' && ri === rounds.length - 1 && rounds.some(x => x.cat?.section === 'up') && (
              <tr className="calc"><th className="cat">{tr('Summe unten', 'Lower total')}</th>{howCell()}{players.map(p => <td key={p.id}>{lowerSum(g, p.id)}</td>)}</tr>
            )}
          </Fragment>))}
          {!isBids(g) && !isResultOnly(g) && canAddRound(g) && rounds.length > 0 && roundFull(g, rounds[rounds.length - 1].id) && (
            <tr className="new-row">
              <th className="rn">{rounds.length + 1}</th>
              {players.map(p => {
                const active = !!edit && edit.ref === 'new' && edit.playerId === p.id;
                return <td key={p.id} className={'cell empty' + (active ? ' active' : '')} onClick={() => act().openPad('new', p.id)} aria-label={tr(`${p.name}, Runde ${rounds.length + 1}`, `${p.name}, round ${rounds.length + 1}`)} />;
              })}
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr>
            <th>Σ</th>
            {hc && <th className="how-col" />}
            {players.map(p => {
              const x = rk.find(y => y.player.id === p.id)!;
              let meta = started ? tr(`${x.place}. Platz`, `${ordinal(x.place)} place`) : ' ';
              if (started && end.type === 'target') meta = g.game.rules.win === 'high'
                ? (t[p.id] >= end.value ? tr('Ziel erreicht', 'Target reached') : tr(`noch ${end.value - t[p.id]}`, `${end.value - t[p.id]} to go`))
                : (t[p.id] >= end.value ? tr('Grenze erreicht', 'Limit reached') : tr(`noch ${end.value - t[p.id]}`, `${end.value - t[p.id]} to go`));
              const isLead = lead.includes(p.id);
              return (
                <td key={p.id} className={isLead ? 'lead' : ''} style={css({ '--c': p.color, '--on': onColor(p.color) })}>
                  <div className="tt"><span className="tot">{fmt(t[p.id])}</span><span className="meta">{isLead && <Crown />}{meta}</span>
                    {end.type === 'target' && end.value > 0 && <span className="goal" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, t[p.id] / end.value * 100))}%` }} /></span>}</div>
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </>
  );
}

function OverviewDock({ g, canUndo }: { g: GameState; canUndo: boolean }) {
  const step = nextStep(g);
  return (
    <>
      <button className="secondary" disabled={!canUndo} onClick={() => act().undo()} aria-label={tr('Rückgängig', 'Undo')}><IconUndo /></button>
      {!singleHidden() && blockEntry(g) && !isCats(g) && step.kind !== 'result' && <button className="secondary mode-btn" id="mode-switch" onClick={() => act().switchEntry(g.game.rules.key)}>{entryMode(g.game.rules.key) === 'block' ? tr('Einzeln', 'One by one') : tr('Im Block', 'Whole round')}</button>}
      {isResultOnly(g)
        ? <button className="primary" id="evaluate" disabled={step.kind !== 'result'} onClick={() => act().openSheet('result')}>{tr('Auswerten', 'Evaluate')}</button>
        : step.kind === 'result'
        ? <button className="primary" onClick={() => act().openSheet('result')}>{tr('Ergebnis', 'Result')}</button>
        : <button className="primary" id="round-go" onClick={() => act().roundGo()}>{step.field ? tr(`${fieldLabel(g, step.field, true)} Runde ${step.roundNo}`, `${fieldLabel(g, step.field, true)} round ${step.roundNo}`) : isCats(g) ? tr(`Zug von ${seated(g)[step.playerIndex].name}`, `${seated(g)[step.playerIndex].name}'s turn`) : isRanks(g) ? tr(`Runde ${step.roundNo} verteilen`, `Rank round ${step.roundNo}`) : isResultOnly(g) ? tr('Ergebnis eintragen', 'Enter result') : tr(`Runde ${step.roundNo} eintragen`, `Enter round ${step.roundNo}`)}</button>}
    </>
  );
}

// ---------------------------------------------------------------- Spielerseite

function PlayerPage({ g, p, i, edit }: { g: GameState; p: Player; i: number; edit: Edit | null }) {
  const t = totals(g), rk = ranking(g), x = rk.find(y => y.player.id === p.id)!, started = anyScore(g);
  const ref: RoundRef = edit ? edit.ref : defaultRef(g, p.id);
  const noteOn = isNoteField(edit?.field);
  const value = edit && !noteOn ? numOf(edit.buf) : ref === 'new' ? null : scoreOf(g, ref, p.id);
  const end = g.game.rules.end;
  let place = started ? tr(`${x.place}. Platz`, `${ordinal(x.place)} place`) : '';
  if (started && end.type === 'target') place += t[p.id] >= end.value ? (g.game.rules.win === 'high' ? tr(', Ziel erreicht', ', target reached') : tr(', Grenze erreicht', ', limit reached')) : tr(`, noch ${end.value - t[p.id]} bis ${end.value}`, `, ${end.value - t[p.id]} to ${end.value}`);
  const rounds = liveRounds(g);
  const pick = (r: RoundRef) => (edit ? act().selectRef(r) : act().goPage(i, r));
  return (
    <>
      <div className="pp-hero">
        <div className="who"><Avatar p={p} big /><div><h3>{p.name}</h3><div className="place">{started && x.place === 1 && <Crown />}{place}</div></div></div>
        <div className="score-pill"><small>{tr('Punkte', 'Points')}</small><b>{fmt(t[p.id])}</b></div>
      </div>
      {isRanks(g) ? <RankCard g={g} p={p} /> : isBids(g) && ref !== 'new' ? <BidEntry g={g} p={p} roundId={ref} edit={edit} /> : isSplit(g) ? <SplitEntry g={g} p={p} roundRef={ref} edit={edit} /> : <div className="pp-entry">
        <div>{isResultOnly(g) ? <div className="lbl">{unitName(unitOf(g))}</div> : isCats(g) && ref !== 'new' ? <div className="lbl">{shown(liveRounds(g).find(r => r.id === ref)?.cat?.label ?? '')}</div> : <div className="lbl">{tr('Runde', 'Round')} {roundNumber(g, ref)}</div>}</div>
        <span className={'val' + (value === null ? ' ph' : '') + (value !== null && value < 0 ? ' neg' : '')}>
          {value === null ? (edit?.buf === '-' ? '−' : isCats(g) ? '–' : '0') : isCats(g) && value === 0 ? '–' : fmt(value)}
        </span>
      </div>}
      {notesOf(g).length > 0 && !isBids(g) && !isSplit(g) && (
        <div className="pp-notes">
          {notesOf(g).map(n => {
            const k = noteKey(n), on = edit?.field === k;
            const v = on ? numOf(edit!.buf) : ref === 'new' ? null : fieldOf(g, ref, p.id, k);
            return (
              <button key={n} className="pp-note" data-note={n} aria-pressed={on}
                onClick={() => (edit ? act().selectField(on ? '' : k) : act().goPage(i, ref, k))}>
                <small>{n}</small><b className={v === null ? 'ph' : ''}>{v === null ? '–' : fmt(v)}</b>
              </button>
            );
          })}
        </div>
      )}
      {hasPhases(g) && <PhaseCard g={g} p={p} roundRef={ref} active={!!edit} />}
      {zeroSumHint(g, ref)}
      {isCats(g) && <CatList g={g} p={p} current={ref} onPick={pick} />}
      {(plainRounds(g) || isRanks(g)) && <Curve g={g} p={p} />}
      {!isResultOnly(g) && !isCats(g) && <div className="eyebrow">{tr('Verlauf', 'History')}</div>}
      <div className={'pp-hist' + (isResultOnly(g) || isCats(g) ? ' hide' : '')}>
        {rounds.map((r, k) => {
          const v = scoreOf(g, r.id, p.id);
          if (isBids(g)) {
            const b = fieldOf(g, r.id, p.id, 'bid'), t2 = fieldOf(g, r.id, p.id, 'tricks');
            if (k > currentRoundIndex(g) && b === null) return null;
            return <button key={r.id} aria-current={r.id === ref} onClick={() => pick(r.id)}><small>R{k + 1} {b ?? '–'}/{t2 ?? '–'}</small><b>{v === null ? '–' : fmt(v)}</b></button>;
          }
          if (isRanks(g)) { const rk2 = rankIn(g, r.id, p.id); return <button key={r.id} onClick={() => act().openRanks(r.id)}><small>R{k + 1}</small><b>{rk2 === null ? '–' : roleOf(rk2, seated(g).length).abbr}</b></button>; }
          return <button key={r.id} aria-current={r.id === ref} onClick={() => pick(r.id)}><small>R{k + 1}</small><b>{v === null ? '–' : fmt(v)}</b></button>;
        })}
        {ref === 'new' && <button aria-current="true"><small>R{rounds.length + 1}</small><b>{tr('neu', 'new')}</b></button>}
      </div>
    </>
  );
}

/** Endwertung ohne Zettel (Siedler, Monopoly, eigene): Treppchen und Rangliste wachsen beim Eintragen */
function ResultBoard({ g, edit }: { g: GameState; edit: Edit | null }) {
  const players = seated(g), r = liveRounds(g)[0], byPlace = unitOf(g) === 'Platz', high = g.game.rules.win === 'high';
  const vals = players.map(p => ({ p, v: r ? scoreOf(g, r.id, p.id) : null }));
  const better = (a: number, b: number) => (high ? b - a : a - b);
  const ranked = vals.filter(x => x.v !== null).sort((a, b) => better(a.v!, b.v!));
  const placeOf = (v: number) => 1 + ranked.filter(x => better(x.v!, v) < 0).length;
  // Während des Eintippens bleibt die Reihenfolge stehen, danach sortiert sich die Liste
  const rows = edit ? vals : [...ranked, ...vals.filter(x => x.v === null)];
  const top = ranked.filter(x => placeOf(x.v!) <= 3).slice(0, 3);
  const podium = [top[1], top[0], top[2]];
  const tap = (pid: string) => (byPlace ? act().placeTap(pid) : r && act().openPad(r.id, pid));
  return (
    <div className="scroll res-scroll"><div className="gutter res-board">
      <div className="res-podium" aria-hidden="true">
        {podium.map((x, k) => (
          <div key={k} className={'rp rp' + [2, 1, 3][k] + (x ? '' : ' empty')}>
            {x ? <Avatar p={x.p} /> : <span className="av ghost" />}
            <span className="rp-block" style={x ? css({ '--c': x.p.color }) : undefined}><b>{[2, 1, 3][k]}</b></span>
          </div>
        ))}
      </div>
      <div className="eyebrow">{unitName(unitOf(g))}</div>
      <div className="res-list">
        {rows.map(({ p, v }) => {
          const active = !!edit && edit.playerId === p.id;
          return (
            <button key={p.id} className={'res-row' + (v === null ? ' open' : '') + (active ? ' active' : '')} data-player={p.name} onClick={() => tap(p.id)}>
              <span className="res-pl">{v === null ? '' : placeOf(v)}</span>
              <Avatar p={p} /><span className="nm">{p.name}</span>
              {!byPlace && <span className={'res-v' + (v === null ? ' ph' : '')}>{v === null ? '–' : fmt(v)}</span>}
            </button>
          );
        })}
      </div>
    </div></div>
  );
}

/** Binokel: die beiden Karten, die zusammen den Binokel ergeben (Schippen-Ober und Schellen-Unter) */
function BinokelMark() {
  return (
    <svg className="bino-mark" viewBox="0 0 34 30" role="img" aria-label="Binokel">
      <g transform="rotate(-12 11 16)"><rect x="3" y="4" width="15" height="21" rx="3" fill="#fffaf2" /><path d="M10.5 10c2.6 2 4 3.4 4 5a2.2 2.2 0 0 1-3.6 1.6l.8 2.4h-2.4l.8-2.4A2.2 2.2 0 0 1 6.5 15c0-1.6 1.4-3 4-5z" fill="#2e2b4f" /></g>
      <g transform="rotate(10 23 15)"><rect x="15" y="3" width="15" height="21" rx="3" fill="#fffaf2" /><circle cx="22.5" cy="13.5" r="4.2" fill="#f0b13e" /><circle cx="22.5" cy="13.5" r="1.6" fill="#e0923a" /></g>
    </svg>
  );
}

/** Doppelkopf und Schafkopf: Spielarten, wie sie im Block an der Zelle stehen */
const DEAL_KINDS: Record<string, string[]> = { doko: ['Re', 'Solo'], schafkopf: ['Sau', 'Wenz', 'Solo'], skat: ['Karo', 'Herz', 'Pik', 'Kreuz', 'Grand', 'Null', 'Null', 'Null', 'Null'] };

/** Doppelkopf und Schafkopf: ein Blatt für die ganze Runde. Die App verteilt den Wert als Nullsumme. */
function DealSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  const rules = g.game.rules, doko = rules.params?.deal === 'doko', a = act();
  const players = seated(g), sitOut = players.length === 5 ? dealerOf(g)?.id : undefined, active = players.filter(p => p.id !== sitOut);
  const index = roundRef === 'new' ? liveRounds(g).length : liveRounds(g).findIndex(r => r.id === roundRef);
  const bock = !!rules.params?.bock && bockLeft(g, index) > 0;
  const [tarifSau, tarifSolo] = (rules.params?.tarif as number[] | undefined) ?? [10, 50];
  const [decl, setDecl] = useState<string[]>([]);
  const [kind, setKind] = useState(0);
  const [value, setValue] = useState(1);
  const [won, setWon] = useState<boolean | null>(null);
  const [schneider, setSchneider] = useState(false), [schwarz, setSchwarz] = useState(false), [lauf, setLauf] = useState(0);
  const [bockAdd, setBockAdd] = useState(false);
  const maxDecl = doko ? 2 : kind === 0 ? 2 : 1;
  // Laufende zählen erst ab drei (beim Wenz ab zwei, dort höchstens vier Unter)
  const laufMin = kind === 1 ? 2 : 3, laufMax = kind === 1 ? 4 : 8;
  const tap = (id: string) => setDecl(d => d.includes(id) ? d.filter(x => x !== id) : [...d, id].slice(-maxDecl));
  const solo = decl.length === 1;
  const v = doko ? value : schafkopfValue(kind === 0 ? tarifSau : tarifSolo, tarifSau, { schneider, schwarz, laufende: lauf });
  const ready = decl.length >= 1 && (doko || kind !== 0 || decl.length === 2) && won !== null;
  const shown = bock ? v * 2 : v;
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="deal" role="dialog" aria-label={tr(`Runde ${roundNumber(g, roundRef)}`, `Round ${roundNumber(g, roundRef)}`)}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}{bock && <span className="deal-bock">Bock</span>}</h3>
          {!doko && <div className="seg" role="group" aria-label={tr('Spielart', 'Game type')}>
            {DEAL_KINDS.schafkopf.map((k, i) => <button key={k} id={`kind-${i}`} aria-pressed={kind === i} onClick={() => { setKind(i); setDecl(d => d.slice(0, i === 0 ? 2 : 1)); setLauf(0); }}>{['Sauspiel', 'Wenz', 'Solo'][i]}</button>)}
          </div>}
          <div className="eyebrow">{doko ? 'Re' : kind === 0 ? tr('Spieler und Partner', 'Player and partner') : tr('Wer spielt?', 'Who plays?')}</div>
          <div className="deal-who">
            {active.map(p => <button key={p.id} className="deal-p" aria-pressed={decl.includes(p.id)} onClick={() => tap(p.id)}><Avatar p={p} /><span>{p.name}</span></button>)}
          </div>
          {doko ? <div className="gebot-row deal-row">
            <span className="lbl">{tr('Spielwert', 'Game value')}</span>
            <button className="step" aria-label={tr('1 weniger', '1 less')} onClick={() => setValue(x => Math.max(1, x - 1))}>−</button>
            <b id="deal-value">{value}</b>
            <button className="step" aria-label={tr('1 mehr', '1 more')} onClick={() => setValue(x => x + 1)}>+</button>
          </div> : <>
            <div className="deal-extra">
              <button id="x-schneider" aria-pressed={schneider || schwarz} onClick={() => setSchneider(x => !x)}>Schneider</button>
              <button id="x-schwarz" aria-pressed={schwarz} onClick={() => setSchwarz(x => !x)}>Schwarz</button>
            </div>
            <div className="gebot-row deal-row">
              <span className="lbl">Laufende</span>
              <button className="step" aria-label={tr('1 weniger', '1 less')} onClick={() => setLauf(x => (x <= laufMin ? 0 : x - 1))}>−</button>
              <b id="deal-lauf">{lauf}</b>
              <button className="step" aria-label={tr('1 mehr', '1 more')} onClick={() => setLauf(x => Math.min(laufMax, Math.max(laufMin, x + 1)))}>+</button>
            </div>
          </>}
          {doko && !!rules.params?.bock && <label className="switch-row"><input type="checkbox" id="bock-add" checked={bockAdd} onChange={e => setBockAdd(e.target.checked)} /><span className="t"><b>{tr('Bock danach', 'Bock afterwards')}</b></span></label>}
          <div className="seg" role="group" aria-label={tr('Ausgang', 'Outcome')}>
            <button id="deal-won" aria-pressed={won === true} onClick={() => setWon(true)}>{doko ? (solo ? tr('Solo gewinnt', 'Solo wins') : tr('Re gewinnt', 'Re wins')) : tr('Gewonnen', 'Won')}</button>
            <button id="deal-lost" aria-pressed={won === false} onClick={() => setWon(false)}>{doko ? (solo ? tr('Solo verliert', 'Solo loses') : tr('Kontra gewinnt', 'Kontra wins')) : tr('Verloren', 'Lost')}</button>
          </div>
          <div className="pad-actions">
            <button className="primary" id="deal-go" disabled={!ready} onClick={() => a.setDeal({ declarers: decl, kind: doko ? (solo ? 1 : 0) : kind, value: v, won: !!won, bockAdd })}>
              {ready ? tr(`${shown} ${solo && !doko ? 'je Gegner' : ''} eintragen`.replace('  ', ' '), `Enter ${shown}${solo && !doko ? ' per opponent' : ''}`) : tr('Eintragen', 'Enter')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Skat: Alleinspieler, Spielwert-Rechner, gewonnen oder verloren; eingepasst zählt für niemanden */
function SkatSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  const a = act(), players = seated(g), dealer = players.length === 4 ? dealerOf(g)?.id : undefined;
  const [who, setWho] = useState<string | null>(null);
  const [game, setGame] = useState(3);
  const [spitzen, setSpitzen] = useState(1);
  const [x, setX] = useState<Record<string, boolean>>({});
  const [kontra, setKontra] = useState<0 | 1 | 2>(0);
  const [won, setWon] = useState<boolean | null>(null);
  const nul = !!SKAT_GAMES[game].nul, maxSp = game === 4 ? 4 : 11;
  const value = skatValue(game, { spitzen, ...x, kontra });
  const flip = (k: string) => setX(o => ({ ...o, [k]: !o[k] }));
  const ready = !!who && won !== null;
  const tog = (k: string, label: string) => <button id={`sx-${k}`} aria-pressed={!!x[k]} onClick={() => flip(k)}>{label}</button>;
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="skat" role="dialog" aria-label={tr(`Runde ${roundNumber(g, roundRef)}`, `Round ${roundNumber(g, roundRef)}`)}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</h3>
          <div className="deal-who">
            {players.filter(p => p.id !== dealer).map(p => <button key={p.id} className="deal-p" aria-pressed={who === p.id} onClick={() => setWho(p.id)}><Avatar p={p} /><span>{p.name}</span></button>)}
          </div>
          <div className="skat-games">
            {SKAT_GAMES.map((sg, i) => <button key={sg.label} id={`sg-${i}`} aria-pressed={game === i} onClick={() => { setGame(i); setSpitzen(s0 => Math.min(s0, i === 4 ? 4 : 11)); }}>{shown(sg.label)}<b>{sg.base}</b></button>)}
          </div>
          {!nul && <>
            <div className="gebot-row deal-row">
              <span className="lbl">{tr('Spitzen', 'Matadors')}</span>
              <button className="step" aria-label={tr('Spitzen weniger', 'Fewer matadors')} onClick={() => setSpitzen(v => Math.max(1, v - 1))}>−</button>
              <b id="skat-spitzen">{spitzen}</b>
              <button className="step" aria-label={tr('Spitzen mehr', 'More matadors')} onClick={() => setSpitzen(v => Math.min(maxSp, v + 1))}>+</button>
            </div>
            <div className="deal-extra skat-extra">
              {tog('hand', 'Hand')}{tog('schneider', 'Schneider')}{tog('schneiderAn', tr('Schneider angesagt', 'Schneider announced'))}
              {tog('schwarz', 'Schwarz')}{tog('schwarzAn', tr('Schwarz angesagt', 'Schwarz announced'))}{tog('ouvert', 'Ouvert')}
            </div>
          </>}
          <div className="seg" role="group" aria-label="Kontra">
            {([tr('Ohne', 'None'), 'Kontra', 'Re'] as const).map((k, i) => <button key={k} id={`kontra-${i}`} aria-pressed={kontra === i} onClick={() => setKontra(i as 0 | 1 | 2)}>{k}</button>)}
          </div>
          <div className="seg" role="group" aria-label={tr('Ausgang', 'Outcome')}>
            <button id="skat-won" aria-pressed={won === true} onClick={() => setWon(true)}>{tr('Gewonnen', 'Won')}</button>
            <button id="skat-lost" aria-pressed={won === false} onClick={() => setWon(false)}>{tr('Verloren', 'Lost')}</button>
          </div>
          <div className="pad-actions">
            <button className="secondary" id="pass-round" onClick={() => { a.closeSheet(); act().passRoundRef(roundRef); }}>{tr('Eingepasst', 'Passed in')}</button>
            <button className="primary" id="skat-go" disabled={!ready} onClick={() => a.setSkat({ player: who!, game, value, won: !!won })}>
              {tr(`${won === false ? `−${value * 2}` : value} eintragen`, `Enter ${won === false ? `−${value * 2}` : value}`)}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Scrabble am Ende: Wert der Reststeine je Spieler; wer zuerst fertig war, bekommt die Summe der anderen */
function RestSheet({ g }: { g: GameState }) {
  const a = act(), players = seated(g);
  const [rest, setRest] = useState<Record<string, number>>(Object.fromEntries(players.map(p => [p.id, 0])));
  const [first, setFirst] = useState<string | null>(null);
  const step = (id: string, d: number) => setRest(r => ({ ...r, [id]: Math.max(0, r[id] + d) }));
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="rest" role="dialog" aria-label={tr('Reststeine', 'Unplayed tiles')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Reststeine', 'Unplayed tiles')}</h3>
          <div className="rest-list">
            {players.map(p => (
              <div key={p.id} className="rest-row">
                <button className="rest-first" aria-pressed={first === p.id} aria-label={tr(`${p.name} war zuerst fertig`, `${p.name} went out first`)} onClick={() => setFirst(f => (f === p.id ? null : p.id))}><Avatar p={p} /><span>{p.name}</span></button>
                {first === p.id ? <b className="rest-done">{tr('fertig', 'out')}</b> : <>
                  <button className="step" aria-label={tr(`${p.name} weniger`, `${p.name} less`)} onClick={() => step(p.id, -1)}>−</button>
                  <b className="num" id={`rest-${p.id}`}>{rest[p.id]}</b>
                  <button className="step" aria-label={tr(`${p.name} mehr`, `${p.name} more`)} onClick={() => step(p.id, 1)}>+</button>
                </>}
              </div>
            ))}
          </div>
          <div className="pad-actions"><button className="primary" id="rest-go" onClick={() => a.setRest(first ? { ...rest, [first]: 0 } : rest, first)}>{tr('Verrechnen', 'Apply')}</button></div>
        </div>
      </div>
    </>
  );
}

/** Skyjo: wer hat die Runde beendet? */
function EnderSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  const a = act();
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="ender" role="dialog" aria-label={tr('Wer hat beendet?', 'Who went out?')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</h3>
          <div className="eyebrow">{tr('Wer hat beendet?', 'Who went out?')}</div>
          <div className="rank-list">
            {seated(g).map(p => <button key={p.id} className="rank-row" onClick={() => a.setEnder(p.id)}><Avatar p={p} /><span className="nm">{p.name}</span></button>)}
          </div>
          <div className="pad-actions"><button className="secondary" id="ender-skip" onClick={() => a.setEnder(null)}>{tr('Überspringen', 'Skip')}</button></div>
        </div>
      </div>
    </>
  );
}

/** Binokel: wer spielt, und optional das Gebot (in Zehnern) */
function BidderSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  const [who, setWho] = useState<string | null>(null);
  const base = seated(g).length === 3 ? 200 : 150;
  const [bid, setBid] = useState(base);
  // Übliche Gebote als Stufen, feiner mit Plus und Minus
  const steps = [0, 50, 100, 150, 200, 300].map(d => base + d);
  const a = act();
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="bidder" role="dialog" aria-label={tr('Wer spielt?', 'Who plays?')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</h3>
          <div className="eyebrow">{tr('Wer spielt?', 'Who plays?')}</div>
          <div className="rank-list">
            {seated(g).map(p => (
              <button key={p.id} className="rank-row" aria-pressed={who === p.id} onClick={() => setWho(p.id)}><Avatar p={p} /><span className="nm">{p.name}</span></button>
            ))}
          </div>
          {who && <div className="gebot-row">
            <span className="lbl">{tr('Gebot', 'Bid')}</span>
            <button className="step" aria-label={tr('10 weniger', '10 less')} onClick={() => setBid(b => Math.max(10, b - 10))}>−</button>
            <b id="gebot-val">{bid}</b>
            <button className="step" aria-label={tr('10 mehr', '10 more')} onClick={() => setBid(b => b + 10)}>+</button>
          </div>}
          {who && <div className="gebot-steps" id="gebot-steps">
            {steps.map(v => <button key={v} aria-pressed={bid === v} onClick={() => setBid(v)}>{v}</button>)}
          </div>}
          <div className="pad-actions">
            <button className="secondary" id="bidder-skip" onClick={() => a.setBidder(null, null)}>{tr('Ohne Gebot', 'No bid')}</button>
            <button className="primary" id="bidder-go" disabled={!who} onClick={() => a.setBidder(who, bid)}>{tr('Meldungen', 'Meld')}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Binokel im Ziffernblock: Schnelltasten des Feldes; mit Gebot ersetzen eigene Knöpfe das Mal −1 und Mal −2 */
function splitPadKeys(g: GameState, e: Edit): QuickKey[] {
  const f = fieldsOf(g)!.find(x => x.key === e.field), keys = f?.quick ?? [];
  return gebotOf(g, e.ref) ? keys.filter(k => k.op !== 'mul') : keys;
}

/** Kniffel-Bonus: erreicht „+35“, sonst ein kleiner Kuchen mit dem Fortschritt und wie viel noch fehlt */
function BonusMark({ g, pid }: { g: GameState; pid: string }) {
  const b = g.game.rules.params!.bonus!, u = upperSum(g, pid);
  if (u.bonus) return <span className="bon hit">+{u.bonus}</span>;
  const f = Math.min(1, u.sum / b.at), a = f * 2 * Math.PI, R = 7;
  const d = f >= 1 ? '' : `M8 8V${8 - R}A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${(8 + R * Math.sin(a)).toFixed(2)} ${(8 - R * Math.cos(a)).toFixed(2)}Z`;
  return (
    <span className="bon miss" aria-label={tr(`Noch ${b.at - u.sum} bis zum Bonus`, `${b.at - u.sum} to the bonus`)}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r={R} className="pie-bg" />{f > 0 && <path d={d} className="pie" />}</svg>
      {b.at - u.sum}
    </span>
  );
}

/** Qwixx: Kreuze je Farbe und Fehlwürfe zählen, Punkte rechnet die App */
function XSheet({ g, edit }: { g: GameState; edit: Edit }) {
  const rows = sheetOf(g) ?? [], players = seated(g), p = players.find(x => x.id === edit.playerId)!, ref = edit.ref as string;
  const total = scoreOf(g, ref, p.id);
  const next = [...players.slice(players.indexOf(p) + 1), ...players.slice(0, players.indexOf(p))].find(x => scoreOf(g, ref, x.id) === null);
  const a = act();
  // Kreuze zählen oder Punkte direkt; direkt eingetragene Punkte zeigen gleich „Punkte“
  const direct = fieldOf(g, ref, p.id, 'pts');
  const [mode, setMode] = useState<'x' | 'pts'>(direct !== null ? 'pts' : 'x');
  useEffect(() => { setMode(fieldOf(g, ref, p.id, 'pts') !== null ? 'pts' : 'x'); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = (k: string) => {
    const cur = direct ?? 0, neg = cur < 0, abs = String(Math.abs(cur));
    if (k === '−') { a.setSheetPts(cur ? -cur : 0); return; }
    const digits = k === '⌫' ? abs.slice(0, -1) : (abs === '0' ? '' : abs) + k;
    const v = Math.min(999, parseInt(digits || '0', 10));
    a.setSheetPts(neg ? -v : v);
  };
  return (
    <>
      <div className="scrim" onClick={() => a.closeSheet()} />
      <div className="bsheet" id="xsheet" role="dialog" aria-label={`${p.name}: Qwixx`}>
        <div className="grab" />
        <div className="sheet-body">
          <div className="pad-head">
            <span className="dot" style={{ ['--c' as string]: p.color, width: 14, height: 14 }} />
            <div className="who"><b>{p.name}</b></div>
            <div className="pad-display"><span className={'val' + (total === null ? ' ph' : '')}>{fmt(total ?? 0)}</span></div>
            <button className="icon-btn" onClick={() => a.closeSheet()} aria-label={tr('Schließen', 'Close')}><IconClose /></button>
          </div>
          <div className="seg xs-mode">
            <button id="xs-crosses" aria-pressed={mode === 'x'} onClick={() => { setMode('x'); if (direct !== null) a.setSheetPts(null); }}>{tr('Kreuze', 'Crosses')}</button>
            <button id="xs-points" aria-pressed={mode === 'pts'} onClick={() => { setMode('pts'); if (direct === null) a.setSheetPts(total ?? 0); }}>{tr('Punkte', 'Points')}</button>
          </div>
          {mode === 'pts' ? <div className="xs-keys">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '−', '0', '⌫'].map(k => <button key={k} className="key" aria-label={k === '⌫' ? tr('Löschen', 'Delete') : k === '−' ? tr('Minus', 'Minus') : k} onClick={() => key(k)}>{k === '⌫' ? <IconBackspace /> : k}</button>)}
          </div> : <>
          <div className="xs-head" aria-hidden="true"><span /><span>{tr('Kreuze', 'Crosses')}</span><span>{tr('Punkte', 'Points')}</span></div>
          <div className="xs-rows">
            {rows.map(row => {
              const n = fieldOf(g, ref, p.id, row.key) ?? 0;
              return (
                <div key={row.key} className="xs-row" data-row={row.key} style={css({ '--c': row.color })}>
                  <span className="xs-lbl">{shown(row.label ?? '')}</span>
                  <div className="xs-step">
                    <button className="pt-btn" aria-label={tr(`${shown(row.label ?? '')} weniger`, `${shown(row.label ?? '')} less`)} disabled={n <= 0} onClick={() => a.setSheet(row.key, n - 1)}>−</button>
                    <input className="xs-n" type="text" inputMode="numeric" pattern="[0-9]*" value={n} aria-label={tr(`Kreuze ${shown(row.label ?? '')}`, `Crosses ${shown(row.label ?? '')}`)}
                      onFocus={e => e.currentTarget.select()}
                      onChange={e => {
                        // Zwei Ziffern; passt das nicht, zählt die zuletzt getippte
                        const t = e.currentTarget.value.replace(/\D/g, '').slice(-2);
                        let v = parseInt(t, 10); if (v > row.max) v = parseInt(t.slice(-1), 10);
                        a.setSheet(row.key, Number.isNaN(v) ? 0 : Math.min(row.max, v));
                      }} />
                    <button className="pt-btn" aria-label={tr(`${shown(row.label ?? '')} mehr`, `${shown(row.label ?? '')} more`)} disabled={n >= row.max} onClick={() => a.setSheet(row.key, n + 1)}>+</button>
                  </div>
                  <span className={'xs-pts' + (sheetPoints(row, n) < 0 ? ' neg' : '')}>{fmt(sheetPoints(row, n))}</span>
                </div>
              );
            })}
          </div></>}
          <div className="pad-actions">
            <button className="primary" id="xsheet-next" disabled={total === null} onClick={() => a.sheetNext()}>{next ? tr(`Weiter zu ${next.name}`, `Next: ${next.name}`) : tr('Fertig', 'Done')}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Kniffel im Block: Werte der Kategorie direkt über dem Block wählen */
function CatPickSheet({ g, edit }: { g: GameState; edit: Edit }) {
  const r = liveRounds(g).find(x => x.id === edit.ref), cat = r?.cat;
  const p = seated(g).find(x => x.id === edit.playerId)!;
  const choices = catChoices(cat) ?? [], cur = edit.ref === 'new' ? null : scoreOf(g, edit.ref, p.id);
  const a = act();
  return (
    <>
      <div className="scrim" onClick={() => a.closePad()} />
      <div className="bsheet" id="cat-pick" role="dialog" aria-label={`${p.name}: ${shown(cat?.label ?? '')}`}>
        <div className="grab" />
        <div className="sheet-body">
          <div className="pad-head">
            <span className="dot" style={{ ['--c' as string]: p.color, width: 14, height: 14 }} />
            <div className="who"><b>{shown(cat?.label ?? '')}</b><small>{p.name}</small></div>
            <button className="icon-btn" onClick={a.closePad} aria-label={tr('Schließen', 'Close')}><IconClose /></button>
          </div>
          <div className={'cp-grid' + (choices.length > 6 ? ' many' : '')}>
            {choices.map(v => <button key={v} aria-pressed={cur === v} onClick={() => a.pick(v)}>{v}</button>)}
          </div>
          <div className="pad-actions">
            {cur !== null && <button className="secondary" id="cat-clear" onClick={() => { a.clear(); a.next(); }}>{tr('Leeren', 'Clear')}</button>}
            <button className="cp-strike" id="cat-strike" aria-pressed={cur === 0} onClick={() => a.pick(0)}>{tr('Streichen', 'Scratch')}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Kniffel: Zettel dessen, der dran ist; Kategorie antippen öffnet die Werte */
function CatTurnSheet({ g, playerId }: { g: GameState; playerId: string }) {
  const p = seated(g).find(x => x.id === playerId)!;
  const a = act();
  return (
    <>
      <div className="scrim" onClick={() => a.closePad()} />
      <div className="bsheet" id="cat-turn" role="dialog" aria-label={p.name} style={css({ '--c': p.color })}>
        <div className="grab" />
        <div className="sheet-body">
          <div className="pad-head">
            <span className="dot" style={{ ['--c' as string]: p.color, width: 14, height: 14 }} />
            <div className="who"><b>{p.name}</b></div>
            <button className="icon-btn" onClick={a.closePad} aria-label={tr('Schließen', 'Close')}><IconClose /></button>
          </div>
          <CatList g={g} p={p} current={defaultRef(g, p.id)} onPick={r => { if (r !== 'new') a.openPad(r, p.id); }} />
        </div>
      </div>
    </>
  );
}

/** Arschloch: Krone für den Präsidenten, kleines Häufchen für das Arschloch */
function RoleIcon({ kind }: { kind: 'p' | 'a' }) {
  return kind === 'p'
    ? <svg className="role-ic" viewBox="0 0 16 13" role="img" aria-label={tr('Präsident', 'President')}><path d="M1.6 11.6 1 3.2l4.1 3.4L8 1.4l2.9 5.2L15 3.2l-.6 8.4z" fill="#f0b13e" /></svg>
    : <svg className="role-ic" viewBox="0 0 18 16" role="img" aria-label={tr('Arschloch', 'Scum')}>
      <path d="M2 14.6c-1.4 0-1.6-2.6.4-3h13.2c2 .4 1.8 3-.4 3z" fill="#8a5a3c" /><path d="M4 11.6c-1.2-.2-1.2-2.6.6-2.8h8.8c1.8.2 1.8 2.6.6 2.8z" fill="#a06c48" />
      <path d="M6 8.8c-1-.3-.8-2.4.8-2.4h4.4c1.6 0 1.8 2.1.8 2.4z" fill="#8a5a3c" /><path d="M7.4 6.4C7.4 4.6 9 4 10 2.4c.6 1.6.8 3 .2 4z" fill="#a06c48" />
      <circle cx="7.2" cy="10.2" r=".9" fill="#fffaf2" /><circle cx="10.8" cy="10.2" r=".9" fill="#fffaf2" /></svg>;
}

// ---------------------------------------------------------------- Punkteverlauf als Kurve

/** Einfaches Rundenspiel: eine Zahl je Spieler und Runde */
const plainRounds = (g: GameState) => !isBids(g) && !isCats(g) && !isRanks(g) && !isResultOnly(g) && !isSplit(g) && !hasPhases(g);

/** Verlauf je Runde: der Spieler kräftig in seiner Farbe, die anderen leise dahinter.
 *  Punkte: Summe nach jeder Runde. Arschloch: Platz je Runde, oben der Präsident. */
function Curve({ g, p }: { g: GameState; p: Player }) {
  const ranks = isRanks(g), n0 = seated(g).length;
  const all: Record<string, number[]> = ranks
    ? Object.fromEntries(seated(g).map(x => [x.id, liveRounds(g).map(r => rankIn(g, r.id, x.id)).filter((v): v is number => v !== null)]))
    : runningTotals(g);
  const mine = all[p.id];
  if (!mine || mine.length < (ranks ? 2 : 3)) return null;
  const W = 320, H = 76, padL = 6, padR = 34, padT = 8, padB = 6;
  const vals = Object.values(all).flat();
  const lo = ranks ? 1 : Math.min(0, ...vals), hi = ranks ? n0 : Math.max(1, ...vals);
  const n = mine.length - 1;
  const x = (k: number) => padL + (k / n) * (W - padL - padR);
  // Plätze: 1 oben; Punkte: viel oben
  const y = (v: number) => padT + (ranks ? (v - lo) / (hi - lo) : 1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const path = (a: number[]) => a.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const last = mine[n];
  const lab = (v: number) => (ranks ? roleOf(v, n0).abbr : fmt(v));
  return (
    <div className="pp-curve">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${ranks ? tr('Plätze', 'Places') : tr('Punkteverlauf', 'Score history')} ${tr('von', 'of')} ${p.name}: ${(ranks ? mine : mine.slice(1)).map(lab).join(', ')}`}>
        <line className="base" x1={padL} x2={W - padR} y1={y(ranks ? hi : lo)} y2={y(ranks ? hi : lo)} />
        {Object.entries(all).filter(([id]) => id !== p.id).map(([id, a]) => <path key={id} className="other" d={path(a)} />)}
        <path className="mine" d={path(mine)} style={{ stroke: p.color }} />
        {ranks && mine.map((v, k) => <circle key={k} cx={x(k)} cy={y(v)} r="3" style={{ fill: p.color }} />)}
        <circle cx={x(n)} cy={y(last)} r="4.5" style={{ fill: p.color }} className="end" />
        <text x={x(n) + 9} y={y(last) + 4.5} className="val">{lab(last)}</text>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- Ziffernblock der Spielerseite

function Keypad({ g, edit, canUndo }: { g: GameState; edit: Edit; canUndo: boolean }) {
  const players = seated(g), i = players.findIndex(p => p.id === edit.playerId);
  const a = act();
  const d = (n: number) => <button key={n} className="key" onClick={() => a.digit(n)}>{n}</button>;
  const bids = isBids(g) && edit.ref !== 'new';
  const order = edit.field && edit.ref !== 'new' ? inputOrder(g, edit.ref) : null;
  const splitKeys = isSplit(g) ? fieldsOf(g)!.find(f => f.key === edit.field)?.quick : undefined;
  const back = useApp().fromOverview && !isCats(g);
  const nextP2 = back ? undefined : players[order ? order[order.indexOf(i) + 1] : i + 1];
  const cards = bids ? roundNumber(g, edit.ref) : 0;
  return (
    <div className="pp-panel">
      {bids ? (
        <div className="quick bids">
          {Array.from({ length: cards + 1 }, (_, k) => <button key={k} onClick={() => a.pick(k)}>{k}</button>)}
        </div>
      ) : <div className="quick">
        {(isCats(g) ? catKeys(g, edit.ref) : (splitKeys ?? quickKeys(g)).filter(k => !(isOutKey(k) && someoneOut(g, edit.ref, edit.playerId)))).map(k => (
          <button key={k.label} className={k.label.length > 3 || ((k.op === 'set' || k.op === 'rest') && k.label.length > 2) ? 'strike wide' : k.v < 0 ? 'strike' : ''}
            onClick={() => { if (isOutKey(k) && !isCats(g)) a.markOut(); else if (k.op === 'add') a.add(k.v); else if (k.op === 'mul') a.mul(k.v); else if (k.op === 'rest') a.rest(); else a.setValue(k.v); }}>{shown(k.label)}</button>
        ))}
      </div>}
      <div className="keys pp-keys">
        {d(1)}{d(2)}{d(3)}<button className="key fn" onClick={a.back} aria-label={tr('Löschen', 'Delete')}><IconBackspace /></button>
        {d(4)}{d(5)}{d(6)}<button className="key fn" onClick={a.clear} style={{ fontFamily: 'var(--f-body)', fontSize: 15 }}>{tr('Leeren', 'Clear')}</button>
        {d(7)}{d(8)}{d(9)}
        <button className="key go" onClick={a.next}>
          {isNoteField(edit.field) ? tr('Fertig', 'Done') : nextP2 ? tr('Weiter', 'Next') : tr('Fertig', 'Done')}
          <span className="go-to">{!isNoteField(edit.field) && nextP2 && <i style={css({ '--c': nextP2.color })} />}<span>{isNoteField(edit.field) ? tr('Punkte', 'Points') : nextP2 ? nextP2.name : tr('Überblick', 'Overview')}</span></span>
        </button>
        {bids
          ? <button className="key fn" id="field-toggle" onClick={() => a.selectField(edit.field === 'bid' ? 'tricks' : 'bid')} style={{ fontFamily: 'var(--f-body)', fontSize: 14 }}>{edit.field === 'bid' ? tr('Stiche', 'Tricks') : tr('Ansage', 'Bid')}</button>
          : <button className="key fn" onClick={a.sign} aria-label={tr('Vorzeichen', 'Sign')}>±</button>}{d(0)}
        <button className="key fn" onClick={a.undo} disabled={!canUndo} aria-label={tr('Rückgängig', 'Undo')}><IconUndo /></button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Wizard: Ansage und Stiche

function BidEntry({ g, p, roundId, edit }: { g: GameState; p: Player; roundId: string; edit: Edit | null }) {
  const players = seated(g), rounds = liveRounds(g), ri = rounds.findIndex(r => r.id === roundId), cards = ri + 1;
  const field = edit?.field ?? (fieldOf(g, roundId, p.id, 'bid') === null ? 'bid' : 'tricks');
  const val = (f: 'bid' | 'tricks') => (edit && edit.field === f ? numOf(edit.buf) : fieldOf(g, roundId, p.id, f));
  const sc = scoreOf(g, roundId, p.id);
  const sum = (f: 'bid' | 'tricks') => players.reduce((a, x) => a + (fieldOf(g, roundId, x.id, f) ?? 0), 0);
  const allTricks = players.every(x => fieldOf(g, roundId, x.id, 'tricks') !== null);
  const phase = bidPhase(g, roundId), sb = sum('bid'), stt = sum('tricks');
  const wrong = phase === 'tricks' && allTricks && stt !== cards;
  const hint = phase === 'bid' ? tr(`Angesagt sind ${sb} von ${cards}`, `Bids total ${sb} of ${cards}`) : wrong ? tr(`Stiche ergeben ${stt} statt ${cards}`, `Tricks add up to ${stt}, not ${cards}`) : tr(`Angesagt ${sb}, geholt ${stt} von ${cards}`, `Bid ${sb}, won ${stt} of ${cards}`);
  const box = (f: 'bid' | 'tricks', label: string) => {
    const v = val(f);
    return (
      <button className="wz-f" aria-pressed={f === field} onClick={() => { if (edit) act().selectField(f); }}>
        <small>{label}</small><b className={v === null ? 'ph' : ''}>{v === null ? '–' : v}</b>
      </button>
    );
  };
  return (
    <div className="pp-entry wz">
      <div className="wz-top">
        <div><div className="lbl">{tr(`Runde ${ri + 1} mit ${cards} ${cards === 1 ? 'Karte' : 'Karten'}`, `Round ${ri + 1} with ${cards} ${cards === 1 ? 'card' : 'cards'}`)}</div><small>{tr(`${players[ri % players.length].name} gibt`, `${players[ri % players.length].name} deals`)}</small></div>
        <span className={'wz-sc' + (sc !== null && sc < 0 ? ' neg' : '')}>{sc === null ? '' : fmt(sc)}</span>
      </div>
      <div className="wz-fields">{box('bid', tr('Ansage', 'Bid'))}{box('tricks', tr('Stiche', 'Tricks'))}</div>
      <div className={'wz-hint' + (wrong ? ' warn' : '')}>{hint}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Zweiteilige Runde (Binokel: Meldung und Stiche)

function SplitEntry({ g, p, roundRef, edit }: { g: GameState; p: Player; roundRef: RoundRef; edit: Edit | null }) {
  const fs = fieldsOf(g)!;
  const field = edit?.field ?? fs[0].key;
  const val = (f: string) => (edit && edit.field === f ? numOf(edit.buf) : roundRef === 'new' ? null : fieldOf(g, roundRef, p.id, f));
  const a = val(fs[0].key), b = val(fs[1].key);
  const sum = b === null ? null : (a ?? 0) + b;
  const box = (f: string, label: string) => {
    const v = val(f);
    return (
      <button className="wz-f" data-field={f} aria-pressed={f === field} onClick={() => { if (edit) act().selectField(f); }}>
        <small>{label}</small><b className={(v === null ? 'ph' : '') + (v !== null && v < 0 ? ' neg' : '')}>{v === null ? '–' : fmt(v)}</b>
      </button>
    );
  };
  return (
    <div className="pp-entry wz">
      <div className="wz-top">
        <div><div className="lbl">{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</div></div>
        <span className={'wz-sc' + (sum !== null && sum < 0 ? ' neg' : '')}>{sum === null ? '' : fmt(sum)}</span>
      </div>
      <div className="wz-fields">{box(fs[0].key, shown(fs[0].label))}{box(fs[1].key, shown(fs[1].label))}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Kniffel: nur passende Werte zur Auswahl

function CatPicker({ g, edit, canUndo }: { g: GameState; edit: Edit; canUndo: boolean }) {
  const cat = g.rounds.find(r => r.id === edit.ref)?.cat;
  const choices = catChoices(cat) ?? [];
  const cur = numOf(edit.buf);
  const a = act();
  return (
    <div className="pp-panel cat-pick">
      <div className={'cp-grid' + (choices.length > 6 ? ' many' : '')}>
        {choices.map(v => <button key={v} aria-pressed={cur === v} onClick={() => a.pick(v)}>{v}</button>)}
      </div>
      <div className="cp-row">
        <button className="cp-fn" onClick={a.undo} disabled={!canUndo} aria-label={tr('Rückgängig', 'Undo')}><IconUndo /></button>
        <button className="cp-fn" onClick={a.clear} disabled={cur === null}>{tr('Leeren', 'Clear')}</button>
        <button className="cp-strike" id="cat-strike" aria-pressed={cur === 0} onClick={() => a.pick(0)}>{tr('Streichen', 'Scratch')}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Kniffel, Phase 10, Nullsumme

/** Schnelltasten einer Kategorie: Vielfache, fester Wert und Streichen */
function catKeys(g: GameState, ref: RoundRef): QuickKey[] {
  const cat = ref === 'new' ? undefined : liveRounds(g).find(r => r.id === ref)?.cat;
  const vals = cat?.quick ?? (cat?.fixed ? [cat.fixed] : []);
  return [...vals.filter(v => v > 0).map(v => ({ label: String(v), op: 'set' as const, v })), { label: tr('Streichen', 'Scratch'), op: 'set' as const, v: 0 }];
}

function CatList({ g, p, current, onPick }: { g: GameState; p: Player; current: RoundRef; onPick: (r: RoundRef) => void }) {
  const rounds = liveRounds(g), u = upperSum(g, p.id), b = g.game.rules.params?.bonus;
  return (
    <div className="pp-cats">
      {rounds.map((r, i) => {
        const v = scoreOf(g, r.id, p.id);
        return (
          <Fragment key={r.id}>
            <button className="pp-cat" aria-current={r.id === current} onClick={() => onPick(r.id)}>
              <span>{shown(r.cat?.label ?? '')}</span><span className={'v' + (v === 0 ? ' struck' : '')}>{v === null ? '' : v === 0 ? <i className="strike-mark" role="img" aria-label={tr('gestrichen', 'scratched')} /> : fmt(v)}</span>
            </button>
            {b && r.cat?.section === 'up' && rounds[i + 1]?.cat?.section !== 'up' && (
              <div className={'pp-cat calc' + (u.bonus ? ' hit' : '')}><span>{tr(`Oben ${u.sum} von ${b.at}`, `Upper ${u.sum} of ${b.at}`)}</span><span>Bonus {u.bonus ? '+' + u.bonus : '–'}</span></div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/** Phasen nach der Originalkarte (Mattel), englisch: sets und runs */
const PHASES = isEn
  ? ['2 sets of 3', '1 set of 3 + 1 run of 4', '1 set of 4 + 1 run of 4', '1 run of 7', '1 run of 8',
    '1 run of 9', '2 sets of 4', '7 cards of one color', '1 set of 5 + 1 set of 2', '1 set of 5 + 1 set of 3']
  : ['2 Drillinge', '1 Drilling und 1 Viererfolge', '1 Vierling und 1 Viererfolge', '1 Siebenerfolge', '1 Achterfolge',
    '1 Neunerfolge', '2 Vierlinge', '7 Karten einer Farbe', '1 Fünfling und 1 Zwilling', '1 Fünfling und 1 Drilling'];

function PhaseCard({ g, p, roundRef, active }: { g: GameState; p: Player; roundRef: RoundRef; active: boolean }) {
  const rounds = liveRounds(g), ri = roundRef === 'new' ? rounds.length : rounds.findIndex(r => r.id === roundRef);
  const before = phasesDone(g, p.id, ri), total = phasesDone(g, p.id), attempt = Math.min(before + 1, 10);
  const ticked = roundRef !== 'new' && phaseIn(g, roundRef, p.id);
  return (
    <div className="ph-card" style={css({ '--c': p.color, '--on': onColor(p.color) })}>
      <div className="ph-dots">{Array.from({ length: 10 }, (_, k) => <i key={k} className={k < total ? 'on' : k === total ? 'now' : ''} />)}</div>
      <div className="ph-now"><small>Phase {attempt}</small><b>{PHASES[attempt - 1]}</b></div>
      <button className="ph-toggle" id="phase-toggle" aria-pressed={ticked} disabled={!active} onClick={() => act().togglePhase()}>{ticked ? tr('Geschafft', 'Complete') : tr('Geschafft?', 'Complete?')}</button>
    </div>
  );
}

/** Nullsumme (Schafkopf, Doppelkopf): Hinweis, wenn eine volle Runde nicht 0 ergibt */
function zeroSumHint(g: GameState, ref: RoundRef) {
  if (!g.game.rules.params?.zeroSum || ref === 'new' || !roundFull(g, ref)) return null;
  const sum = seated(g).reduce((a, p) => a + (scoreOf(g, ref, p.id) ?? 0), 0);
  return sum === 0 ? null : <div className="zs-hint">{tr(`Die Runde ergibt ${fmt(sum)} statt 0`, `The round adds up to ${fmt(sum)}, not 0`)}</div>;
}

/** Kniffel: Kategorien der laufenden Partie verwalten */
function CatSheet({ g }: { g: GameState }) {
  const [label, setLabel] = useState('');
  const [section, setSection] = useState<'up' | 'low'>('low');
  const [fixed, setFixed] = useState('');
  const rounds = liveRounds(g), extra = rounds.find(isExtraCat);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    act().addCategory({ label, section, ...(parseInt(fixed, 10) > 0 ? { fixed: parseInt(fixed, 10) } : {}) });
    setLabel(''); setFixed('');
  };
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={tr('Kategorien', 'Categories')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Kategorien', 'Categories')}</h3>
          <label className="switch-row">
            <input type="checkbox" id="xk-game" checked={!!extra} onChange={e => (e.target.checked ? act().addCategory(EXTRA_CAT) : extra && act().removeCategory(extra.id))} />
            <span className="t"><b>{shown(EXTRA_CAT.label)}</b></span>
          </label>
          <div className="menu-list cat-edit">
            {rounds.filter(r => r !== extra).map(r => (
              <div key={r.id} className="cat-row"><span>{shown(r.cat?.label ?? '')}</span><small>{r.cat?.section === 'up' ? tr('oben', 'upper') : tr('unten', 'lower')}</small>
                <button aria-label={tr(`${shown(r.cat?.label ?? '')} entfernen`, `Remove ${shown(r.cat?.label ?? '')}`)} onClick={() => act().removeCategory(r.id)}>✕</button></div>
            ))}
          </div>
          <form className="cat-add" onSubmit={add}>
            <input id="cat-name" value={label} onChange={e => setLabel(e.target.value)} placeholder={tr('Neue Kategorie', 'New category')} maxLength={24} autoComplete="off" />
            <input id="cat-fixed" value={fixed} onChange={e => setFixed(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder={tr('Punkte', 'Points')} inputMode="numeric" aria-label={tr('Feste Punkte', 'Fixed points')} />
            <div className="seg"><button type="button" aria-pressed={section === 'up'} onClick={() => setSection('up')}>{tr('Oben', 'Upper')}</button><button type="button" aria-pressed={section === 'low'} onClick={() => setSection('low')}>{tr('Unten', 'Lower')}</button></div>
            <button className="primary" type="submit" disabled={!label.trim()}>{tr('Hinzufügen', 'Add')}</button>
          </form>
        </div>
      </div>
    </>
  );
}

/** Notizfelder der laufenden Partie: anlegen und entfernen (zählen nicht zur Summe) */
/** Eigene Zettel, wo die Partie geleitet wird: Platz eines Freundes angetippt, der selbst einträgt */
function TakeSheet({ g, pid }: { g: GameState; pid: string }) {
  const p = seated(g).find(x => x.id === pid); if (!p) return null;
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" id="take" role="dialog" aria-label={p.name}><div className="grab" /><div className="sheet-body">
        <h3>{tr(`${p.name} trägt selbst ein`, `${p.name} keeps their own sheet`)}</h3>
        <div className="pad-actions">
          <button className="secondary" onClick={() => act().closeSheet()}>{tr('Abbrechen', 'Cancel')}</button>
          <button className="primary" id="take-over" onClick={() => act().takeOver(pid)}>{tr('Hier eintragen', 'Enter here')}</button>
        </div>
      </div></div>
    </>
  );
}

/** Reihenfolge am Tisch während der Partie: ziehen wie beim Spielstart */
function SeatsSheet({ g }: { g: GameState }) {
  const players = seated(g);
  const dnd = useReorder(players.length, (a, b) => act().moveSeat(a, b));
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={tr('Reihenfolge am Tisch', 'Seating order')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Reihenfolge am Tisch', 'Seating order')}</h3>
          <div className="list order">
            {players.map((p, i) => {
              const dragging = dnd.state?.index === i;
              return (
                <div key={p.id} className={'row order-row' + (dragging ? ' dragging' : '')}
                  style={dragging ? { transform: `translateY(${dnd.state!.offset}px)` } : undefined}>
                  <span className="grip" aria-label={tr(`${p.name} verschieben`, `Move ${p.name}`)} role="button"
                    onPointerDown={dnd.onDown(i)} onPointerMove={dnd.onMove} onPointerUp={dnd.onUp} onPointerCancel={dnd.onUp}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" /></svg>
                  </span>
                  <span className="dot" style={{ ['--c' as string]: p.color }} />
                  <span className="nm">{p.name}</span>
                </div>
              );
            })}
          </div>
          <button className="primary seats-done" onClick={() => act().closeSheet()}>{tr('Fertig', 'Done')}</button>
        </div>
      </div>
    </>
  );
}

function NotesSheet({ g }: { g: GameState }) {
  const [label, setLabel] = useState('');
  const notes = notesOf(g);
  const add = (e: React.FormEvent) => { e.preventDefault(); if (label.trim()) act().setGameNotes([...notes, label]); setLabel(''); };
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={tr('Notizfelder', 'Note fields')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Notizfelder', 'Note fields')}</h3>
          {notes.length > 0 && <div className="menu-list cat-edit">
            {notes.map(n => (
              <div key={n} className="cat-row"><span>{n}</span><small /><button aria-label={tr(`${n} entfernen`, `Remove ${n}`)} onClick={() => act().setGameNotes(notes.filter(x => x !== n))}>✕</button></div>
            ))}
          </div>}
          <form className="ser-add" onSubmit={add}>
            <input id="game-note" value={label} onChange={e => setLabel(e.target.value)} placeholder={tr('Neues Feld', 'New field')} maxLength={18} autoComplete="off" />
            <button className="primary" type="submit" disabled={!label.trim() || notes.length >= 4}>{tr('Hinzufügen', 'Add')}</button>
          </form>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Rang pro Runde (Arschloch)

/** Spielerseite: aktuelle Rolle und wie oft welche Rolle */
function RankCard({ g, p }: { g: GameState; p: Player }) {
  const n = seated(g).length, rounds = liveRounds(g).filter(r => rankIn(g, r.id, p.id) !== null);
  const last = rounds.length ? roleOf(rankIn(g, rounds[rounds.length - 1].id, p.id)!, n) : null;
  const count = (name: string) => rounds.filter(r => roleOf(rankIn(g, r.id, p.id)!, n).name === name).length;
  return (
    <div className="pp-entry rank-card">
      <div><div className="lbl">{last ? last.label : tr('Noch keine Rolle', 'No role yet')}</div>
        <small>{rounds.length ? tr(`${count('Präsident')}× Präsident, ${count('Arschloch')}× Arschloch`, `${count('Präsident')}× President, ${count('Arschloch')}× Scum`) : ''}</small></div>
      {last && <span className={'role-badge r-' + last.short.toLowerCase()}>{last.short}</span>}
    </div>
  );
}

/** Rollen verteilen: Spieler in der Reihenfolge antippen, in der sie fertig wurden */
function RankSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  const players = seated(g), n = players.length;
  const rankOf = (id: string) => (roundRef === 'new' ? null : rankIn(g, roundRef, id));
  const done = players.filter(p => rankOf(p.id) !== null).length;
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={tr('Rollen verteilen', 'Assign roles')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</h3>
          <div className="eyebrow">{done < n ? tr(`Wer wurde als ${done + 1}. fertig?`, `Who went out ${ordinal(done + 1)}?`) : tr('Verteilt', 'All assigned')}</div>
          <div className="rank-list">
            {players.map(p => {
              const r = rankOf(p.id), role = r === null ? null : roleOf(r, n);
              return (
                <button key={p.id} className={'rank-row' + (role ? ' set r-' + role.short.toLowerCase() : '')} onClick={() => act().rankTap(p.id)}>
                  <Avatar p={p} /><span className="nm">{p.name}</span>
                  {role ? <span className="rl"><small>{r}.</small>{role.label}</span> : <span className="rl ph">–</span>}
                </button>
              );
            })}
          </div>
          <div className="pad-actions">
            <button className="secondary" onClick={() => act().rankReset()} disabled={!done}>{tr('Zurücksetzen', 'Reset')}</button>
            <button className="primary" onClick={() => act().closeSheet()}>{tr('Fertig', 'Done')}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Uno: Sieger der Runde antippen, alle anderen bekommen 0 */
function WinnerSheet({ g, roundRef }: { g: GameState; roundRef: RoundRef }) {
  return (
    <>
      <div className="scrim" onClick={() => act().closeSheet()} />
      <div className="bsheet" role="dialog" aria-label={tr('Sieger der Runde', 'Round winner')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Runde', 'Round')} {roundNumber(g, roundRef)}</h3>
          <div className="eyebrow">{g.game.rules.params?.soloPrompt ? shown(g.game.rules.params.soloPrompt) : tr('Wer hat gewonnen?', 'Who won?')}</div>
          <div className="rank-list">
            {seated(g).map(p => (
              <button key={p.id} className="rank-row" onClick={() => act().pickWinner(p.id)}><Avatar p={p} /><span className="nm">{p.name}</span></button>
            ))}
          </div>
          {g.game.rules.params?.soloPrompt && <div className="pad-actions"><button className="secondary" id="pass-round" onClick={() => act().passRound()}>{tr('Eingepasst', 'Passed in')}</button></div>}
        </div>
      </div>
    </>
  );
}

/** Karten der laufenden Wizard-Runde (für den Fächer) */
function handCards(g: GameState): number {
  const rounds = liveRounds(g), i = rounds.findIndex(r => !roundFull(g, r.id));
  return i === -1 ? rounds.length : i + 1;
}
