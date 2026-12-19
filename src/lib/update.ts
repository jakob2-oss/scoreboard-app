import { useEffect, useState } from 'react';
import { isNative } from './native';

/** Neuere Version im App Store (nur iPhone-App; die Web-Version aktualisiert sich selbst).
 *  Abfrage höchstens alle 12 Stunden, Ergebnis im Gerät gemerkt. */
const KEY = 'pz:storeVersion', APP_ID = '6845351969', EVERY = 12 * 36e5;

/** true, wenn a eine höhere Version ist als b („1.2.0“ gegen „1.1.3“) */
export function newer(a: string, b: string): boolean {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d > 0; }
  return false;
}

function cached(): { v: string; at: number } | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

/** Version im App Store, wenn sie neuer ist als diese App; sonst null */
export function useStoreUpdate(current: string = __APP_VERSION__): string | null {
  const [v, setV] = useState<string | null>(() => cached()?.v ?? null);
  useEffect(() => {
    if (!isNative()) return;
    const c = cached(); if (c && Date.now() - c.at < EVERY) return;
    (async () => {
      // Über die native Anfrage: der App Store erlaubt keine Abfrage aus der Web-Ansicht (CORS)
      const { CapacitorHttp } = await import('@capacitor/core');
      const r = await CapacitorHttp.get({ url: `https://itunes.apple.com/lookup?id=${APP_ID}&country=de&t=${Date.now()}` });
      const data = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
      const store = data?.results?.[0]?.version as string | undefined;
      if (!store) return;
      try { localStorage.setItem(KEY, JSON.stringify({ v: store, at: Date.now() })); } catch { /* egal */ }
      setV(store);
    })().catch(() => undefined);
  }, []);
  return isNative() && v && newer(v, current) ? v : null;
}
