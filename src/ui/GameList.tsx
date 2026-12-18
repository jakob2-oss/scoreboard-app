import { useState, type ReactNode } from 'react';
import { tr } from '../i18n';
import { useApp } from '../store';
import type { HistGame } from '../game/stats';
import { fmt, onColor } from '../lib/color';
import { Avatar } from './Avatar';
import { GameIcon } from './GamePage';
import { GameDetail } from './History';
import { Crown } from './icons';
import { dateShort, iconFor, monthOf, playerOf } from './lookup';

/** Aufklappbarer Bereich mit Zahl (wie die Titelseiten der Serie), anfangs zu */
export function Fold({ id, label, count, children }: { id: string; label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!count) return null;
  return (
    <div className={'group grp' + (open ? ' open' : '')}>
      <button className="grp-head" id={id} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="eyebrow">{label}</span><span className="grp-count">{count}</span>
        <svg className="grp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
      </button>
      {open && children}
    </div>
  );
}

/** Eine Partie als Zeile: Spiel (oder Datum, wenn das Spiel feststeht), Sieger oder der eigene Platz */
export function GameRow({ h, pid, dateFirst, onOpen }: { h: HistGame; pid?: string; dateFirst?: boolean; onOpen: () => void }) {
  const { players } = useApp();
  const ic = iconFor(h.key, h.name), r = pid ? h.results.find(x => x.playerId === pid) : undefined;
  const me = pid ? playerOf(players, pid) : undefined;
  const sub = [dateFirst ? '' : dateShort(h.finishedAt), h.occasion ?? ''].filter(Boolean).join(', ');
  return (
    <button className={'row game-row ' + (pid ? 'pf-game' : 'hist-row')} onClick={onOpen}>
      <GameIcon icon={ic.icon} tint={ic.tint} />
      <span className="t"><b>{dateFirst ? dateShort(h.finishedAt) : h.name}</b>{sub && <small>{sub}</small>}</span>
      {r && me
        ? <><span className={'place-badge' + (r.place === 1 ? ' win' : '')} style={{ ['--c' as string]: me.color, ['--on' as string]: onColor(me.color) }}>{r.place === 1 && <Crown />}{r.place}.</span>
          <span className="pts-sm">{fmt(r.total)}</span></>
        : <span className="win-stack">{h.results.filter(x => x.place === 1).slice(0, 2).map(w => <Avatar key={w.playerId} p={playerOf(players, w.playerId)} />)}</span>}
    </button>
  );
}

/** Alle Partien, nach Monat gruppiert, neueste zuerst; antippen zeigt Plätze und Punkte */
export function GamesByMonth({ games, pid, dateFirst }: { games: HistGame[]; pid?: string; dateFirst?: boolean }) {
  const [shown, setShown] = useState<string | null>(null);
  const sorted = [...games].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  const groups: { month: string; items: HistGame[] }[] = [];
  for (const h of sorted) {
    const m = monthOf(h.finishedAt), last = groups[groups.length - 1];
    if (last && last.month === m) last.items.push(h); else groups.push({ month: m, items: [h] });
  }
  const open = shown ? games.find(h => h.id === shown) : undefined;
  return (
    <>
      {groups.map(gr => (
        <div className="group" key={gr.month}>
          <div className="eyebrow">{gr.month}</div>
          <div className="list">{gr.items.map(h => <GameRow key={h.id} h={h} pid={pid} dateFirst={dateFirst} onOpen={() => setShown(h.id)} />)}</div>
        </div>
      ))}
      {open && <GameDetail h={open} onClose={() => setShown(null)} />}
    </>
  );
}

/** Spielseite: frühere Partien dieses Spiels, aufklappbar */
export function PastGames({ gameKey }: { gameKey: string }) {
  const { history } = useApp();
  const games = history.filter(h => h.key === gameKey);
  return <Fold id="past-games" label={tr('Partien', 'Games')} count={games.length}><GamesByMonth games={games} dateFirst /></Fold>;
}
