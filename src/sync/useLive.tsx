import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tr } from '../i18n';
import { act, appState, useApp } from '../store';
import { communityEnabled } from './config';
import { DEMO_FRIENDS, isDemo, loadCommunity } from './useCommunity';
import { onReconnect } from './offline';
import type { Outbox } from './outbox';
import { setSync } from './syncState';

let liveMe: string | null = null; const subs = new Set<() => void>();
const setLiveMe = (v: string | null) => { liveMe = v; subs.forEach(f => f()); };
export const useLiveMe = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => liveMe);

/** Ein Durchgang der Kontosicherung (src/sync/backup.ts); hat sich auf dem Gerät etwas geändert, lädt der Store neu */
async function backupRunner(c: Parameters<typeof import('./backup').syncBackup>[0], uid: string, outbox: Outbox) {
  const [{ syncBackup, backupOn }, { PzDb }] = await Promise.all([import('./backup'), import('../db')]);
  const db = new PzDb();
  const meta = { get: async (k: string) => (await outbox.db.meta.get(k))?.value, set: async (k: string, v: string) => { await outbox.db.meta.put({ key: k, value: v }); } };
  let running: Promise<void> | null = null, again = false;
  const run = async (): Promise<void> => {
    if (!backupOn()) return;
    if (running) { again = true; return running; }
    running = (async () => {
      try { if (await syncBackup(c, db, uid, meta)) await act().reloadFromDb(); }
      finally { running = null; }
    })();
    await running;
    if (again) { again = false; return run(); }
  };
  backupNow = run;
  return run;
}
/** Kontosicherung sofort anstoßen (nach Änderungen auf dem Gerät); null ohne Konto */
let backupNow: (() => Promise<void>) | null = null;
/** Punkt nach dem Senden: offen, solange noch etwas in der Warteschlange liegt */
async function settle(outbox: Outbox, failed = false) {
  const left = (await outbox.count().catch(() => 0)) > 0;
  setSync({ pending: left || failed, offline: failed && !navigator.onLine, ...(failed ? {} : { lastAt: new Date().toISOString() }) });
}

/** Immer eingehängt (App.tsx), zeigt nichts. */
export function LiveSync() { useLive(); useFriendMark(); return null; }

/** Markierung lokaler Spieler nur, wenn es überhaupt Freunde gibt */
function useFriendMark() {
  const { players } = useApp();
  const on = players.some(p => !!p.linkedUserId && !p.self);
  useEffect(() => { document.body.classList.toggle('has-friends', on); }, [on]);
}

/** Live-Partie: senden (als Eintragende), holen (alle 15 s und sofort bei Änderungen auf dem Server),
 *  Leiste „Lena trägt ein“ mit „Weiter eintragen“. Ohne Schalter und Konto: nichts. */
export function useLive() {
  const { game } = useApp();
  const [me, setMe] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const pulling = useRef(false);

  // Anmeldung, Freunde als Spieler, Abholen und Live-Kanal
  useEffect(() => {
    if (isDemo()) { setMe('demo-ich'); setLiveMe('demo-ich'); act().ensureFriendPlayers(DEMO_FRIENDS); return; }
    if (!communityEnabled()) return;
    let alive = true, timer: ReturnType<typeof setInterval> | undefined, off: (() => void) | undefined;
    (async () => {
      const [{ getClient }, { accountApi }, live, { createOutbox }] = await Promise.all([import('./client'), import('./account'), import('./live'), import('./outbox')]);
      const c = await getClient(); const api = accountApi(c);
      const uid = await api.userId(); if (!alive || !uid) return;
      setMe(uid); setLiveMe(uid);
      const outbox = createOutbox();
      // Kontosicherung zuerst: Spieler vom anderen Gerät sind dann schon da und entstehen nicht doppelt
      const backup = await backupRunner(c, uid, outbox);
      await backup().catch(() => undefined);
      await api.ensureProfile(appState().players.find(p => p.self)?.name ?? null).catch(() => undefined);
      let known = '';
      const syncFriends = async () => {
        const fs = await api.friends(); const key = fs.map(f => f.id).sort().join();
        // Immer abgleichen (schreibt nur bei Unterschieden): ein gerade per QR verknüpfter Spieler bekommt so Namen und Farbe des Freundes
        await act().ensureFriendPlayers(fs);
        if (key !== known) { known = key; void loadCommunity(); }
      };
      await syncFriends().catch(() => undefined);
      // Freunde samt Profilbild in den gemeinsamen Stand, auch wenn noch keine Freundesseite offen war
      void loadCommunity();
      // Fertige Partien, die schon früher ohne Endergebnis angekommen sind
      await act().settleRemote().catch(() => 0);
      let again = false;
      const pull = async (): Promise<void> => {
        // Läuft schon ein Abholen: danach gleich noch einmal, sonst ginge eine Änderung vom Server verloren
        if (pulling.current) { again = true; return; }
        if (document.hidden) { setSync({ busy: false }); return; } pulling.current = true; again = false;
        let failed = false;
        try {
          // Erst alles senden, was offline liegen geblieben ist, dann holen
          const { pushNow } = await import('./share');
          await pushNow(outbox).catch(() => undefined);
          await backup().catch(() => { failed = true; });
          // Neue Freunde auch ohne Neustart (etwa wenn jemand meinen Code eingegeben hat)
          await syncFriends();
          const { pullSeries } = await import('./seriesSync');
          const st = appState();
          const { toUuid } = await import('./map');
          const fresh: string[] = [];
          for (const x of await pullSeries(uid, outbox, st.events, st.players)) { act().applySharedEvent(x.ev, x.created); if (x.fresh) fresh.push(toUuid(x.ev.id)); }
          // Einmal alles neu holen: frühere Fassungen haben übertragene Partien mit altem Datum übergangen
          const { recall, remember } = await import('./offline');
          const all = !recall('pulledAll:1');
          for (const id of await live.pullShared(uid, outbox, { series: fresh, all })) await act().applyShared(id);
          // Verworfen, während ich zuschaue: hier auch weg
          for (const id of await live.dropGone(uid).catch(() => [] as string[])) await act().applyShared(id, true);
          if (all) remember('pulledAll:1', true);
          setTick(t => t + 1);
        }
        catch { failed = true; /* offline */ } finally { pulling.current = false; }
        await settle(outbox, failed); setSync({ busy: false });
        if (again) return pull();
      };
      await pull();
      timer = setInterval(pull, 15000);
      const offReconnect = onReconnect(() => { setSync({ busy: true }); void pull(); });
      // Schneller Weg: Meldet der Server eine Änderung an einer Partie, nur diese holen und spiegeln (gebündelt).
      // Das volle Abholen (Sicherung, Serien, Freunde) bleibt beim Takt und bei Löschungen.
      const quick = new Map<string, ReturnType<typeof setTimeout>>();
      const one = (id: unknown) => {
        if (typeof id !== 'string' || !id) { void pull(); return; }
        clearTimeout(quick.get(id));
        quick.set(id, setTimeout(async () => {
          quick.delete(id);
          try { if (await live.refreshGame(id, uid)) await act().applyShared(id); setTick(t => t + 1); }
          catch { void pull(); }
        }, 150));
      };
      type Change = { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> };
      const ch = c.channel('oinano-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, (p: Change) => { if (p.eventType === 'DELETE') void pull(); else one(p.new?.game_id); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, (p: Change) => { setSync({ busy: true }); if (p.eventType === 'DELETE') void pull(); else one(p.new?.id); setSync({ busy: false }); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'series' }, () => { setSync({ busy: true }); void pull(); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_backup', filter: `user_id=eq.${uid}` }, () => { setSync({ busy: true }); void pull(); })
        .subscribe();
      off = () => { void c.removeChannel(ch); offReconnect(); };
    })().catch(() => undefined);
    return () => { alive = false; if (timer) clearInterval(timer); off?.(); };
  }, []);

  // Senden: kurz nach jeder Änderung, nur als Eintragende
  const stamp = game ? game.game.updatedAt + game.entries.length : '';
  useEffect(() => {
    if (!me || !game || isDemo()) return;
    void import('./live').then(l => { if (l.isShared(game, me) && l.isScorer(game.game.id, me)) setSync({ pending: true }); });
    const t = setTimeout(async () => {
      const live = await import('./live');
      if (!live.isShared(game, me) || !live.isScorer(game.game.id, me)) return;
      const [{ createOutbox }, { pushNow }] = await Promise.all([import('./outbox'), import('./share')]);
      const outbox = createOutbox();
      await live.queueGameState(game, me, outbox);
      let failed = false;
      await pushNow(outbox).catch(() => { failed = true; });
      await settle(outbox, failed);
    }, 700);
    return () => clearTimeout(t);
  }, [me, stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  // Partie beendet (oder gewechselt): den letzten Stand sofort senden. Nach „Beenden“ ist sie nicht mehr offen,
  // deshalb aus der Spieldatenbank. Vorher blieb sie bei allen anderen laufend.
  const last = useRef<{ id: string; shared: boolean } | null>(null);
  const openId = game?.game.id ?? null;
  useEffect(() => {
    const prev = last.current;
    last.current = game && me ? { id: game.game.id, shared: false } : null;
    if (game && me) void import('./live').then(l => { if (last.current?.id === game.game.id) last.current.shared = l.isShared(game, me); });
    if (!me || isDemo() || !prev?.shared || prev.id === openId) return;
    void (async () => {
      // Speichern auf dem Gerät abwarten: Beenden und Verwerfen ändern den Status; bleibt er laufend, wurde nur gewechselt
      const { PzDb } = await import('../db');
      let saved = await new PzDb().games.get(prev.id);
      for (let i = 0; i < 10 && saved?.status === 'running' && !saved.deletedAt; i++) {
        await new Promise(r => setTimeout(r, 200)); saved = await new PzDb().games.get(prev.id);
      }
      // Verworfen: auf dem Server löschen, dann verschwindet sie bei allen (darf nur, wer sie angelegt hat)
      if (saved?.status === 'abandoned' || saved?.deletedAt) { await (await import('./live')).deleteRemoteGame(prev.id).catch(() => undefined); return; }
      // Wer jetzt einträgt (nicht beim Öffnen): nach „Weiter eintragen“ beendet die Übernehmende
      if (!(await import('./live')).isScorer(prev.id, me)) return;
      const [{ createOutbox }, { pushNow }, live] = await Promise.all([import('./outbox'), import('./share'), import('./live')]);
      const outbox = createOutbox();
      const db = new PzDb();
      const [rounds, entries] = await Promise.all([db.rounds.where('gameId').equals(prev.id).toArray(), db.entries.where('gameId').equals(prev.id).toArray()]);
      // Mit Zettel, damit alle den Endstand genau spiegeln
      if (saved && !saved.deletedAt) await live.queueGameState({ game: saved, rounds, entries, players: appState().players }, me, outbox, db);
      await pushNow(outbox).catch(() => undefined);
    })().catch(() => undefined);
  }, [me, openId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kontosicherung: kurz nach jeder Änderung auf dem Gerät senden (sonst erst beim nächsten Abholen)
  const data = useApp();
  const dataKey = [data.players, data.history, data.events, data.tallies, data.templates, game?.game.updatedAt, game?.entries.length];
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!me || isDemo() || !backupNow) return;
    let alive = true;
    void import('./backup').then(b => { if (alive && b.backupOn()) setSync({ pending: true }); });
    const t = setTimeout(async () => {
      let failed = false;
      await backupNow?.().catch(() => { failed = true; });
      const { createOutbox } = await import('./outbox');
      await settle(createOutbox(), failed);
    }, 1500);
    return () => { alive = false; clearTimeout(t); };
  }, [me, ...dataKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Serien senden: kurz nach Änderungen, nur gemeinsame und nur als Leitung
  const { events, players, history } = useApp();
  // Auch Konten der Spieler zählen: nach „Übertragen“ wird eine Serie gemeinsam, ohne dass sie sich selbst ändert
  // und neue Partien: in einer einfachen Serie macht erst eine Partie mit einem Freund sie gemeinsam
  const evStamp = events.map(e => e.updatedAt).join() + '|' + players.map(p => (p.self ? 'ich' : p.linkedUserId ?? '')).join() + '|' + history.length;
  useEffect(() => {
    if (!me || isDemo()) return;
    const t = setTimeout(async () => {
      const [ss, { createOutbox }, { pushNow }] = await Promise.all([import('./seriesSync'), import('./outbox'), import('./share')]);
      const { toUuid } = await import('./map');
      // gelöschte gemeinsame Serien: Leitung löscht, Mitglied tritt aus
      const now = new Set(events.map(e => toUuid(e.id)));
      for (const id of [...ss.sharedSeries.keys()]) if (!now.has(id)) await ss.dropSeries(id, me).catch(() => undefined);
      const outbox = createOutbox();
      if (!(await ss.queueSeries(events, players, me, outbox, history))) return;
      try {
        await pushNow(outbox);
        ss.markSent(events, me); await ss.syncMembers(events, players, me, history);
        // Serie gemeinsam: alle ihre Partien senden, mit Serie, damit die Mitglieder sie ganz sehen
        // Nur einmal je Serie (gemerkt im Gerät), neue Partien gehen danach ohnehin mit
        const { recall, remember } = await import('./offline');
        const fresh = new Set([...ss.sharedSeries.keys()].filter(id => ss.sharedSeries.get(id) === me && !recall(`seriesAll:${id}`)));
        if (fresh.size) {
          const { queueGames } = await import('./share');
          const userOf = (p: { self?: boolean; linkedUserId?: string | null }) => (p.self ? me : p.linkedUserId ?? null);
          const box = createOutbox();
          await queueGames(g => !!g.eventId && fresh.has(toUuid(g.eventId)), players, userOf, box);
          await pushNow(box);
          for (const id of fresh) remember(`seriesAll:${id}`, true);
        }
      } catch { /* offline: bleibt in der Warteschlange */ }
    }, 1000);
    return () => clearTimeout(t);
  }, [me, evStamp]); // eslint-disable-line react-hooks/exhaustive-deps

  return { me, tick };
}

/** Leiste unten in der Partie, wenn jemand anderes einträgt */
export function LiveBar() {
  const { game, players, screen } = useApp();
  const me = useLiveMe();
  const watching = screen === 'game' && !!game && !!me;
  const [scorer, setScorer] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!watching || !game || !me) { setScorer(undefined); return; }
    import('./live').then(l => {
      if (isDemo() && l.isShared(game, me) && !l.scorers.has(game.game.id)) l.scorers.set(game.game.id, 'demo-lena');
      setScorer(l.isShared(game, me) && !l.isScorer(game.game.id, me) ? (l.scorers.get(game.game.id) ?? null) : undefined);
    });
  });
  useEffect(() => { document.body.classList.toggle('watching', scorer !== undefined); return () => document.body.classList.remove('watching'); }, [scorer]);
  if (scorer === undefined || !game) return null;
  const name = players.find(p => p.linkedUserId === scorer)?.name;
  const take = async () => {
    const [{ getClient }, { accountApi }, live] = await Promise.all([import('./client'), import('./account'), import('./live')]);
    try { if (!isDemo()) await accountApi(await getClient()).takeOver(game.game.id); live.claim(game.game.id, me ?? ''); setScorer(undefined);
      // Letzten Stand holen und spiegeln, sonst überschriebe ich, was zuletzt eingetragen wurde
      if (!isDemo() && me) { await live.refreshGame(game.game.id, me).catch(() => false); await act().applyShared(game.game.id); } }
    catch { act().notify(tr('Gerade keine Verbindung', 'No connection right now')); }
  };
  return (
    <div className="live-bar" id="live-bar" role="status">
      <span className="t"><b>{name ? tr(`${name} trägt ein`, `${name} is scoring`) : tr('Jemand anderes trägt ein', 'Someone else is scoring')}</b></span>
      <button className="primary" id="take-over" onClick={take}>{tr('Weiter eintragen', 'Take over')}</button>
    </div>
  );
}

/** Zwei Stände derselben Partie (hier ging es weiter, oben auch, anders): fragen statt still überschreiben */
export function ConflictSheet() {
  const { game, players } = useApp();
  const me = useLiveMe();
  const id = game?.game.id ?? null;
  const [c, setC] = useState<import('./live').Conflict | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!id) { setC(null); return; }
    let off: (() => void) | undefined, alive = true;
    void import('./live').then(l => { if (!alive) return; const f = () => setC(l.conflictOf(id)); f(); off = l.onConflicts(f); });
    return () => { alive = false; off?.(); };
  }, [id]);
  if (!c || !id || !me) return null;
  const name = c.sameAccount ? null : players.find(p => p.linkedUserId === c.who)?.name ?? null;
  const show = (x: string) => x[0] === 'r' ? tr(`Runde ${x.slice(1)}`, `Round ${x.slice(1)}`) : tr(`${x.slice(1)} Felder`, `${x.slice(1)} fields`);
  const run = async (keep: boolean) => {
    setBusy(true);
    try {
      const [live, { createOutbox }, { pushNow }] = await Promise.all([import('./live'), import('./outbox'), import('./share')]);
      if (keep) { const box = createOutbox(); await live.keepMine(id, me, appState().players, box); await pushNow(box).catch(() => undefined); }
      else await live.takeTheirs(id, me);
      await act().applyShared(id);
    } catch { act().notify(tr('Gerade keine Verbindung', 'No connection right now')); }
    setBusy(false);
  };
  const them = c.sameAccount ? tr('Anderes Gerät', 'Other device') : name ?? tr('Server', 'Server');
  return (
    <>
      <div className="scrim" />
      <div className="bsheet" role="dialog" aria-label={tr('Zwei Stände', 'Two versions')} id="conflict"><div className="grab" />
        <div className="sheet-body">
          <h3>{tr('Zwei Stände', 'Two versions')}</h3>
          <p className="conflict-msg">{c.sameAccount
            ? tr('Auf deinem anderen Gerät ging es inzwischen anders weiter.', 'Your other device continued differently in the meantime.')
            : tr(`${name ?? 'Jemand'} hat inzwischen weiter eingetragen.`, `${name ?? 'Someone'} kept scoring in the meantime.`)}
            {c.from !== null && ' ' + tr(`Ab Runde\u00a0${c.from} weichen die Stände ab.`, `They differ from round\u00a0${c.from} on.`)}</p>
          <div className="conflict-rows">
            <div><span>{tr('Bei dir', 'Here')}</span><b id="conflict-mine">{show(c.mine)}</b></div>
            <div><span>{them}</span><b id="conflict-theirs">{show(c.theirs)}</b></div>
          </div>
          <div className="conflict-actions">
            <button className="primary" id="conflict-theirs-take" disabled={busy} onClick={() => run(false)}>
              {c.sameAccount ? tr('Stand vom anderen Gerät übernehmen', 'Use the other device') : tr(`Stand von ${name ?? 'dort'} übernehmen`, `Use ${name ?? 'theirs'}`)}</button>
            <button className="secondary" id="conflict-keep" disabled={busy} onClick={() => run(true)}>{tr('Meinen Stand behalten', 'Keep mine')}</button>
          </div>
        </div>
      </div>
    </>
  );
}

