import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { appRepo, demoDb } from './db';
import { createStore, setAppStore } from './store';
import { applyStoredTheme } from './useTheme';
import { registerSW } from 'virtual:pwa-register';
// Schrift Jost liegt in der App (kein Google Fonts: offline und ohne Verbindung zu Dritten)
import '@fontsource/jost/latin-300.css';
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-500.css';
import '@fontsource/jost/latin-600.css';
import '@fontsource/jost/latin-700.css';
import './styles/tokens.css';
import './styles/proto.css';
import './styles/app.css';

applyStoredTheme();
// Beispiel-Modus: beim ersten Mal die Beispiel-Welt einspielen, dann wie sonst starten
const repo = appRepo();
(demoDb() ? import('./demo/seed').then(m => m.seedDemo(repo)).catch(() => undefined) : Promise.resolve()).then(() => {
  setAppStore(createStore(repo));
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});

// Weicher Übergang unter der Kopfleiste: Inhalt blendet beim Hochschieben aus, statt hart abgeschnitten zu werden.
// Die Blende wächst mit den ersten Pixeln Scrollweg, oben angekommen ist sie weg.
document.addEventListener('scroll', e => {
  const el = e.target;
  if (!(el instanceof HTMLElement) || !el.classList.contains('scroll')) return;
  const f = Math.round(Math.min(28, Math.max(0, el.scrollTop)));
  if (el.dataset.fade !== String(f)) { el.dataset.fade = String(f); el.style.setProperty('--fade', f + 'px'); }
}, { capture: true, passive: true });

// Dauerhafter Speicher: das iPhone soll die Spieldaten nicht bei Speichermangel löschen
navigator.storage?.persist?.().catch(() => undefined);

// Updates: Die App vom Homescreen startet auf dem iPhone oft nicht neu, sondern wird nur wieder angezeigt.
// Deshalb beim Zurückkehren und alle 30 Minuten nach einer neuen Version fragen; sie lädt sich dann selbst.
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { if (navigator.onLine) reg.update().catch(() => undefined); };
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  },
  onNeedRefresh() {
    // Wer gerade in einer Partie ist, landet nach dem Update wieder dort
    try { if (sessionStorage.getItem('pz:screen') === 'game') sessionStorage.setItem('pz:resumeGame', '1'); } catch { /* egal */ }
    updateSW(true);
  }
});
