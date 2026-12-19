import { useRef, useState } from 'react';
import { LANG, setLang, tr } from '../i18n';
import { act } from '../store';
import { shareFile } from '../lib/native';
import { setTheme, useTheme } from '../useTheme';
import { dateLong } from './lookup';
import { AccountSection } from '../sync/AccountUi';
import { demoDb } from '../db';

/** Einstellungen von der Startseite: Darstellung, Sprache und Datensicherung */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="bsheet" id="settings" role="dialog" aria-label={tr('Einstellungen', 'Settings')}>
        <div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Einstellungen', 'Settings')}</h3>
          <div className="group">
            <div className="eyebrow">{tr('Darstellung', 'Appearance')}</div>
            <div className="seg" id="theme-seg">
              <button id="theme-light" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>{tr('Hell', 'Light')}</button>
              <button id="theme-dark" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>{tr('Dunkel', 'Dark')}</button>
            </div>
          </div>
          <div className="group">
            <div className="eyebrow">{tr('Sprache', 'Language')}</div>
            <div className="seg" id="lang-seg">
              <button aria-pressed={LANG === 'de'} onClick={() => LANG !== 'de' && setLang('de')}>Deutsch</button>
              <button aria-pressed={LANG === 'en'} onClick={() => LANG !== 'en' && setLang('en')}>English</button>
            </div>
          </div>
          <AccountSection />
          <Backup />
          <Preview />
        </div>
      </div>
    </>
  );
}

/** Beispiel-Welt mit Freunden, Serien und Turnier, ganz ohne Server. Eigene Datenbank: die echten Daten bleiben, wie sie sind. */
function Preview() {
  const on = demoDb();
  const toggle = (v: boolean) => {
    try { if (v) localStorage.setItem('oinano.community', 'demo'); else localStorage.removeItem('oinano.community'); } catch { return; }
    location.reload();
  };
  return (
    <div className="group" id="preview">
      <div className="eyebrow">{tr('Vorschau', 'Preview')}</div>
      <label className="switch-row">
        <input type="checkbox" id="demo-mode" checked={on} onChange={e => toggle(e.target.checked)} />
        <span className="t"><b>{tr('Beispiel mit Freunden', 'Example with friends')}</b></span>
      </label>
    </div>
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
    let text = '';
    try { text = await f.text(); } catch { /* nicht lesbar, gilt als leer */ }
    await act().importData(text);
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
      <input ref={file} id="backup-file" type="file" accept="application/json,.json,.oinano" hidden onChange={load} />
    </div>
  );
}
