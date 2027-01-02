import { useEffect, useRef, useState } from 'react';
import { tr } from '../i18n';
import { act, useApp } from '../store';
import type { GameState } from '../game/engine';
import { liveRounds, scoreOf, seated, sheetOf, sheetPoints } from '../game/engine';
import { canCross, canUncross, closedBy, crossCount, fehlOf, has, LOCK, maskOf, qxName, qxNumbers, qxOver, QX_ROWS } from '../game/qwixx';
import { fmt, onColor } from '../lib/color';
import { Avatar } from './Avatar';
import { IconBack, IconDots, IconUndo } from './icons';
import { SyncDot } from '../sync/SyncDot';
import { accentStyle } from './accent';

const css = (o: Record<string, string>) => o as React.CSSProperties;

function Lock() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0" fill="none" /></svg>;
}

/** Ein Zettel quer: links Name und Punkte der Reihe, rechts die zwölf Felder mit Schloss */
function Sheet({ g, pid }: { g: GameState; pid: string }) {
  const rows = sheetOf(g) ?? [], players = seated(g), a = act();
  const color = (k: string) => rows.find(r => r.key === k)?.color ?? '#888';
  return (
    <div className="qx-sheet">
      {QX_ROWS.map(k => {
        const m = maskOf(g, pid, k), by = closedBy(g, k), mine = by.includes(pid), other = !mine && by.length > 0;
        const last = (() => { for (let i = 10; i >= 0; i--) if (has(m, i)) return i; return -1; })();
        const n = crossCount(m), pts = sheetPoints(rows.find(r => r.key === k)!, n);
        const names = by.map(id => players.find(p => p.id === id)?.name).join(tr(' und ', ' and '));
        return (
          <div key={k} className={'qx-row' + (mine ? ' done' : '') + (other ? ' closed' : '')} data-row={k} style={css({ '--c': color(k) })}>
            <div className="qx-h">
              <span className="qx-nm"><span>{qxName(k)}</span><b className="qx-pts">{pts}</b></span>
              <small>{other ? tr(`Geschlossen von ${names}`, `Locked by ${names}`) : n > 0 ? `${n}×` : ''}</small>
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
    </div>
  );
}

/** Unten: Fehlwürfe, Rückgängig und Fehlwurf (am Spielende Auswerten) */
function Foot({ g, pid, canUndo }: { g: GameState; pid: string; canUndo: boolean }) {
  const a = act();
  const fehl = fehlOf(g, pid), minus = fehl * 5;
  return (
    <div className="qx-foot">
      <div className="qx-fehl">
        <span className="qx-fl">{tr('Fehlwürfe', 'Penalties')}</span>
        <div className="qx-boxes">
          {[0, 1, 2, 3].map(i => <button key={i} className={'qx-box' + (i < fehl ? ' x' : '')} aria-label={tr(`Fehlwurf ${i + 1}`, `Penalty ${i + 1}`)} aria-pressed={i < fehl}
            disabled={i !== fehl && i !== fehl - 1} onClick={() => a.qxFehl(pid, i < fehl ? -1 : 1)} />)}
        </div>
        <span className={'qx-fv' + (minus ? ' neg' : '')}>{fmt(-minus)}</span>
      </div>
      <span className="grow" />
      <button className="secondary qx-undo" disabled={!canUndo} onClick={() => a.undo()} aria-label={tr('Rückgängig', 'Undo')}><IconUndo /></button>
      {qxOver(g)
        ? <button className="primary" id="evaluate" onClick={() => a.openSheet('result')}>{tr('Auswerten', 'Evaluate')}</button>
        : <button className="primary" id="qx-fehl" disabled={fehl >= 4} onClick={() => a.qxFehl(pid, 1)}>{tr('Fehlwurf', 'Penalty')}</button>}
    </div>
  );
}

/** Hochkant gehalten? Dann liegt der Zettel gedreht, das Handy wird quer gehalten */
const upright = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth;

/** Qwixx mit ganzem Zettel, immer quer: oben Zurück, Spielerleiste, Beenden und Menü, darunter der Zettel */
export function QwixxBoard({ g, back, canUndo }: { g: GameState; back: string; canUndo: boolean }) {
  const { qxAt, ownOnly } = useApp();
  const players = seated(g), r = liveRounds(g)[0];
  const at = Math.min(qxAt, players.length - 1), p = players[at];
  const [turned, setTurned] = useState(upright);
  useEffect(() => { const on = () => setTurned(upright()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  // Wischen zum nächsten Zettel. Gedreht läuft die Zettel-Waagrechte am Handy von oben nach unten.
  const t0 = useRef<{ x: number; y: number } | null>(null);
  const onStart = (e: React.TouchEvent) => { const t = e.touches[0]; t0.current = { x: t.clientX, y: t.clientY }; };
  const onEnd = (e: React.TouchEvent) => {
    const s0 = t0.current, t = e.changedTouches[0]; t0.current = null; if (!s0 || !t) return;
    const dx = turned ? t.clientY - s0.y : t.clientX - s0.x, dy = turned ? s0.x - t.clientX : t.clientY - s0.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const i = at + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < players.length) act().qxGo(i);
  };
  return (
    <div className={'qx-land' + (turned ? ' turned' : '')} id="qx-land" style={accentStyle(g.game.rules.key)}>
      <div className="qx-top">
        <button className="icon-btn" onClick={() => act().leaveGame()} aria-label={back}><IconBack /></button>
        <div className="qx-who" role="tablist">
          {players.map((pl, i) => {
            const v = r ? scoreOf(g, r.id, pl.id) : null;
            return (
              <button key={pl.id} role="tab" className="qx-p" aria-current={i === at} aria-label={pl.name} style={css({ '--c': pl.color, '--on': onColor(pl.color) })} onClick={() => act().qxGo(i)}>
                <Avatar p={pl} /><span className="t"><small>{pl.name}</small><b>{fmt(v ?? 0)}</b></span>
              </button>
            );
          })}
        </div>
        <SyncDot />
        {!ownOnly && <button className="text-btn" onClick={() => act().openSheet('result')}>{tr('Beenden', 'Finish')}</button>}
        <button className="icon-btn" onClick={() => act().openSheet('menu')} aria-label={tr('Menü', 'Menu')}><IconDots /></button>
      </div>
      <section key={p.id} className="qx-page" aria-label={p.name} style={css({ '--pc': p.color })} onTouchStart={onStart} onTouchEnd={onEnd}>
        <div className="qx-paper"><Sheet g={g} pid={p.id} /></div>
      </section>
      <Foot g={g} pid={p.id} canUndo={canUndo} />
    </div>
  );
}
