import { tr } from '../i18n';
import { Fold } from './GameList';
import { act, useApp } from '../store';
import { eventsOf, type HistGame } from '../game/stats';
import { fmt } from '../lib/color';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { Crown, IconCheck, IconPlus, IconShare } from './icons';
import { sendPacket } from './send';
import { TabBar } from './TabBar';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dateLong, dateShort, iconFor, monthOf, nameList, playerOf } from './lookup';
import type { GameEvent } from '../model/types';
import { useLiveMe } from '../sync/useLive';
import { takeOut } from '../sync/seriesRemove';
import { SeriesPicker } from './SeriesPicker';
import { FrontStrip } from './FrontPage';
import { BracketLoss } from './BracketLoss';
import { matchOfGame, resetLoses, type Bracket, type Match } from '../game/bracket';

/** Turnier, Tisch und spätere Tische, die an einer Partie hängen */
function useBracketOf(h: HistGame): { b: Bracket; matches: Match[]; games: number } | null {
  const { events } = useApp();
  const e = h.eventId ? events.find(x => x.id === h.eventId) : undefined, m = e?.bracket ? matchOfGame(e.bracket, h.id) : undefined;
  if (!e?.bracket || !m) return null;
  const later = resetLoses(e.bracket, m.id);
  // In der Gruppe mit Duellen fällt nur diese Paarung weg
  const pair = m.pairs?.find(p => p.game === h.id), own = pair ? { ...m, players: [pair.a, pair.b] } : m;
  return { b: e.bracket, matches: [own, ...later], games: later.reduce((a, x) => a + x.games.length, 0) };
}

/** Verlauf: alle abgeschlossenen Partien, nach Monat gruppiert. Filter nach Spiel und Person, Auswahl zum Löschen, Papierkorb */
export function History() {
  const { history, players, detail } = useApp();
  const [game, setGame] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [sel, setSel] = useState<string[] | null>(null);
  const [trash, setTrash] = useState<HistGame[]>([]);
  // Papierkorb nach jeder Änderung im Verlauf neu laden
  useEffect(() => { let alive = true; void act().loadTrash().then(l => { if (alive) setTrash(l); }); return () => { alive = false; }; }, [history]);
  const games = [...history.reduce((m, h) => m.set(h.key, { name: h.name, n: (m.get(h.key)?.n ?? 0) + 1 }), new Map<string, { name: string; n: number }>())]
    .sort((x, y) => y[1].n - x[1].n);
  const people = [...history.reduce((m, h) => { for (const r of h.results) m.set(r.playerId, (m.get(r.playerId) ?? 0) + 1); return m; }, new Map<string, number>())]
    .sort((x, y) => y[1] - x[1]).map(([id]) => id).filter(id => players.some(p => p.id === id && !p.deletedAt));
  const shown = history.filter(h => (!game || h.key === game) && (!who || h.results.some(r => r.playerId === who)));
  const groups: { month: string; items: typeof history }[] = [];
  for (const h of shown) {
    const m = monthOf(h.finishedAt);
    const last = groups[groups.length - 1];
    if (last && last.month === m) last.items.push(h); else groups.push({ month: m, items: [h] });
  }
  const open = history.find(h => h.id === detail);
  const file = useRef<HTMLInputElement>(null);
  // Geteilte Partien und Serien (oder eine Sicherung) einlesen
  const load = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    let text = '';
    try { text = await f.text(); } catch { /* nicht lesbar, gilt als leer */ }
    e.target.value = '';
    await act().importData(text);
  };
  const toggle = (id: string) => setSel(s => s && (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const filtered = !!game || !!who;
  return (
    <section className={'screen' + (sel ? ' hist-selecting' : '')} id="s-history">
      <div className="scroll">
        <div className="gutter page-body">
          <div className="page-head">
            <h1 className="page-title">{tr('Verlauf', 'History')}</h1>
            <span className="page-tools">
              {history.length > 0 && <button className={sel ? "page-pill on" : "page-pill"} id="hist-select" onClick={() => setSel(sel ? null : [])}>{sel ? tr('Fertig', 'Done') : tr('Auswählen', 'Select')}</button>}
              {!sel && <button className="page-add" id="hist-import" aria-label={tr('Partien einlesen', 'Import games')} onClick={() => file.current?.click()}><IconPlus /></button>}
            </span>
            <input ref={file} id="hist-file" type="file" accept="application/json,.json,.oinano" hidden onChange={load} />
          </div>
          {!history.length && <div className="card empty"><p>{tr('Noch keine Partien', 'No games yet')}</p></div>}
          {history.length > 4 && <div className="hist-filter" id="hist-filter">
            {games.length > 1 && <div className="fchips">
              <button className="fchip" aria-pressed={!game} onClick={() => setGame(null)}>{tr('Alle Spiele', 'All games')}</button>
              {games.map(([k, g]) => { const ic = iconFor(k, g.name); return (
                <button key={k} className="fchip" data-key={k} aria-pressed={game === k} onClick={() => setGame(game === k ? null : k)}>
                  <span className="gi xs" style={{ '--tc': ic.tint } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: ic.icon }} />{g.name}</button>
              ); })}
            </div>}
            {people.length > 1 && <div className="fchips">
              <button className="fchip" aria-pressed={!who} onClick={() => setWho(null)}>{tr('Alle Personen', 'Everyone')}</button>
              {people.map(id => { const p = playerOf(players, id); return (
                <button key={id} className="fchip pchip" data-pid={id} aria-pressed={who === id} onClick={() => setWho(who === id ? null : id)}><Avatar p={p} />{p.name}</button>
              ); })}
            </div>}
          </div>}
          {!filtered && !sel && <FrontStrip />}
          {filtered && !shown.length && <div className="card empty"><p>{tr('Keine passenden Partien', 'No matching games')}</p></div>}
          {groups.map(gr => (
            <div className="group" key={gr.month}>
              <div className="eyebrow">{gr.month}</div>
              <div className="list">
                {gr.items.map(h => {
                  const ic = iconFor(h.key, h.name), winners = h.results.filter(r => r.place === 1), on = !!sel?.includes(h.id);
                  return (
                    <button key={h.id} className={'row hist-row' + (on ? ' picked' : '')} data-id={h.id} aria-pressed={sel ? on : undefined}
                      onClick={() => (sel ? toggle(h.id) : act().openDetail(h.id))}>
                      <GameIcon icon={ic.icon} tint={ic.tint} />
                      <span className="t"><b>{h.name}</b><small>{dateShort(h.finishedAt)}{h.occasion ? `, ${h.occasion}` : ''}</small></span>
                      {sel ? <span className={'sel-dot' + (on ? ' on' : '')} aria-hidden="true">{on && <IconCheck />}</span>
                        : <span className="win-stack">{winners.slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {!sel && <Fold id="hist-trash" label={tr('Gelöscht', 'Deleted')} count={trash.length}>
            <div className="list" id="trash-list">
              {trash.map(h => { const ic = iconFor(h.key, h.name); return (
                <div key={h.id} className="row hist-row gone" data-id={h.id}>
                  <GameIcon icon={ic.icon} tint={ic.tint} />
                  <span className="t"><b>{h.name}</b><small>{dateShort(h.finishedAt)}{h.occasion ? `, ${h.occasion}` : ''}</small></span>
                  <button className="text-btn restore" onClick={() => act().restoreHistoryGames([h.id])}>{tr('Zurückholen', 'Restore')}</button>
                </div>
              ); })}
            </div>
          </Fold>}
        </div>
      </div>
      {sel
        ? <div className="dock gutter">
            <button className="secondary" id="hist-sel-all" onClick={() => setSel(sel.length === shown.length ? [] : shown.map(h => h.id))}>{sel.length === shown.length && shown.length ? tr('Keine', 'None') : tr('Alle', 'All')}</button>
            <button className="primary warn-fill" id="hist-del-sel" disabled={!sel.length} onClick={() => { act().deleteHistoryGames(sel, true); setSel(null); }}>
              {!sel.length ? tr('Löschen', 'Delete') : sel.length === 1 ? tr('1 Partie löschen', 'Delete 1 game') : tr(`${sel.length} Partien löschen`, `Delete ${sel.length} games`)}</button>
          </div>
        : <TabBar active="history" />}
      {open && !sel && <GameDetail h={open} />}
    </section>
  );
}

/** Eine abgeschlossene Partie: Datum, Serie, Löschen, Plätze (aus dem Verlauf und aus einer Serie) */
export function GameDetail({ h: open, onClose }: { h: HistGame; onClose?: () => void }) {
  const { players } = useApp();
  // Partie aus einem Turnier: vor dem Verschieben erinnern, was dort wegfällt
  const tn = useBracketOf(open), [move, setMove] = useState<string[] | undefined>(undefined);
  // Über allem anderen (auch über der Leiste unten auf Spielseiten), daher direkt am Dokument
  return createPortal(
        <>
        <div className="scrim" onClick={() => (onClose ? onClose() : act().openDetail(null))} />
        <div className="bsheet" role="dialog" aria-label={tr('Partie', 'Game')}>
          <div className="grab" />
          <div className="sheet-body">
            <div className="eyebrow">{dateLong(open.finishedAt)}</div>
            <h3>{open.name}</h3>
            <button id="hist-send" className="hist-send" aria-label={tr('Partie senden', 'Send game')} onClick={() => sendPacket({ gameId: open.id })}><IconShare /></button>
            <div className="field"><label>{tr('Serie', 'Series')}</label>
              <SeriesPicker value={move ?? eventsOf(open)} onChange={ids => (tn && ids[0] !== open.eventId ? setMove(ids) : (setMove(undefined), act().setGameEvent(open.id, ids[0] ?? null, ids.slice(1))))} />
            </div>
            {move !== undefined && tn && <div className="menu-list hist-del">
              <BracketLoss b={tn.b} matches={tn.matches} games={tn.games} />
              <div className="confirm-row"><button className="no" onClick={() => setMove(undefined)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-move-yes" onClick={() => { act().setGameEvent(open.id, move[0] ?? null, move.slice(1)); setMove(undefined); }}>{tr('Verschieben', 'Move')}</button></div>
            </div>}
            {move === undefined && <DeleteGame h={open} tn={tn} />}
            <div className="podium">
              {open.results.map(r => {
                const p = playerOf(players, r.playerId);
                return (
                  <button key={r.playerId} className={'prow' + (r.place === 1 ? ' win' : '')} onClick={() => act().openProfile(r.playerId)}>
                    <span className="place">{r.place}</span><Avatar p={p} /><span className="nm">{p.name}</span>
                    {r.place === 1 && <Crown />}<span className="pts">{fmt(r.total)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </>, document.body
  );
}

/** Löschen. Gehört die Partie zu einer Serie, bleibt sie dort, außer man nimmt sie auch aus der Serie: direkt als Leitung
 *  oder wer sie eingetragen hat, sonst als Anfrage an die Leitung (src/sync/seriesRemove.ts). */
function DeleteGame({ h, tn }: { h: HistGame; tn: ReturnType<typeof useBracketOf> }) {
  const { events } = useApp(), me = useLiveMe();
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false);
  const evs = eventsOf(h).map(id => events.find(e => e.id === id)).filter((e): e is GameEvent => !!e);
  const names = nameList(evs.map(e => e.name));
  const out = async (alsoSeries: boolean) => {
    if (busy) return; setBusy(true);
    const asked = alsoSeries ? await takeOut(h, evs, me).catch(() => [] as string[]) : [];
    if (!h.kept) act().deleteHistoryGame(h.id, !alsoSeries || asked.length > 0);
    else if (!asked.length) act().openDetail(null);
    if (asked.length) act().notify(asked[0] ? tr(`Anfrage an ${asked[0]} geschickt`, `Request sent to ${asked[0]}`) : tr('Anfrage an die Leitung geschickt', 'Request sent to the organiser'));
    setBusy(false); setConfirm(false);
  };
  // Lokal schon gelöscht, zählt noch in der Serie: nur noch aus der Serie nehmen
  if (h.kept) return (
    <div className="menu-list hist-del">
      {!confirm
        ? <button className="warn" id="hist-out" onClick={() => setConfirm(true)}>{tr('Aus der Serie nehmen', 'Remove from series')}</button>
        : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-out-yes" onClick={() => out(true)}>{tr('Aus der Serie nehmen', 'Remove from series')}</button></div>}
    </div>
  );
  return (
    <div className="menu-list hist-del">
      {confirm && evs.length > 0 && <p className="hist-q" id="hist-q">{tr(`Auch aus ${names} nehmen?`, `Also remove from ${names}?`)}</p>}
      {confirm && tn && <BracketLoss b={tn.b} matches={tn.matches} games={tn.games} />}
      {!confirm
        ? <button className="warn" id="hist-delete" onClick={() => setConfirm(true)}>{tr('Partie löschen', 'Delete game')}</button>
        : evs.length
          ? <>
              <div className="confirm-row">
                <button className="no" id="hist-keep" onClick={() => out(false)}>{tr('In der Serie lassen', 'Keep in series')}</button>
                <button className="yes" id="hist-delete-yes" onClick={() => out(true)}>{tr('Auch aus der Serie', 'Remove from series too')}</button>
              </div>
              <button className="text-btn" id="hist-cancel" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button>
            </>
          : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="hist-delete-yes" onClick={() => act().deleteHistoryGame(h.id)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
    </div>
  );
}
