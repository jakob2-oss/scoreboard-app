import { useState } from 'react';
import { tr } from '../i18n';
import { gameMedals, playerClass, type GameMedals, type Step } from '../game/awards';
import type { HistGame } from '../game/stats';
import { GameIcon } from './GamePage';
import { dateShort, iconFor } from './lookup';

const TIERS = ['bronze', 'silber', 'gold'];

/** Klasse unter dem Namen: Nummer im Punkte-Ring, Name und Weg zur nächsten Klasse */
export function ClassBadge({ list, pid }: { list: HistGame[]; pid: string }) {
  const c = playerClass(list, pid);
  const share = c.next === null ? 1 : (c.points - c.from) / (c.next - c.from);
  const R = 15, C = 2 * Math.PI * R;
  return (
    <div className="pf-class" id="pf-class">
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={R} className="ring" />
        <circle cx="18" cy="18" r={R} className="fill" strokeDasharray={`${Math.max(0.01, share) * C} ${C}`} transform="rotate(-90 18 18)" />
        <text x="18" y="22.5" textAnchor="middle">{c.level}</text>
      </svg>
      <span><b>{c.name}</b><small>{c.next === null ? tr(`${c.points} Punkte`, `${c.points} points`) : tr(`${c.points} von ${c.next} Punkten`, `${c.points} of ${c.next} points`)}</small></span>
    </div>
  );
}

/** Münzen eines Spiels übereinander: Gold oben, nicht erreichte blass */
function Stack({ m }: { m: GameMedals }) {
  return (
    <span className="md-stack" aria-hidden="true">
      {m.steps.map((s, i) => <i key={i} className={'md-coin ' + TIERS[i] + (s.hit ? '' : ' off')} />)}
      {m.special.filter(s => s.hit).map((_, i) => <i key={'s' + i} className="md-coin special" />)}
      {m.bad.some(s => s.hit) && <i className={'md-coin pech' + (m.bad[1]?.hit ? ' two' : '')} />}
    </span>
  );
}

/** Auszeichnungen je Spiel; Antippen zeigt Stufen und die Partie, die sie gebracht hat */
export function Medals({ list, pid, onGame, only }: { list: HistGame[]; pid: string; onGame: (id: string) => void; only?: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  const all = gameMedals(list, pid).filter(m => !only || m.key === only);
  if (!all.length) return null;
  const m = all.find(x => x.key === open);
  const row = (s: Step, cls: string) => (
    <div key={cls + s.name} className={'md-step' + (s.hit ? '' : ' off')}>
      <i className={'md-coin ' + cls} />
      <span className="t"><b>{s.name}</b><small>{s.rule}</small></span>
      {s.hit && <button className="md-game" onClick={() => { setOpen(null); onGame(s.hit!.gameId); }}>{dateShort(s.hit.at)}<small>{s.hit.value}</small></button>}
    </div>
  );
  return (
    <div className="group" id="pf-medals"><div className="eyebrow">{tr('Auszeichnungen', 'Awards')}</div>
      <div className="list">
        {all.map(x => {
          const ic = iconFor(x.key, x.name), got = x.steps.filter(s => s.hit).length;
          return (
            <button key={x.key} className="row md-row" onClick={() => setOpen(x.key)}>
              <GameIcon icon={ic.icon} tint={ic.tint} />
              <span className="t"><b>{x.name}</b><small>{got ? x.steps[got - 1].name : tr('Noch keine Stufe', 'No level yet')}</small></span>
              <Stack m={x} />
            </button>
          );
        })}
      </div>
      {m && <>
        <div className="scrim" onClick={() => setOpen(null)} />
        <div className="bsheet" id="medal-sheet" role="dialog" aria-label={m.name}>
          <div className="grab" />
          <div className="sheet-body">
            <h3>{m.name}</h3>
            <div className="md-steps">{[...m.steps.map((s, i) => row(s, TIERS[i])).reverse(), ...m.special.map(s => row(s, 'special'))]}</div>
            <div className="eyebrow">{tr('Pech', 'Bad luck')}</div>
            <div className="md-steps">{m.bad.map((s, i) => row(s, 'pech' + (i ? ' two' : '')))}</div>
          </div>
        </div>
      </>}
    </div>
  );
}
