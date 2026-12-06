import { shareFile } from '../lib/native';
import { useRef, useState } from 'react';
import { EN_READY, LANG, plural, setLang, tr } from '../i18n';
import { act, useApp } from '../store';
import { dateLong } from './lookup';
import { summary, filterGames, performance } from '../game/stats';
import { fmtPerf } from './lookup';
import { Avatar } from './Avatar';
import { Chevron } from './icons';
import { TabBar } from './TabBar';

/** Spielerseite: oben das eigene Profil, darunter die Mitspieler */
export function People() {
  const { players, history } = useApp();
  const [name, setName] = useState('');
  const [pick, setPick] = useState(false);
  const me = players.find(p => p.self) ?? null;
  const stat = (id: string) => summary(filterGames(history, id, 'all', null), id);
  const line = (n: { played: number; wins: number }) => n.played ? `${plural(n.played, 'Partie', 'Partien', 'game', 'games')}, ${plural(n.wins, 'Sieg', 'Siege', 'win', 'wins')}` : tr('Noch keine Partie', 'No games yet');
  const rows = players.filter(p => p !== me).map(p => ({ p, s: stat(p.id) }))
    .sort((a, b) => b.s.played - a.s.played || a.p.name.localeCompare(b.p.name));
  return (
    <section className="screen" id="s-people">
      <div className="scroll">
        <div className="gutter page-body">
          <h1 className="page-title">{tr('Spieler', 'Players')}</h1>
          {me
            ? <button className="me-card" id="me-card" onClick={() => act().openProfile(me.id)}>
                <Avatar p={me} big /><span className="t"><b>{me.name}</b><small>{line(stat(me.id))}</small></span><Chevron />
              </button>
            : <button className="me-card" id="me-card" onClick={() => setPick(true)}>
                <span className="av big me-empty" aria-hidden="true">?</span><span className="t"><b>{tr('Dein Profil', 'Your profile')}</b><small>{tr('Noch niemand ausgewählt', 'Nobody selected yet')}</small></span><Chevron />
              </button>}
          <div className="group">
            <div className="eyebrow">{tr('Mitspieler', 'Other players')}</div>
            <form className="add-row people-add" onSubmit={e => { e.preventDefault(); act().addPlayer(name, false); setName(''); (document.activeElement as HTMLElement | null)?.blur(); }}>
              <input id="people-name" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
              <button type="submit" id="people-add" disabled={!name.trim()}>{tr('Hinzufügen', 'Add')}</button>
            </form>
            {!rows.length && <div className="card empty"><p>{tr('Noch keine Spieler', 'No players yet')}</p></div>}
            {rows.length > 0 && (
              <div className="list">
                {rows.map(({ p, s }) => (
                  <button key={p.id} className="row person-row" onClick={() => act().openProfile(p.id)}>
                    <Avatar p={p} big />
                    <span className="t"><b>{p.name}</b><small>{line(s)}</small></span>
                    {s.played > 0 && <span className="perf-badge">{fmtPerf(performance(history, p.id).score)}</span>}
                    <Chevron />
                  </button>
                ))}
              </div>
            )}
          </div>
          {(EN_READY || LANG === 'en') && <div className="group">
            <div className="eyebrow">{tr('Sprache', 'Language')}</div>
            <div className="seg" id="lang-seg">
              <button aria-pressed={LANG === 'de'} onClick={() => LANG !== 'de' && setLang('de')}>Deutsch</button>
              <button aria-pressed={LANG === 'en'} onClick={() => LANG !== 'en' && setLang('en')}>English</button>
            </div>
          </div>}
          <Backup />
        </div>
      </div>
      <TabBar active="people" />
      {pick && <WhoAmI close={() => setPick(false)} />}
    </section>
  );
}

/** Auswahl: Wer bist du? */
function WhoAmI({ close }: { close: () => void }) {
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

const LAST = 'pz:lastBackup';
/** Sicherung als Datei speichern oder einlesen */
function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState(() => { try { return localStorage.getItem(LAST); } catch { return null; } });
  const save = async () => {
    const text = await act().exportData();
    const name = `oina-no-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      await shareFile(new Blob([text], { type: 'application/json' }), name, 'Oina no?');
      const t = new Date().toISOString();
      try { localStorage.setItem(LAST, t); } catch { /* egal */ }
      setLast(t);
    } catch { /* Teilen abgebrochen */ }
  };
  const load = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    await act().importData(await f.text());
    e.target.value = '';
  };
  return (
    <div className="group">
      <div className="eyebrow">{tr('Daten', 'Data')}</div>
      <div className="list">
        <button className="row" id="backup-save" onClick={save}>
          <span className="t"><b>{tr('Sicherung speichern', 'Save backup')}</b><small>{last ? tr(`Zuletzt am ${dateLong(last)}`, `Last saved ${dateLong(last)}`) : tr('Noch nie gesichert', 'Never backed up')}</small></span>
        </button>
        <button className="row" id="backup-load" onClick={() => file.current?.click()}>
          <span className="t"><b>{tr('Sicherung einlesen', 'Restore backup')}</b></span>
        </button>
      </div>
      <input ref={file} id="backup-file" type="file" accept="application/json,.json" hidden onChange={load} />
    </div>
  );
}
