import { useEffect, useRef } from 'react';
import { tr } from '../i18n';
import { act, useApp } from '../store';
import type { GameState } from '../game/engine';
import { liveRounds, scoreOf, seated, sheetOf, sheetPoints } from '../game/engine';
import { canCross, canUncross, closedBy, crossCount, fehlOf, has, LOCK, maskOf, qxName, qxNumbers, qxOver, QX_ROWS } from '../game/qwixx';
import { fmt, onColor } from '../lib/color';
import { Avatar } from './Avatar';
import { IconUndo } from './icons';

const css = (o: Record<string, string>) => o as React.CSSProperties;

function Lock() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0" fill="none" /></svg>;
}

/** Ein Zettel: vier Reihen mit Schloss, Fehlwürfe, Summenzeile */
function Sheet({ g, pid }: { g: GameState; pid: string }) {
  const rows = sheetOf(g) ?? [], players = seated(g), a = act();
  const color = (k: string) => rows.find(r => r.key === k)?.color ?? '#888';
  const fehl = fehlOf(g, pid);
  const pts = QX_ROWS.map(k => sheetPoints(rows.find(r => r.key === k)!, crossCount(maskOf(g, pid, k))));
  const minus = fehl * 5, total = pts.reduce((x, y) => x + y, 0) - minus;
  return (
    <div className="qx-sheet">
      {QX_ROWS.map((k, ri) => {
        const m = maskOf(g, pid, k), by = closedBy(g, k), mine = by.includes(pid), other = !mine && by.length > 0;
        const last = (() => { for (let i = 10; i >= 0; i--) if (has(m, i)) return i; return -1; })();
        const n = crossCount(m);
        return (
          <div key={k} className={'qx-row' + (mine ? ' done' : '') + (other ? ' closed' : '')} data-row={k} style={css({ '--c': color(k) })}>
            <div className="qx-h">
              <span>{qxName(k)}</span>
              <span className="qx-pts">{other ? <i>{tr(`Geschlossen von ${by.map(id => players.find(p => p.id === id)?.name).join(' und ')}`, `Locked by ${by.map(id => players.find(p => p.id === id)?.name).join(' and ')}`)}</i> : n > 0 && <i>{n}×</i>}{pts[ri]}</span>
            </div>
            <div className="qx-cells">
              {qxNumbers(k).map((num, i) => {
                const x = has(m, i), gone = !x && i < last;
                const live = x ? canUncross(g, pid, k, i) : canCross(g, pid, k, i);
                return <button key={i} className={'qx-cell' + (x ? ' x' : '') + (gone ? ' gone' : '')} disabled={!live}
                  aria-label={`${qxName(k)} ${num}`} aria-pressed={x} onClick={() => a.qxTap(pid, k, i)}><span>{num}</span></button>;
              })}
              <span className={'qx-cell lock' + (has(m, LOCK) ? ' x' : '')} aria-label={tr('Schloss', 'Lock')}><Lock /></span>
            </div>
          </div>
        );
      })}
      <div className="qx-fehl">
        <span className="qx-fl">{tr('Fehlwürfe', 'Penalties')}</span>
        <div className="qx-boxes">
          {[0, 1, 2, 3].map(i => <button key={i} className={'qx-box' + (i < fehl ? ' x' : '')} aria-label={tr(`Fehlwurf ${i + 1}`, `Penalty ${i + 1}`)} aria-pressed={i < fehl}
            disabled={i !== fehl && i !== fehl - 1} onClick={() => a.qxFehl(pid, i < fehl ? -1 : 1)} />)}
        </div>
        <span className={'qx-fv' + (minus ? ' neg' : '')}>{fmt(-minus)}</span>
      </div>
      <div className="qx-sum" aria-label={tr('Summe', 'Total')}>
        {QX_ROWS.map((k, ri) => <Fragment2 key={k} op={ri ? '+' : ''}><span className="qx-t" style={css({ '--c': color(k) })}>{pts[ri]}</span></Fragment2>)}
        <span className="qx-op">−</span><span className="qx-t" style={css({ '--c': '#8f8aa8' })}>{minus}</span>
        <span className="qx-op">=</span><span className="qx-tot">{fmt(total)}</span>
      </div>
    </div>
  );
}
const Fragment2 = ({ op, children }: { op: string; children: React.ReactNode }) => <>{op && <span className="qx-op">{op}</span>}{children}</>;

/** Qwixx mit ganzem Zettel: oben die Spielerleiste, darunter die Zettel zum Wischen */
export function QwixxBoard({ g }: { g: GameState }) {
  const { qxAt } = useApp();
  const players = seated(g), r = liveRounds(g)[0];
  const swipe = useRef<HTMLDivElement>(null);
  const at = Math.min(qxAt, players.length - 1);
  // Leiste angetippt: zum Zettel blättern; Wischen: Leiste folgt
  useEffect(() => {
    const el = swipe.current; if (!el) return;
    const want = at * el.clientWidth;
    if (Math.abs(el.scrollLeft - want) > 2) el.scrollTo({ left: want, behavior: 'smooth' });
  }, [at]);
  const onScroll = () => {
    const el = swipe.current; if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (Math.abs(el.scrollLeft - i * el.clientWidth) < 4) act().qxGo(i);
  };
  return (
    <div className="qx">
      <div className="qx-who gutter" role="tablist">
        {players.map((p, i) => {
          const v = r ? scoreOf(g, r.id, p.id) : null;
          return (
            <button key={p.id} role="tab" className="qx-p" aria-current={i === at} aria-label={p.name} style={css({ '--c': p.color, '--on': onColor(p.color) })} onClick={() => act().qxGo(i)}>
              <Avatar p={p} /><span className="t"><small>{p.name}</small><b>{fmt(v ?? 0)}</b></span>
            </button>
          );
        })}
      </div>
      <div className="qx-swipe" ref={swipe} onScroll={onScroll}>
        {players.map(p => <section key={p.id} className="qx-page gutter" aria-label={p.name} style={css({ '--pc': p.color })}><div className="qx-paper"><Sheet g={g} pid={p.id} /></div></section>)}
      </div>
    </div>
  );
}

/** Unten: Rückgängig, Fehlwurf für den gezeigten Zettel, am Spielende Auswerten */
export function QwixxDock({ g, canUndo }: { g: GameState; canUndo: boolean }) {
  const { qxAt } = useApp();
  const players = seated(g), p = players[Math.min(qxAt, players.length - 1)];
  const over = qxOver(g);
  return (
    <>
      <button className="secondary" disabled={!canUndo} onClick={() => act().undo()} aria-label={tr('Rückgängig', 'Undo')}><IconUndo /></button>
      {over
        ? <button className="primary" id="evaluate" onClick={() => act().openSheet('result')}>{tr('Auswerten', 'Evaluate')}</button>
        : <button className="primary" id="qx-fehl" disabled={fehlOf(g, p.id) >= 4} onClick={() => act().qxFehl(p.id, 1)}>{tr('Fehlwurf', 'Penalty')}</button>}
    </>
  );
}
