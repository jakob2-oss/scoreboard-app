import { tr } from '../i18n';
import { useRef, useState } from 'react';
import { act, canTeam, useApp } from '../store';

/** Ab so vielen Spielern ist eine Gruppe anfangs zugeklappt */
const FOLD_AT = 8;
const TEAM_COLORS = ['#97c4e3', '#f3a98f', '#86cbb8', '#f2cf86', '#bba8e6', '#eda7bf'];
import { IconBack } from './icons';
import { Avatar } from './Avatar';

/** Ziehen am Griff verschiebt den Spieler; die Liste ordnet sich beim Überqueren einer halben Zeile neu. */
export function useReorder(count: number, move: (from: number, to: number) => void = (a, b) => act().moveSelected(a, b)) {
  const drag = useRef<{ index: number; startY: number; rowH: number } | null>(null);
  const [state, setState] = useState<{ index: number; offset: number } | null>(null);
  const onDown = (index: number) => (e: React.PointerEvent<HTMLElement>) => {
    const row = e.currentTarget.closest('.order-row') as HTMLElement | null;
    // iPhone: kein Markieren von Text, solange gezogen wird
    e.preventDefault(); window.getSelection()?.removeAllRanges(); document.documentElement.classList.add('reordering');
    e.currentTarget.setPointerCapture(e.pointerId);
    // Abstand zwischen den Kacheln gehört zum Weg bis zum Tausch
    const gap = row?.parentElement ? parseFloat(getComputedStyle(row.parentElement).rowGap) || 0 : 0;
    drag.current = { index, startY: e.clientY, rowH: (row?.offsetHeight || 52) + gap };
    setState({ index, offset: 0 });
  };
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current; if (!d) return;
    let dy = e.clientY - d.startY;
    if (dy > d.rowH / 2 && d.index < count - 1) { move(d.index, d.index + 1); d.index++; d.startY += d.rowH; dy -= d.rowH; }
    else if (dy < -d.rowH / 2 && d.index > 0) { move(d.index, d.index - 1); d.index--; d.startY -= d.rowH; dy += d.rowH; }
    setState({ index: d.index, offset: dy });
  };
  const onUp = () => { drag.current = null; setState(null); document.documentElement.classList.remove('reordering'); window.getSelection()?.removeAllRanges(); };
  return { state, onDown, onMove, onUp };
}

export function PlayerSelect() {
  const { template, players, selected, teamMode, teamOf, teamCount, history } = useApp();
  const [name, setName] = useState('');
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  const chosen = selected.map(id => players.find(p => p.id === id)).filter(p => !!p);
  const dnd = useReorder(chosen.length);
  if (!template) return null;
  const n = chosen.length, { min, max } = template.players;
  const teamsOn = teamMode && canTeam(template) && n >= 2;
  const teamsUsed = new Set(chosen.map(p => teamOf[p!.id] ?? 0)).size;
  const label = teamsOn ? (teamsUsed < 2 ? tr('Mindestens zwei Teams', 'At least two teams') : tr(`Los mit ${teamsUsed} Teams`, `Start with ${teamsUsed} teams`))
    : n < min ? (n ? tr(`Mindestens ${min} Spieler`, `At least ${min} players`) : tr('Spieler wählen', 'Choose players')) : n > max ? tr(`Höchstens ${max} Spieler`, `At most ${max} players`) : tr(`Los mit ${n} ${n === 1 ? 'Spieler' : 'Spielern'}`, `Start with ${n} ${n === 1 ? 'player' : 'players'}`);
  const ready = teamsOn ? teamsUsed >= 2 : n >= min && n <= max;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    act().addPlayer(name); setName('');
    (document.activeElement as HTMLElement | null)?.blur();
  };
  return (
    <section className="screen" id="s-players">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => act().goBack(act().playersBack)} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{tr('Wer spielt mit?', 'Who is playing?')}</h2><div className="sub">{template.name}</div></div>
      </div>
      <div className="scroll">
        <div className="gutter players-body">
          <div className="group">
            <div className="eyebrow">{tr('Reihenfolge am Tisch', 'Seating order')}</div>
            <div className="list order">
              {chosen.length ? chosen.map((p, i) => {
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
                    {teamsOn && <button className="team-chip" style={{ background: TEAM_COLORS[(teamOf[p.id] ?? 0) % TEAM_COLORS.length] }}
                      onClick={() => act().cycleTeam(p.id)} aria-label={tr(`${p.name}: Team wechseln`, `${p.name}: change team`)}>Team {(teamOf[p.id] ?? 0) + 1}</button>}
                    <button className="rm" onClick={() => act().toggleSelect(p.id)} aria-label={tr(`${p.name} entfernen`, `Remove ${p.name}`)}>✕</button>
                  </div>
                );
              }) : <div className="empty-order">{tr('Noch niemand ausgewählt', 'Nobody selected yet')}</div>}
            </div>
          </div>
          {canTeam(template) && n >= 2 && (
            <div className="team-opts">
              <label className="switch-row">
                <input type="checkbox" id="team-mode" checked={teamMode} onChange={e => act().setTeamMode(e.target.checked)} />
                <span className="t"><b>{tr('In Teams spielen', 'Play in teams')}</b></span>
              </label>
              {teamsOn && n > 2 && <div className="team-count">
                <button className="step" id="team-less" disabled={teamCount <= 2} onClick={() => act().removeTeam()} aria-label={tr('Ein Team weniger', 'One team fewer')}>−</button>
                <b id="team-n">{teamCount} Teams</b>
                <button className="step" id="add-team" disabled={teamCount >= n} onClick={() => act().addTeam()} aria-label={tr('Ein Team mehr', 'One more team')}>+</button>
              </div>}
            </div>
          )}
          {(() => {
            // Kacheln statt Liste: ich zuerst, dann wer am häufigsten mitspielt. Mit Konto zwei Karten (Freunde, ohne Konto).
            const played = new Map<string, number>();
            for (const h of history) for (const r of h.results) played.set(r.playerId, (played.get(r.playerId) ?? 0) + 1);
            const order = (l: typeof players) => [...l].sort((a, b) => Number(!!b.self) - Number(!!a.self)
              || (played.get(b.id) ?? 0) - (played.get(a.id) ?? 0) || a.name.localeCompare(b.name));
            const isFriend = (p: (typeof players)[number]) => !!p.linkedUserId && !p.self;
            const friends = players.filter(isFriend);
            const me = players.filter(p => p.self);
            const rest = players.filter(p => !isFriend(p) && !p.self);
            const groups = friends.length
              ? [{ id: 'pick-friends', t: tr('Freunde', 'Friends'), l: order([...me, ...friends]) }, { id: 'pick-local', t: tr('Ohne Konto', 'Without account'), l: order(rest) }]
              : [{ id: 'pick-all', t: tr('Spieler', 'Players'), l: order([...me, ...rest]) }];
            // Viele Spieler: die ersten Kacheln und alle Gewählten, der Rest hinter „+n“
            return groups.filter(g => g.l.length).map(g => {
              const isOpen = folds[g.id] ?? g.l.length <= FOLD_AT;
              const first = new Set(g.l.slice(0, FOLD_AT - 1).map(p => p.id));
              const shown = isOpen ? g.l : g.l.filter(p => first.has(p.id) || selected.includes(p.id));
              const hidden = g.l.length - shown.length;
              const on = g.l.filter(p => selected.includes(p.id)).length;
              return (
                <div className="pick-card" key={g.id} id={g.id}>
                  <div className="pick-head" id={g.id + '-head'}>
                    <span className="eyebrow">{g.t}</span><span className="grp-count">{on ? tr(`${on} von ${g.l.length}`, `${on} of ${g.l.length}`) : g.l.length}</span>
                  </div>
                  <div className="pick-grid">
                    {shown.map(p => {
                      const seat = selected.indexOf(p.id);
                      return (
                        <button key={p.id} className="chip pick-tile" aria-pressed={seat >= 0} onClick={() => act().toggleSelect(p.id)}>
                          <span className="pick-av"><Avatar p={p} big />{seat >= 0 && <i className="pick-seat">{seat + 1}</i>}</span>
                          <span className="nm">{p.name}</span>
                        </button>
                      );
                    })}
                    {hidden > 0 && <button className="pick-tile pick-more" id={g.id + '-more'} aria-label={tr(`Alle ${g.l.length} zeigen`, `Show all ${g.l.length}`)}
                      onClick={() => setFolds({ ...folds, [g.id]: true })}><span className="pick-av"><span className="av big">+{hidden}</span></span></button>}
                  </div>
                </div>
              );
            });
          })()}
          <form className="add-row" onSubmit={submit}>
            <input id="add-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
            <button type="submit">{tr('Hinzufügen', 'Add')}</button>
          </form>
        </div>
      </div>
      <div className="dock gutter">
        <button className="primary" id="start-btn" disabled={!ready} onClick={() => act().start()}>{label}</button>
      </div>
    </section>
  );
}
