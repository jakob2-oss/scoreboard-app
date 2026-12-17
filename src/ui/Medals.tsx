import { useState } from 'react';
import { plural, tr } from '../i18n';
import { gameMedals, playerClass, type GameMedals, type Step } from '../game/awards';
import type { HistGame, PlayerTitle } from '../game/stats';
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
      <span><b>{c.name}</b><small>{plural(c.points, 'Punkt', 'Punkte', 'point', 'points')}</small></span>
    </div>
  );
}

/** Oben rechts im Profil: die besten Auszeichnungen (Gold vor Besonderem vor Silber vor Bronze) und besondere Titel */
export function TopAwards({ list, pid, titles }: { list: HistGame[]; pid: string; titles: PlayerTitle[] }) {
  const got: { name: string; cls: string; rank: number }[] = [];
  for (const m of gameMedals(list, pid)) {
    const i = m.steps.reduce((x, s, j) => (s.hit ? j : x), -1);
    if (i >= 0) got.push({ name: m.steps[i].name, cls: TIERS[i], rank: i === 2 ? 4 : i + 1 });
    m.special.filter(s => s.hit).forEach(s => got.push({ name: s.name, cls: 'special', rank: 3 }));
  }
  titles.forEach(t => got.push({ name: t.title, cls: 'special', rank: 3 }));
  if (!got.length) return null;
  const top = got.sort((a, b) => b.rank - a.rank).slice(0, 3);
  return (
    <button className="pf-awards" id="pf-awards" onClick={() => document.getElementById('pf-medals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
      {top.map(x => <span key={x.name}><i className={'md-coin ' + x.cls} />{x.name}</span>)}
    </button>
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
export function Medals({ list, pid, onGame, only, titles = [] }: { list: HistGame[]; pid: string; onGame: (id: string) => void; only?: string | null; titles?: PlayerTitle[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const all = gameMedals(list, pid).filter(m => !only || m.key === only);
  if (!all.length && !titles.length) return null;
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
        {titles.map(t => (
          <div key={t.title} className="row md-row md-title">
            <i className="md-coin special" />
            <span className="t"><b>{t.title}</b><small>{t.reason}</small></span>
          </div>
        ))}
        {all.map(x => {
          const ic = iconFor(x.key, x.name);
          return (
            <button key={x.key} className="row md-row" onClick={() => setOpen(x.key)}>
              <GameIcon icon={ic.icon} tint={ic.tint} />
              <span className="t"><b>{x.name}</b></span>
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
