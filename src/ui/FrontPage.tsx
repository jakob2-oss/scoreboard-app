import { inEvent } from '../game/stats';
import { tr } from '../i18n';
import { useMemo, useState } from 'react';
import { act, useApp } from '../store';
import { evenings, frontPage, type FrontPage as FP } from '../game/frontpage';
import { quipLevel } from '../lib/modes';
import { frontPng, frontSvg, type FrontLook, type FrontVariant } from './frontArt';
import { IconClose } from './icons';
import { shareFile } from '../lib/native';
import { dateShort } from './lookup';

/** Namen und Farben aller Spieler, auch gelöschter */
function useLook(): FrontLook {
  const { players, formerPlayers } = useApp();
  return useMemo(() => {
    const all = [...formerPlayers, ...players];
    return { names: Object.fromEntries(all.map(p => [p.id, p.name])), colors: Object.fromEntries(all.map(p => [p.id, p.color])) };
  }, [players, formerPlayers]);
}
/** Titelseite eines Abends; „Tag@Serie“ zeigt nur die Partien dieser Serie oder dieses Turniers */
function useFront(key: string | null): FP | null {
  const { history, events } = useApp(), look = useLook();
  return useMemo(() => {
    if (!key) return null;
    const [day, eventId] = key.split('@');
    return frontPage(eventId ? history.filter(g => inEvent(g, eventId)) : history, day, { level: quipLevel(), names: look.names, events });
  }, [key, history, events, look]);
}

const VARIANTS: { id: FrontVariant; label: string }[] = [{ id: 'zeitung', label: tr('Zeitung', 'Newspaper') }, { id: 'sport', label: 'Sport' }, { id: 'poster', label: 'Poster' }];
/** Klartext ohne Hervorhebungs-Sternchen */
export const plain = (s: string) => s.replace(/\*/g, '');

/** Titelseite eines Abends, bildschirmfüllend, mit Wahl der Seite und Teilen als Bild */
export function FrontView() {
  const { front } = useApp(), fp = useFront(front), look = useLook();
  const [v, setV] = useState<FrontVariant | null>(null);
  const [busy, setBusy] = useState(false);
  if (!fp) return null;
  const variant = v ?? fp.variant, svg = frontSvg(fp, variant, look);
  const share = async () => {
    setBusy(true);
    try {
      await shareFile(await frontPng(svg), `oina-no-${fp.day}.png`, plain(fp.lead.headline));
    } catch { /* abgebrochen */ } finally { setBusy(false); }
  };
  return (
    <div className="front-ov" role="dialog" aria-label={tr('Titelseite', 'Front page')}>
      <div className="front-top">
        <button className="icon-btn" onClick={() => { setV(null); act().openFront(null); }} aria-label={tr('Schließen', 'Close')}><IconClose /></button>
        <div className="seg front-seg">
          {VARIANTS.map(x => <button key={x.id} aria-pressed={variant === x.id} data-variant={x.id} onClick={() => setV(x.id)}>{x.label}</button>)}
        </div>
        <span className="icon-btn ghost" aria-hidden="true" />
      </div>
      <div className="front-page" id="front-page" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="front-actions">
        <button className="primary" id="front-share" disabled={busy} onClick={share}>{busy ? tr('Einen Moment', 'One moment') : tr('Teilen', 'Share')}</button>
      </div>
    </div>
  );
}

/** Serie eines Abends: die mit den meisten Partien, wenn sie mindestens die Hälfte des Abends ausmacht (nur bestehende Serien) */
export function seriesOfEvening(games: { eventId?: string | null }[], known: Set<string>): string | null {
  const n = new Map<string, number>();
  for (const g of games) if (g.eventId && known.has(g.eventId)) n.set(g.eventId, (n.get(g.eventId) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] * 2 >= games.length ? top[0] : null;
}

/**
 * Titelseiten zum Durchwischen. Abende mit Partien einer Serie gehören zur Serie und erscheinen dort als
 * Vorschaubild; der Verlauf zeigt nur Abende mit Einzelspielen.
 */
export function FrontStrip({ eventId }: { eventId?: string }) {
  const { history, events } = useApp(), look = useLook();
  const list = useMemo(() => {
    // In einer Serie oder einem Turnier zählen nur deren Partien, Nebenspiele des Abends bleiben draußen
    if (eventId) {
      const mine = history.filter(g => inEvent(g, eventId));
      return evenings(mine).reverse().map(e => frontPage(mine, e.day, { level: quipLevel(), names: look.names, events })).filter((x): x is FP => !!x);
    }
    const known = new Set(events.map(e => e.id));
    return evenings(history).filter(e => seriesOfEvening(e.games, known) === null).slice(-12).reverse()
      .map(e => frontPage(history, e.day, { level: quipLevel(), names: look.names, events })).filter((x): x is FP => !!x);
  }, [history, events, look, eventId]);
  // In der Serie aufklappbar, anfangs zu
  const [open, setOpen] = useState(!eventId);
  if (!list.length) return null;
  return (
    <div className={'group' + (eventId ? ' grp' + (open ? ' open' : '') : '')}>
      {eventId
        ? <button className="grp-head" id="series-fronts-head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="eyebrow">{tr('Titelseiten', 'Front pages')}</span><span className="grp-count">{list.length}</span>
          <svg className="grp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
        </button>
        : <div className="eyebrow">{tr('Titelseiten', 'Front pages')}</div>}
      {open && <div className={'front-strip' + (eventId ? ' thumbs' : '')} id={eventId ? 'series-fronts' : 'front-strip'}>
        {list.map(fp => eventId
          ? <button key={fp.day} className="front-thumb" aria-label={tr(`Titelseite vom ${dateShort(fp.day + 'T12:00:00')}`, `Front page of ${dateShort(fp.day + 'T12:00:00')}`)} onClick={() => act().openFront(fp.day + '@' + eventId)}
            dangerouslySetInnerHTML={{ __html: frontSvg(fp, fp.variant, look) }} />
          : <button key={fp.day} className="front-mini" onClick={() => act().openFront(fp.day)}>
            <small>{dateShort(fp.day + 'T12:00:00')}</small>
            <b>{plain(fp.lead.headline)}</b>
          </button>)}
      </div>}
    </div>
  );
}
