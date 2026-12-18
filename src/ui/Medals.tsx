import { useState } from 'react';
import { createPortal } from 'react-dom';
import { emblem, pechEmblem } from './emblems';
import { plural, tr } from '../i18n';
import { gameMedals, playerClass, type Step } from '../game/awards';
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

/** Münze einer Stufe; Gold, Silber und Bronze sind eigene Abzeichen je Spiel, Pech ist Wolke oder Rabe */
function Coin({ cls, game }: { cls: string; game?: string }) {
  if (game && cls.startsWith('pech')) return <svg className="md-coin md-emblem" viewBox="-22 -22 44 44" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pechEmblem(game, cls.includes('two') ? 1 : 0) }} />;
  if (game && TIERS.includes(cls)) return <svg className="md-coin md-emblem" viewBox="-22 -22 44 44" aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblem(game, cls) }} />;
  return <i className={'md-coin ' + cls} />;
}

/**
 * Auszeichnungen stehen nur oben rechts im Profil: die drei besten (Gold vor Besonderem und Titeln,
 * dann Silber, dann Bronze). Antippen öffnet alle Auszeichnungen je Spiel samt Pech.
 */
export function Awards({ list, pid, titles, onGame }: { list: HistGame[]; pid: string; titles: PlayerTitle[]; onGame: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const all = gameMedals(list, pid);
  if (!all.length && !titles.length) return null;
  const got: { name: string; cls: string; game?: string; rank: number }[] = [];
  for (const m of all) {
    const i = m.steps.reduce((x, s, j) => (s.hit ? j : x), -1);
    if (i >= 0) got.push({ name: m.steps[i].name, cls: TIERS[i], game: m.key, rank: i === 2 ? 4 : i + 1 });
    m.special.filter(s => s.hit).forEach(s => got.push({ name: s.name, cls: 'special', rank: 3 }));
  }
  titles.forEach(t => got.push({ name: t.title, cls: 'special', rank: 3 }));
  const top = got.sort((a, b) => b.rank - a.rank).slice(0, 3);
  const row = (s: Step, cls: string, game?: string) => (
    <div key={cls + s.name} className={'md-step' + (s.hit ? '' : ' off')}>
      <Coin cls={cls} game={game} />
      <span className="t"><b>{s.name}</b><small>{s.rule}</small></span>
      {s.hit && <button className="md-game" onClick={() => { setOpen(false); onGame(s.hit!.gameId); }}>{dateShort(s.hit.at)}<small>{s.hit.value}</small></button>}
    </div>
  );
  return <>
    <button className={'pf-awards' + (top.length ? '' : ' none')} id="pf-awards" onClick={() => setOpen(true)}>
      {top.length ? top.map(x => <span key={x.name}><Coin cls={x.cls} game={x.game} />{x.name}</span>) : <span>{tr('Noch keine Auszeichnung', 'No awards yet')}</span>}
    </button>
    {open && createPortal(<>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="bsheet" id="medal-sheet" role="dialog" aria-label={tr('Auszeichnungen', 'Awards')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Auszeichnungen', 'Awards')}</h3>
          {titles.length > 0 && <div className="md-steps">{titles.map(t => (
            <div key={t.title} className="md-step"><i className="md-coin special" /><span className="t"><b>{t.title}</b><small>{t.reason}</small></span></div>
          ))}</div>}
          {all.map(m => {
            const ic = iconFor(m.key, m.name);
            return (
              <div key={m.key} className="md-game-group">
                <div className="md-gh"><GameIcon icon={ic.icon} tint={ic.tint} /><b>{m.name}</b></div>
                <div className="md-steps">{[...m.steps.map((s, i) => row(s, TIERS[i], m.key)).reverse(), ...m.special.map(s => row(s, 'special')), ...m.bad.map((s, i) => row(s, 'pech' + (i ? ' two' : ''), m.key))]}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>, document.body)}
  </>;
}
