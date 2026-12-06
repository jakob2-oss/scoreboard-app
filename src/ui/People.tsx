import { shareFile } from '../lib/native';
import { useRef, useState } from 'react';
import { EN_READY, LANG, setLang, tr } from '../i18n';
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
  const line = (n: { played: number; wins: number }) => n.played ? `${n.played} ${n.played === 1 ? 'Partie' : 'Partien'}, ${n.wins} ${n.wins === 1 ? 'Sieg' : 'Siege'}` : 'Noch keine Partie';
  const rows = players.filter(p => p !== me).map(p => ({ p, s: stat(p.id) }))
    .sort((a, b) => b.s.played - a.s.played || a.p.name.localeCompare(b.p.name));
  return (
    <section className="screen" id="s-people">
      <div className="scroll">
        <div className="gutter page-body">
          <h1 className="page-title">Spieler</h1>
          {me
            ? <button className="me-card" id="me-card" onClick={() => act().openProfile(me.id)}>
                <Avatar p={me} big /><span className="t"><b>{me.name}</b><small>{line(stat(me.id))}</small></span><Chevron />
              </button>
            : <button className="me-card" id="me-card" onClick={() => setPick(true)}>
                <span className="av big me-empty" aria-hidden="true">?</span><span className="t"><b>Dein Profil</b><small>Noch niemand ausgewählt</small></span><Chevron />
              </button>}
          <div className="group">
            <div className="eyebrow">Mitspieler</div>
            <form className="add-row people-add" onSubmit={e => { e.preventDefault(); act().addPlayer(name, false); setName(''); (document.activeElement as HTMLElement | null)?.blur(); }}>
              <input id="people-name" value={name} onChange={e => setName(e.target.value)} placeholder="Neuer Spieler" autoComplete="off" maxLength={18} aria-label="Neuer Spielername" />
              <button type="submit" id="people-add" disabled={!name.trim()}>Hinzufügen</button>
            </form>
            {!rows.length && <div className="card empty"><p>Noch keine Spieler</p></div>}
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
      <div className="bsheet" role="dialog" aria-label="Wer bist du?" id="whoami"><div className="grab" />
        <div className="sheet-body">
          <h3>Wer bist du?</h3>
          {players.length > 0 && <div className="list whoami-list">
            {players.map(p => <button key={p.id} className="row person-row" onClick={() => choose(p.id)}><Avatar p={p} big /><span className="t"><b>{p.name}</b></span></button>)}
          </div>}
          <form className="add-row" onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; await act().addSelf(name); close(); }}>
            <input id="whoami-name" value={name} onChange={e => setName(e.target.value)} placeholder="Dein Name" autoComplete="off" maxLength={18} aria-label="Dein Name" />
            <button type="submit" id="whoami-add" disabled={!name.trim()}>Hinzufügen</button>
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
      <div className="eyebrow">Daten</div>
      <div className="list">
        <button className="row" id="backup-save" onClick={save}>
          <span className="t"><b>Sicherung speichern</b><small>{last ? `Zuletzt am ${dateLong(last)}` : 'Noch nie gesichert'}</small></span>
        </button>
        <button className="row" id="backup-load" onClick={() => file.current?.click()}>
          <span className="t"><b>Sicherung einlesen</b></span>
        </button>
      </div>
      <input ref={file} id="backup-file" type="file" accept="application/json,.json" hidden onChange={load} />
    </div>
  );
}
