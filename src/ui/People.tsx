import { useState } from 'react';
import { plural, tr } from '../i18n';
import { act, useApp } from '../store';
import { summary, filterGames, performance } from '../game/stats';
import { fmtPerf } from './lookup';
import { Avatar } from './Avatar';
import { TabBar } from './TabBar';
import { IconPlus } from './icons';
import { useCommunity } from '../sync/useCommunity';
import { AddFriendSheet } from '../sync/FriendsUi';

/** Spielerseite: oben das eigene Profil, darunter die Mitspieler */
export function People() {
  const { players, history } = useApp();
  const [name, setName] = useState('');
  const [pick, setPick] = useState(false);
  const c = useCommunity();
  const [adding, setAdding] = useState(false);
  const me = players.find(p => p.self) ?? null;
  const stat = (id: string) => summary(filterGames(history, id, 'all', null), id);
  const line = (n: { played: number; wins: number }) => n.played ? `${plural(n.played, 'Partie', 'Partien', 'game', 'games')}, ${plural(n.wins, 'Sieg', 'Siege', 'win', 'wins')}` : tr('Noch keine Partie', 'No games yet');
  // Freunde und Spieler ohne Konto in einer Liste; lokale tragen ein kleines Handy am Bild
  const rows = players.filter(p => p !== me).map(p => ({ p, s: stat(p.id) }))
    .sort((a, b) => b.s.played - a.s.played || a.p.name.localeCompare(b.p.name));
  // Schneller Filter, sobald es Freunde und Spieler ohne Konto gibt
  const [filter, setFilter] = useState<'all' | 'friends' | 'local'>('all');
  const isFriend = (p: { linkedUserId?: string | null }) => !!p.linkedUserId;
  const hasBoth = rows.some(r => isFriend(r.p)) && rows.some(r => !isFriend(r.p));
  const shownRows = !hasBoth || filter === 'all' ? rows : rows.filter(r => isFriend(r.p) === (filter === 'friends'));
  return (
    <section className="screen" id="s-people">
      <div className="scroll">
        <div className="gutter page-body">
          {c.userId
            ? <div className="people-title"><h1 className="page-title">{tr('Spieler', 'Players')}</h1>
                <button className="page-add" id="friend-add" aria-label={tr('Freund hinzufügen', 'Add friend')} onClick={() => setAdding(true)}><IconPlus /></button></div>
            : <h1 className="page-title">{tr('Spieler', 'Players')}</h1>}
          {me
            ? <button className="me-card" id="me-card" onClick={() => act().openProfile(me.id)}>
                <Avatar p={me} big /><span className="t"><b>{me.name}</b><small>{line(stat(me.id))}</small></span>
              </button>
            : <button className="me-card" id="me-card" onClick={() => setPick(true)}>
                <span className="av big me-empty" aria-hidden="true">?</span><span className="t"><b>{tr('Dein Profil', 'Your profile')}</b><small>{tr('Noch niemand ausgewählt', 'Nobody selected yet')}</small></span>
              </button>}
          <div className="group">
            <div className="eyebrow">{tr('Mitspieler', 'Other players')}</div>
            {hasBoth && <div className="fchips people-filter">
              {([['all', tr('Alle', 'All')], ['friends', tr('Freunde', 'Friends')], ['local', tr('Lokal', 'Local')]] as const).map(([k, l]) => (
                <button key={k} className="fchip" id={'people-' + k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
              ))}
            </div>}
            <form className="add-row people-add" onSubmit={e => { e.preventDefault(); act().addPlayer(name, false); setName(''); (document.activeElement as HTMLElement | null)?.blur(); }}>
              <input id="people-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
              <button type="submit" id="people-add" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
            </form>
            {!rows.length && <div className="card empty"><p>{tr('Noch keine Spieler', 'No players yet')}</p></div>}
            {rows.length > 0 && (
              <div className="list">
                {shownRows.map(({ p, s }) => (
                  <button key={p.id} className="row person-row" onClick={() => act().openProfile(p.id)}>
                    <Avatar p={p} big />
                    <span className="t"><b>{p.name}</b><small>{line(s)}</small></span>
                    {s.played > 0 && <span className="perf-badge">{fmtPerf(performance(history, p.id).score)}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <TabBar active="people" />
      {pick && <WhoAmI close={() => setPick(false)} />}
      {adding && <AddFriendSheet c={c} close={() => setAdding(false)} />}
    </section>
  );
}

/** Auswahl: Wer bist du? */
export function WhoAmI({ close }: { close: () => void }) {
  const { players } = useApp();
  const [name, setName] = useState('');
  const choose = (id: string) => { act().setSelf(id); close(); };
  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="bsheet" role="dialog" aria-label={tr('Wer bist du?', 'Who are you?')} id="whoami"><div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Wer bist du?', 'Who are you?')}</h3>
          {players.length > 0 && <div className="list whoami-list">
            {players.map(p => <button key={p.id} className="row person-row" onClick={() => choose(p.id)}><Avatar p={p} big /><span className="t"><b>{p.name}</b></span></button>)}
          </div>}
          <form className="add-row" onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; await act().addSelf(name); close(); }}>
            <input id="whoami-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Dein Name', 'Your name')} autoComplete="off" maxLength={18} aria-label={tr('Dein Name', 'Your name')} />
            <button type="submit" id="whoami-add" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
          </form>
        </div>
      </div>
    </>
  );
}
