import { LOCALE, tr } from '../i18n';
import { useState } from 'react';
import { act, useApp } from '../store';
import { liveMarks, struckMarks, tallyCount, leadFor, peopleOf, tallyLead } from '../game/tally';
import type { Tally } from '../model/types';
import { Avatar } from './Avatar';
import { Chevron, IconBack, IconGear, IconUndo } from './icons';
import { nameList, playerOf } from './lookup';

/** Striche wie auf dem Bierdeckel: je vier senkrecht, der fünfte quer drüber */
export function TallyMarks({ n, small }: { n: number; small?: boolean }) {
  const groups = Math.ceil(n / 5);
  return (
    <span className={'tally-marks' + (small ? ' sm' : '')} aria-hidden="true">
      {Array.from({ length: groups }, (_, gi) => {
        const k = Math.min(5, n - gi * 5);
        return (
          <svg key={gi} viewBox="0 0 34 30">
            {Array.from({ length: Math.min(4, k) }, (_, i) => <rect key={i} x={4 + i * 6.5} y={3 + ((gi + i) % 3)} width="3" height="24" rx="1.5" transform={`rotate(${(i % 2 ? 3 : -2)} ${4 + i * 6.5} 15)`} />)}
            {k === 5 && <rect x="1" y="13.5" width="30" height="3" rx="1.5" transform="rotate(-24 16 15)" />}
          </svg>
        );
      })}
    </span>
  );
}

/** Karte auf der Startseite: offene Strichlisten, ein Tipp öffnet */
/** Startseite: Strichlisten als Zeilen, darunter „Neue Strichliste“ im Stil von „Eigenes Spiel erstellen“ */
export function TallyRows() {
  const { tallies, players } = useApp();
  const [adding, setAdding] = useState(false);
  return (
    <>
      {tallies.map(t => {
        const c = tallyCount(t), ps = peopleOf(t).map(id => playerOf(players, id));
        return (
          <button key={t.id} className="row tally-row" onClick={() => act().openTally(t.id)}>
            <span className="tally-duo">{ps.slice(0, 3).map((p, i) => <Avatar key={i} p={p} />)}</span>
            <span className="t"><b>{t.name || nameList(ps.map(p => p.name))}</b><small className="num">{c.join(tr(' zu ', ' to '))}</small></span>
          </button>
        );
      })}
      <button className="row tpl new-own" id="tally-new" onClick={() => setAdding(true)}>
        <span className="plus-ic" aria-hidden="true">+</span>
        <span className="t"><b>{tr('Neue Strichliste', 'New tally')}</b></span>
      </button>
      {adding && <NewTally onClose={() => setAdding(false)} />}
    </>
  );
}

function NewTally({ onClose }: { onClose: () => void }) {
  const { players } = useApp();
  const [sel, setSel] = useState<string[]>([]);
  const [name, setName] = useState('');
  const tap = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tally-sheet" role="dialog" aria-label={tr('Neue Strichliste', 'New tally')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Neue Strichliste', 'New tally')}</h3>
          <div className="chips">
            {players.map(p => <button key={p.id} className="chip" aria-pressed={sel.includes(p.id)} onClick={() => tap(p.id)}>{p.name}</button>)}
          </div>
          {!players.length && <p className="muted">{tr('Noch keine Spieler', 'No players yet')}</p>}
          <input id="tally-name" value={name} maxLength={28} autoComplete="off" placeholder={tr('Name, z. B. Wetten', 'Name, e.g. Bets')} onChange={e => setName(e.target.value)} />
          <div className="pad-actions"><button className="primary" id="tally-start" disabled={sel.length < 2} onClick={() => { act().newTally(sel, name); onClose(); }}>{tr('Anlegen', 'Create')}</button></div>
        </div>
      </div>
    </>
  );
}

/** Eine Strichliste: zwei große Seiten zum Antippen, Notiz beim Anlegen und beim Streichen, Verlauf, Ausgleichen */
export function TallyScreen() {
  const { tallies, tally, players } = useApp();
  const t = tallies.find(x => x.id === tally);
  const [settings, setSettings] = useState(false);
  const [ask, setAsk] = useState<{ kind: 'add' | 'del'; id: string } | null>(null);
  if (!t) return null;
  const a = act(), counts = tallyCount(t), ps = peopleOf(t).map(id => playerOf(players, id));
  const marks = liveMarks(t), struck = struckMarks(t), top = tallyLead(t);
  const lead = !top ? tr('Gleichstand', 'All square') : tr(`${ps[top.index].name} liegt ${top.by} vorn`, `${ps[top.index].name} leads by ${top.by}`);
  const who = (side: number) => ps[side] ?? ps[0];
  const when = (iso: string) => new Date(iso).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const side = (p: { name: string; color: string }, n: number, k: number) => (
    <button key={k} className="tally-side" id={`tally-${k}`} style={{ ['--c' as string]: p.color }} aria-label={tr(`Strich für ${p.name}`, `Mark for ${p.name}`)}
      onClick={() => { const id = a.tallyDo(k); if (id) setAsk({ kind: 'add', id }); }}>
      <Avatar p={p} big /><b>{p.name}</b><span className="tally-n num">{n}</span><TallyMarks n={n} />
    </button>
  );
  const askMark = ask ? t.marks.find(m => m.id === ask.id) : undefined;
  return (
    <section className="screen" id="s-tally">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => a.goBack(() => a.openTally(null))} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{t.name || tr('Strichliste', 'Tally')}</h2></div>
        <button className="icon-btn" id="tally-settings-open" onClick={() => setSettings(true)} aria-label={tr('Einstellungen', 'Settings')}><IconGear /></button>
      </div>
      <div className="scroll">
        <div className="gutter tally-body">
          <div className="tally-lead" id="tally-lead">{lead}</div>
          <div className={'tally-sides' + (ps.length > 2 ? ' many' : '')}>{ps.map((p, k) => side(p, counts[k], k))}</div>
          {marks.length > 0 && <div className="group"><div className="eyebrow">{tr('Verlauf', 'History')}</div>
            <div className="list" id="tally-hist">
              {[...marks].reverse().map(m => (
                <div key={m.id} className="row tally-hist">
                  <Avatar p={who(m.side)} />
                  <span className="t"><b className={m.note ? '' : 'ph'}>{m.note || tr(`Strich für ${who(m.side).name}`, `Mark for ${who(m.side).name}`)}</b><small>{when(m.at)}</small></span>
                  <button className="rm" aria-label={tr('Strich löschen', 'Delete mark')} onClick={() => setAsk({ kind: 'del', id: m.id })}>✕</button>
                </div>
              ))}
            </div>
          </div>}
          {struck.length > 0 && <div className="group"><div className="eyebrow">{tr('Gelöscht', 'Deleted')}</div>
            <div className="list" id="tally-struck">
              {struck.map(m => (
                <div key={m.id} className="row tally-hist struck">
                  <Avatar p={who(m.side)} />
                  <span className="t"><s>{m.note || tr(`Strich für ${who(m.side).name}`, `Mark for ${who(m.side).name}`)}</s>{m.deleteNote && <small className="why">{m.deleteNote}</small>}<small>{when(m.deletedAt!)}</small></span>
                </div>
              ))}
            </div>
          </div>}
        </div>
      </div>
      <div className="dock gutter">
        <button className="secondary" disabled={!marks.length} onClick={() => a.tallyDo('undo')} aria-label={tr('Letzten Strich zurücknehmen', 'Undo last mark')}><IconUndo /></button>
        <button className="secondary wide" onClick={() => a.openTally(null)}>{tr('Fertig', 'Done')}</button>
      </div>
      {settings && <TallySettings t={t} onClose={() => setSettings(false)} />}
      {ask && askMark && <MarkNote key={ask.id} kind={ask.kind} title={ask.kind === 'add' ? tr(`Strich für ${who(askMark.side).name}`, `Mark for ${who(askMark.side).name}`) : tr('Strich löschen', 'Delete mark')}
        initial={ask.kind === 'add' ? askMark.note ?? '' : ''}
        onDone={note => { if (ask.kind === 'add') a.tallyNoteMark(ask.id, note ?? ''); else if (note !== undefined) a.tallyRemove(ask.id, note); setAsk(null); }} />}
    </section>
  );
}

/** Einstellungen der Strichliste: Name, Personen, Ausgleichen, Löschen; die Seite selbst bleibt für die Striche frei */
function TallySettings({ t, onClose }: { t: Tally; onClose: () => void }) {
  const { players } = useApp();
  const a = act(), ids = peopleOf(t), ps = ids.map(id => playerOf(players, id));
  const others = players.filter(p => !ids.includes(p.id));
  const [confirm, setConfirm] = useState<'settle' | 'delete' | null>(null);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="tally-settings" role="dialog" aria-label={tr('Einstellungen', 'Settings')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Einstellungen', 'Settings')}</h3>
          <div className="eyebrow">{tr('Name', 'Name')}</div>
          <input className="ser-rename" id="tally-rename" key={t.id} defaultValue={t.name ?? ''} maxLength={28} autoComplete="off" aria-label={tr('Name der Strichliste', 'Tally name')}
            placeholder={nameList(ps.map(p => p.name))}
            onBlur={e => a.tallyEdit({ name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          <div className="eyebrow">{tr('Dabei', 'In')}</div>
          <div className="chips" id="tally-people">
            {ps.map((p, i) => <button key={ids[i]} className="chip rmable" aria-pressed="true" disabled={ids.length <= 2} aria-label={tr(`${p.name} herausnehmen`, `Remove ${p.name}`)} onClick={() => a.tallyEdit({ leave: ids[i] })}>{p.name}<span aria-hidden="true">✕</span></button>)}
          </div>
          {others.length > 0 && <>
            <div className="eyebrow">{tr('Dazunehmen', 'Add someone')}</div>
            <div className="chips" id="tally-join">{others.map(p => <button key={p.id} className="chip" onClick={() => a.tallyEdit({ join: p.id })}>{p.name}</button>)}</div>
          </>}
          <div className="menu-list own-actions">
            {confirm === 'settle'
              ? <div className="confirm-row"><span>{tr('Auf null setzen?', 'Reset to zero?')}</span><button className="no" onClick={() => setConfirm(null)}>{tr('Nein', 'No')}</button><button className="yes" id="tally-settle-yes" onClick={() => { a.tallyDo('settle'); setConfirm(null); onClose(); }}>{tr('Ausgleichen', 'Settle up')}</button></div>
              : <button id="tally-settle" disabled={!liveMarks(t).length} onClick={() => setConfirm('settle')}>{tr('Ausgleichen', 'Settle up')}</button>}
            {confirm === 'delete'
              ? <div className="confirm-row"><span>{tr('Wirklich löschen?', 'Delete for good?')}</span><button className="no" onClick={() => setConfirm(null)}>{tr('Nein', 'No')}</button><button className="yes" id="tally-delete-yes" onClick={() => a.tallyDo('delete')}>{tr('Löschen', 'Delete')}</button></div>
              : <button className="warn" id="tally-delete" onClick={() => setConfirm('delete')}>{tr('Strichliste löschen', 'Delete tally')}</button>}
          </div>
        </div>
      </div>
    </>
  );
}

/** Kleines Blatt für die Notiz beim Anlegen oder den Grund beim Streichen */
function MarkNote({ kind, title, initial, onDone }: { kind: 'add' | 'del'; title: string; initial: string; onDone: (note: string | undefined) => void }) {
  const [v, setV] = useState(initial);
  const add = kind === 'add';
  return (
    <>
      <div className="scrim" onClick={() => onDone(add ? v : undefined)} />
      <div className="bsheet" id="mark-note" role="dialog" aria-label={title}>
        <div className="grab" />
        <form className="sheet-body" onSubmit={e => { e.preventDefault(); onDone(v); }}>
          <h3>{title}</h3>
          <input id="mark-note-input" autoFocus value={v} maxLength={60} autoComplete="off" placeholder={add ? tr('Notiz, z. B. Wette verloren', 'Note, e.g. lost a bet') : tr('Grund', 'Reason')} onChange={e => setV(e.target.value)} />
          <div className="pad-actions">
            <button type="button" className="secondary" id="mark-note-skip" onClick={() => onDone(add ? '' : undefined)}>{add ? tr('Ohne Notiz', 'No note') : tr('Abbrechen', 'Cancel')}</button>
            <button type="submit" className="primary" id="mark-note-go">{add ? tr('Speichern', 'Save') : tr('Löschen', 'Delete')}</button>
          </div>
        </form>
      </div>
    </>
  );
}

/** Profil: Bilanz in den Strichlisten dieser Person */
export function TallyBalance({ pid }: { pid: string }) {
  const { tallies, players } = useApp();
  const mine = tallies.filter((t: Tally) => peopleOf(t).includes(pid));
  if (!mine.length) return null;
  return (
    <div className="group"><div className="eyebrow">{tr('Strichlisten', 'Tallies')}</div>
      <div className="list">
        {mine.map(t => {
          const rest = peopleOf(t).filter(id => id !== pid).map(id => playerOf(players, id)), d = leadFor(t, pid);
          return (
            <button key={t.id} className="row tally-row" onClick={() => act().openTally(t.id)}>
              <span className="tally-duo">{rest.slice(0, 3).map((p, i) => <Avatar key={i} p={p} />)}</span>
              <span className="t"><b>{t.name || tr(`Gegen ${nameList(rest.map(p => p.name))}`, `Against ${nameList(rest.map(p => p.name))}`)}</b><small>{d === 0 ? tr('Gleichstand', 'All square') : d > 0 ? tr(`${d} vorn`, `${d} ahead`) : tr(`${-d} hinten`, `${-d} behind`)}</small></span>
              <Chevron />
            </button>
          );
        })}
      </div>
    </div>
  );
}
