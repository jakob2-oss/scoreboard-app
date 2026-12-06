import { useState } from 'react';
import { shown, tr } from '../i18n';
import type { Category } from '../model/types';
import { MAX_SPAN, catKind, multOf, withKind, type CatKind } from '../game/templates';

type Bonus = { at: number; value: number } | null;

const num = (v: string) => parseInt(v.replace(/\D/g, '').slice(0, 3), 10) || 0;
const show = (n: number) => (n ? String(n) : '');

/** Kurzfassung der Wertung einer Kategorie, z. B. „3 bis 15“, „25“, „frei“ */
export function catSummary(c: Category): string {
  const k = catKind(c);
  if (k === 'mult') return tr(`${c.quick![0]} bis ${c.quick![c.quick!.length - 1]}`, `${c.quick![0]} to ${c.quick![c.quick!.length - 1]}`);
  if (k === 'fixed') return String(c.fixed);
  if (k === 'range') return tr(`${c.range![0]} bis ${c.range![1]}`, `${c.range![0]} to ${c.range![1]}`);
  return tr('frei', 'any');
}

const KINDS: [CatKind, string][] = [['mult', tr('Augen', 'Pips')], ['fixed', tr('Fest', 'Fixed')], ['range', tr('Spanne', 'Range')], ['free', tr('Frei', 'Any')]];

function Chevron({ up }: { up?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>;
}

/** Kategorien eines eigenen Kniffel-Spiels: Zeilen oben und unten, Wertung je Zeile, Bonus für oben */
export function CatEditor({ cats, bonus, onCats, onBonus }: { cats: Category[]; bonus: Bonus; onCats: (c: Category[]) => void; onBonus: (b: Bonus) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [name, setName] = useState('');
  const set = (i: number, c: Category) => onCats(cats.map((x, k) => (k === i ? c : x)));
  /** Innerhalb der eigenen Hälfte verschieben */
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= cats.length || cats[j].section !== cats[i].section) return;
    const next = [...cats]; [next[i], next[j]] = [next[j], next[i]]; onCats(next); setOpen(j);
  };
  /** Hälfte wechseln: ans Ende der anderen Hälfte */
  const section = (i: number, sec: 'up' | 'low') => {
    if (cats[i].section === sec) return;
    const c = { ...cats[i], section: sec }, rest = cats.filter((_, k) => k !== i);
    const ups = rest.filter(x => x.section === 'up'), lows = rest.filter(x => x.section !== 'up');
    const next = sec === 'up' ? [...ups, c, ...lows] : [...ups, ...lows, c];
    onCats(next); setOpen(next.indexOf(c));
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const label = name.trim(); if (!label) return;
    const next = [...cats, { label, section: 'low' as const, fixed: 25 }];
    onCats(next); setOpen(next.length - 1); setName('');
  };
  const group = (sec: 'up' | 'low') => cats.map((c, i) => [c, i] as const).filter(([c]) => (c.section === 'up') === (sec === 'up'));
  const row = ([c, i]: readonly [Category, number]) => {
    const k = catKind(c), first = i === 0 || cats[i - 1].section !== c.section, last = i === cats.length - 1 || cats[i + 1].section !== c.section;
    return (
      <div key={i} className={'ce-item' + (open === i ? ' open' : '')}>
        <button className="ce-row" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
          <span>{shown(c.label) || '–'}</span><small>{catSummary(c)}</small>
        </button>
        {open === i && <div className="ce-body">
          <input className="ce-name" value={c.label} maxLength={24} autoComplete="off" aria-label={tr('Name der Kategorie', 'Category name')} onChange={e => set(i, { ...c, label: e.target.value })} />
          <div className="seg">
            <button aria-pressed={c.section === 'up'} onClick={() => section(i, 'up')}>{tr('Oben', 'Upper')}</button>
            <button aria-pressed={c.section !== 'up'} onClick={() => section(i, 'low')}>{tr('Unten', 'Lower')}</button>
          </div>
          <div className="seg ce-kind">
            {KINDS.map(([kk, l]) => <button key={kk} aria-pressed={k === kk} onClick={() => set(i, withKind(c, kk))}>{l}</button>)}
          </div>
          {k === 'mult' && <label className="ce-num"><span>{tr('Augenzahl', 'Pip value')}</span>
            <input inputMode="numeric" value={show(c.quick![0])} onChange={e => set(i, { ...c, quick: multOf(num(e.target.value)) })} /></label>}
          {k === 'fixed' && <label className="ce-num"><span>{tr('Punkte', 'Points')}</span>
            <input inputMode="numeric" value={show(c.fixed!)} onChange={e => set(i, { ...c, fixed: num(e.target.value) })} /></label>}
          {k === 'range' && <div className="ce-range">
            <label className="ce-num"><span>{tr('Von', 'From')}</span><input inputMode="numeric" value={show(c.range![0])} onChange={e => set(i, { ...c, range: [num(e.target.value), c.range![1]] })} /></label>
            <label className="ce-num"><span>{tr('Bis', 'To')}</span><input inputMode="numeric" value={show(c.range![1])} onChange={e => set(i, { ...c, range: [c.range![0], Math.min(num(e.target.value), c.range![0] + MAX_SPAN)] })} /></label>
          </div>}
          <div className="ce-actions">
            <button className="ce-move" disabled={first} aria-label={tr('Nach oben', 'Move up')} onClick={() => move(i, -1)}><Chevron up /></button>
            <button className="ce-move" disabled={last} aria-label={tr('Nach unten', 'Move down')} onClick={() => move(i, 1)}><Chevron /></button>
            <button className="ce-del" onClick={() => { onCats(cats.filter((_, x) => x !== i)); setOpen(null); }}>{tr('Entfernen', 'Remove')}</button>
          </div>
        </div>}
      </div>
    );
  };
  const up = group('up'), low = group('low');
  return (
    <>
      <div className="field" id="cat-editor">
        <label>{tr('Kategorien', 'Categories')}</label>
        {up.length > 0 && <><div className="ce-head">{tr('Oben', 'Upper section')}</div><div className="menu-list ce-list">{up.map(row)}</div></>}
        {low.length > 0 && <><div className="ce-head">{tr('Unten', 'Lower section')}</div><div className="menu-list ce-list">{low.map(row)}</div></>}
        <form className="add-row" onSubmit={add}>
          <input id="ce-new" value={name} maxLength={24} autoComplete="off" placeholder={tr('Neue Kategorie', 'New category')} aria-label={tr('Neue Kategorie', 'New category')} onChange={e => setName(e.target.value)} />
          <button type="submit" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
        </form>
      </div>
      <label className="switch-row">
          <input type="checkbox" id="ce-bonus" checked={!!bonus} onChange={e => onBonus(e.target.checked ? { at: 63, value: 35 } : null)} />
          <span className="t"><b>{tr('Bonus für oben', 'Upper section bonus')}</b></span>
      </label>
      {bonus && <div className="ce-range ce-bonus">
          <label className="ce-num"><span>{tr('Ab Punkten oben', 'From upper points')}</span><input id="ce-bonus-at" inputMode="numeric" value={show(bonus.at)} onChange={e => onBonus({ ...bonus, at: num(e.target.value) })} /></label>
          <label className="ce-num"><span>{tr('Bonus', 'Bonus')}</span><input id="ce-bonus-value" inputMode="numeric" value={show(bonus.value)} onChange={e => onBonus({ ...bonus, value: num(e.target.value) })} /></label>
      </div>}
    </>
  );
}
