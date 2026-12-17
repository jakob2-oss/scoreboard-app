import { tr } from '../i18n';
import { useState } from 'react';
import { act, useApp } from '../store';
import { recentEvents } from './lookup';

/**
 * Auswahl der Serien einer Partie: keine, eine oder mehrere, oder neu anlegen. Die erste ist die Hauptserie;
 * ein Turnier steht immer vorn und höchstens eines.
 */
export function SeriesPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { events, history } = useApp();
  const isTn = (id: string) => !!events.find(e => e.id === id)?.bracket;
  const order = (ids: string[]) => [...ids.filter(isTn), ...ids.filter(id => !isTn(id))];
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : order([...value.filter(x => !(isTn(id) && isTn(x))), id]));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = act().createEvent(name);
    if (ev) { onChange(order([...value, ev.id])); setName(''); setAdding(false); }
  };
  return (
    <div className="ser-pick">
      <div className="ser-chips">
        <button className="fchip" aria-pressed={!value.length} onClick={() => onChange([])}>{tr('Keine', 'None')}</button>
        {recentEvents(events, history).map(e => (
          <button key={e.id} className="fchip" aria-pressed={value.includes(e.id)} onClick={() => toggle(e.id)}>{e.name}</button>
        ))}
        {!adding && <button className="fchip add" id="series-new" onClick={() => setAdding(true)}>{tr('Neue Serie', 'New series')}</button>}
      </div>
      {adding && (
        <form className="ser-add" onSubmit={add}>
          <input id="series-name" value={name} autoFocus maxLength={32} autoComplete="off" placeholder={tr('Name der Serie', 'Series name')} onChange={e => setName(e.target.value)} />
          <button className="primary" type="submit" disabled={!name.trim()}>{tr('Anlegen', 'Create')}</button>
        </form>
      )}
    </div>
  );
}
