import { useState } from 'react';
import { createPortal } from 'react-dom';
import { emblem, pechEmblem } from './emblems';
import { plural, tr } from '../i18n';
import { gameMedals, playerClass, type EarnedAward, type GameMedals, type PlayerClass, type Step } from '../game/awards';
import type { HistGame, PlayerTitle } from '../game/stats';
import { GameIcon } from './GamePage';
import { dateShort, iconFor } from './lookup';

const TIERS = ['bronze', 'silber', 'gold'];

/** Klasse unter dem Namen: Nummer im Punkte-Ring, Name und Weg zur nächsten Klasse */
export function ClassBadge({ list, pid, klass }: { list?: HistGame[]; pid?: string; klass?: PlayerClass }) {
  const c = klass ?? playerClass(list ?? [], pid ?? '');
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
  const [more, setMore] = useState(false);
  const all = gameMedals(list, pid);
  if (!all.length && !titles.length) return null;
  const got: { name: string; cls: string; game?: string; rank: number }[] = [];
  for (const m of all) {
    const i = m.steps.reduce((x, s, j) => (s.hit ? j : x), -1);
    if (i >= 0) got.push({ name: m.steps[i].name, cls: TIERS[i], game: m.key, rank: i === 2 ? 4 : i + 1 });
    m.special.filter(s => s.hit).forEach(s => got.push({ name: s.name, cls: 'special', rank: 3 }));
    m.bad.forEach((s, j) => { if (s.hit) got.push({ name: s.name, cls: 'pech' + (j ? ' two' : ''), game: m.key, rank: 0.5 + j * 0.1 }); });
  }
  titles.forEach(t => got.push({ name: t.title, cls: 'special', rank: 3 }));
  const top = got.sort((a, b) => b.rank - a.rank).slice(0, 3);
  // Alle Zeilen je Spiel: Stufen von Gold abwärts, Besonderes, Pech; erreicht oben, noch offen aufklappbar
  const rowsOf = (m: GameMedals) => [...m.steps.map((s, i) => ({ s, cls: TIERS[i], game: m.key as string | undefined })).reverse(), ...m.special.map(s => ({ s, cls: 'special', game: undefined })),
    ...m.bad.map((s, i) => ({ s, cls: 'pech' + (i ? ' two' : ''), game: m.key as string | undefined }))];
  const groups = (hit: boolean) => all.map(m => {
    const list = rowsOf(m).filter(x => !!x.s.hit === hit); if (!list.length) return null;
    const ic = iconFor(m.key, m.name);
    return (
      <div key={m.key + hit} className="md-game-group">
        <div className="md-gh"><GameIcon icon={ic.icon} tint={ic.tint} /><b>{m.name}</b></div>
        <div className="md-steps">{list.map(x => row(x.s, x.cls, x.game))}</div>
      </div>
    );
  });
  const hasAny = titles.length > 0 || all.some(m => rowsOf(m).some(x => x.s.hit));
  const openCount = all.reduce((n, m) => n + rowsOf(m).filter(x => !x.s.hit).length, 0);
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
          {groups(true)}
          {openCount > 0 && hasAny && <>
            <button className="grp-head md-more" id="medal-more" aria-expanded={more} onClick={() => setMore(!more)}>
              <span className="eyebrow">{tr('Noch offen', 'Still to get')}</span><span className="grp-count">{openCount}</span>
              <svg className="grp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
            </button>
            {more && groups(false)}
          </>}
          {!hasAny && groups(false)}
        </div>
      </div>
    </>, document.body)}
  </>;
}

/** Auszeichnungen eines Freundes (vom Server): oben die drei besten, Antippen zeigt alle erreichten je Spiel */
export function RemoteAwards({ earned }: { earned: EarnedAward[] }) {
  const [open, setOpen] = useState(false);
  if (!earned.length) return null;
  const top = earned.slice(0, 3);
  const titles = earned.filter(x => !x.game);
  const byGame = [...earned.filter(x => x.game).reduce((m, x) => m.set(x.game!, [...(m.get(x.game!) ?? []), x]), new Map<string, EarnedAward[]>()).entries()];
  return <>
    <button className="pf-awards" id="pf-awards" onClick={() => setOpen(true)}>
      {top.map(x => <span key={x.name + x.game}><Coin cls={x.cls} game={x.game} />{x.name}</span>)}
    </button>
    {open && createPortal(<>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="bsheet" id="medal-sheet" role="dialog" aria-label={tr('Auszeichnungen', 'Awards')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Auszeichnungen', 'Awards')}</h3>
          {titles.length > 0 && <div className="md-steps">{titles.map(t => (
            <div key={t.name} className="md-step"><i className="md-coin special" /><span className="t"><b>{t.name}</b><small>{t.rule}</small></span></div>
          ))}</div>}
          {byGame.map(([key, list]) => {
            const name = list[0].gname ?? '', ic = iconFor(key, name);
            return (
              <div key={key} className="md-game-group">
                <div className="md-gh"><GameIcon icon={ic.icon} tint={ic.tint} /><b>{name}</b></div>
                <div className="md-steps">{list.map(x => (
                  <div key={x.cls + x.name} className="md-step"><Coin cls={x.cls} game={x.game} />
                    <span className="t"><b>{x.name}</b><small>{x.rule}</small></span>
                    {x.at && <span className="md-game">{dateShort(x.at)}<small>{x.value}</small></span>}
                  </div>
                ))}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>, document.body)}
  </>;
}
