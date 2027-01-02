import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { shown, tr } from '../i18n';
import { scoreOf, seated, totals, type GameState } from '../game/engine';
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
  // Leitung der Serien vom Server bekannt: erst dann Serien senden
  const [owners, setOwners] = useState(false);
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
          const { pushNow, repushOwn } = await import('./share');
          await pushNow(outbox).catch(() => undefined);
          await backup().catch(() => { failed = true; });
          // Neue Freunde auch ohne Neustart (etwa wenn jemand meinen Code eingegeben hat)
          await syncFriends();
          const { pullSeries, loadOwners, sharedSeries } = await import('./seriesSync');
          // Wem gehört welche Serie: vor allem anderen, sonst senden Partien ohne Serie und Mitglieder wie die Leitung
          await loadOwners(); setOwners(true);
          // Anfragen an die Leitung: eigene vorgemerkte senden, an mich gerichtete holen
          const sr = await import('./seriesRemove');
          await sr.flushAsks();
          const asks = await sr.loadRequests(uid);
          if (asks.length) {
            const st0 = appState(), { toUuid: tu } = await import('./map');
            const who = st0.players.find(p => p.linkedUserId === asks[0].user_id)?.name;
            const ev = st0.events.find(e => tu(e.id) === asks[0].series_id);
            if (who && ev) act().notify(tr(`${who} möchte eine Partie aus ${ev.name} nehmen`, `${who} wants to remove a game from ${ev.name}`));
          }
          const { recall, remember } = await import('./offline');
          // Einmal alle Serien neu holen: Mitglieder hatten Änderungen, die nie bei der Leitung ankamen, und übergingen deren Stand
          if (!recall('seriesPulled:2')) await outbox.setCursor('series', '1970-01-01T00:00:00Z');
          const st = appState();
          const { toUuid } = await import('./map');
          const fresh: string[] = [];
          for (const x of await pullSeries(uid, outbox, st.events, st.players)) { act().applySharedEvent(x.ev, x.created); if (x.fresh) fresh.push(toUuid(x.ev.id)); }
          remember('seriesPulled:2', true);
          // Einmal die eigenen Partien neu aufsetzen (früher verwarf ein abgelehnter Eintrag ganze Pakete)
          if (!recall('pushedAll:1')) {
            await repushOwn(uid, appState().players, outbox).then(() => pushNow(outbox)).then(() => remember('pushedAll:1', true)).catch(() => undefined);
          }
          // 2: Partien, die nur zum Teil ankamen, noch einmal ganz holen; 3: Kniffel-Zeilen ohne Kategorie;
          // 4: wer angelegt und eingetragen hat (Zurücknehmen, aus der Serie nehmen), verrutschte Runden
          const all = !recall('pulledAll:4');
          for (const id of await live.pullShared(uid, outbox, { series: fresh, all })) await act().applyShared(id);
          // Verworfen, während ich zuschaue: hier auch weg
          for (const id of await live.dropGone(uid).catch(() => [] as string[])) await act().applyShared(id, true);
          if (all) remember('pulledAll:4', true);
          // Eigene Spiele anderer, bei denen ich mitgespielt habe, zu meinen eigenen Spielen
          await act().adoptTemplates(uid).catch(() => 0);
          // Einmal: Serienpartien, die hier eingetragen wurden und nie oben ankamen (früher kannte ein Mitglied nach
          // einem Neustart seine Serien nicht und sendete sie ohne Serie oder gar nicht)
          if (all === false && !recall('seriesGames:1')) {
            const { queueGames } = await import('./share');
            await queueGames(g => !g.ownerId && !!g.eventId && sharedSeries.has(toUuid(g.eventId)), appState().players, p => (p.self ? uid : p.linkedUserId ?? null), outbox);
            await pushNow(outbox); remember('seriesGames:1', true);
          }
          setTick(t => t + 1);
        }
        catch { failed = true; /* offline */ } finally { pulling.current = false; }
        await settle(outbox, failed); setSync({ busy: false });
        if (again) return pull();
      };
      await pull();
      timer = setInterval(pull, 15000);
      // Zurück in der App: auch Freunde neu laden, sonst bliebe ein geändertes Profilbild bis zum Neustart alt (höchstens einmal je Minute)
      let friendsAt = Date.now();
      const offReconnect = onReconnect(() => {
        setSync({ busy: true }); void pull();
        if (Date.now() - friendsAt > 60e3) { friendsAt = Date.now(); void syncFriends().catch(() => undefined); void loadCommunity(); }
      });
      const offChanged = live.onGameChanged(id => { void act().applyShared(id); });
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
      off = () => { void c.removeChannel(ch); offReconnect(); offChanged(); };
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
      const rep = await pushNow(outbox).catch(() => { failed = true; return null; });
      await settle(outbox, failed);
      await recheck(rep, game.game.id, me);
    }, 700);
    return () => clearTimeout(t);
  }, [me, stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  // Eigene Zettel, als Mitspielerin: die Felder des eigenen Platzes senden, kurz nach jeder Änderung und nach jedem
  // Abholen (wurden sie oben überschrieben, gehen sie wieder hoch)
  useEffect(() => {
    if (!me || !game || isDemo()) return;
    const t = setTimeout(async () => {
      const live = await import('./live');
      if (!live.isOwnGame(game) || !live.isShared(game, me)) return;
      // Leitung: fehlt dem Server die Funktion, tragen die Freunde doch nicht selbst ein, also ihre Plätze freigeben
      if (live.isScorer(game.game.id, me)) { if (!await live.probeOwn()) { act().setOthersOwn([]); setTick(x => x + 1); } return; }
      const self = appState().players.find(p => p.self && !p.deletedAt);
      if (!self) return;
      setSync({ pending: true });
      const r = await live.pushOwnCells(game, self.id).catch(() => 'fail' as const);
      setSync({ pending: r === 'fail' });
      // Server ohne eigene Zettel: wieder wie bisher (eine Person trägt ein)
      if (r === 'missing') setTick(x => x + 1);
    }, 500);
    return () => clearTimeout(t);
  }, [me, stamp, tick]); // eslint-disable-line react-hooks/exhaustive-deps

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
      await recheck(await pushNow(outbox).catch(() => null), prev.id, me);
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
  }, [me, evStamp, owners]); // eslint-disable-line react-hooks/exhaustive-deps

  return { me, tick };
}

/** Der Server hat meine Sendung abgelehnt (etwa: inzwischen trägt jemand anderes ein). Gleich nachsehen, dann
 *  kommt ein abweichender Stand als „Zwei Stände“ hoch, statt dass mein Stand still liegen bleibt. */
async function recheck(rep: { failed: number; offline: boolean } | null, gameId: string, me: string) {
  if (!rep || !rep.failed || rep.offline) return;
  const live = await import('./live');
  if (await live.refreshGame(gameId, me).catch(() => false)) await act().applyShared(gameId);
}

/** Leiste unten in der Partie, wenn jemand anderes einträgt */
export function LiveBar() {
  const { game, players, screen } = useApp();
  const me = useLiveMe();
  const watching = screen === 'game' && !!game && !!me;
  const [scorer, setScorer] = useState<string | null | undefined>(undefined);
  // Beim Übernehmen bleibt die Eingabe gesperrt, bis der letzte Stand da ist. Sonst überschriebe er den ersten eigenen Eintrag.
  const [taking, setTaking] = useState(false);
  const lastScorer = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!watching || !game || !me) { setScorer(undefined); if (appState().ownOnly) act().setOwnOnly(null); if (appState().othersOwn.length) act().setOthersOwn([]); return; }
    import('./live').then(l => {
      if (isDemo() && l.isShared(game, me) && !l.scorers.has(game.game.id)) l.scorers.set(game.game.id, 'demo-lena');
      const other = l.isShared(game, me) && !l.isScorer(game.game.id, me);
      // Eigene Zettel: nicht gesperrt, aber nur der eigene Platz lässt sich eintragen
      const self = players.find(p => p.self && !p.deletedAt)?.id;
      const own = other && l.isOwnGame(game) && !!self && game.game.seats.some(s => s.playerId === self) ? self! : null;
      if (appState().ownOnly !== own) act().setOwnOnly(own);
      // Wo die Partie geleitet wird: Plätze von Freunden mit Konto tragen diese selbst ein
      const others0 = !other && l.isShared(game, me) && l.isOwnGame(game)
        ? seated(game).filter(p => { const lu = players.find(x => x.id === p.id)?.linkedUserId ?? p.linkedUserId; return !!lu && lu !== me; }).map(p => p.id) : [];
      // Hier übernommene Plätze (Freund ohne Handy am Tisch) trägt die Leitung selbst ein
      const tk = appState().taken;
      const others = others0.filter(pid => !(tk?.gameId === game.game.id && tk.pids.includes(pid)));
      act().setOthersOwn(others);
      setScorer(other && !own ? (l.scorers.get(game.game.id) ?? null) : undefined);
    });
  });
  const locked = scorer !== undefined || taking;
  useEffect(() => { document.body.classList.toggle('watching', locked); return () => document.body.classList.remove('watching'); }, [locked]);
  if (!locked || !game) return null;
  // Während des Übernehmens noch den bisherigen Namen zeigen
  const name0 = players.find(p => p.linkedUserId === scorer)?.name;
  if (scorer !== undefined) lastScorer.current = name0;
  const name = scorer !== undefined ? name0 : lastScorer.current;
  const take = async () => {
    const [{ getClient }, { accountApi }, live] = await Promise.all([import('./client'), import('./account'), import('./live')]);
    setTaking(true);
    try { if (!isDemo()) await accountApi(await getClient()).takeOver(game.game.id); live.claim(game.game.id, me ?? ''); setScorer(undefined);
      // Letzten Stand holen und spiegeln, sonst überschriebe ich, was zuletzt eingetragen wurde
      if (!isDemo() && me) { await live.refreshGame(game.game.id, me).catch(() => false); await act().applyShared(game.game.id); } }
    catch { act().notify(tr('Gerade keine Verbindung', 'No connection right now')); }
    setTaking(false);
  };
  return (
    <div className="live-bar" id="live-bar" role="status">
      <span className="t"><b>{name ? tr(`${name} trägt ein`, `${name} is scoring`) : tr('Jemand anderes trägt ein', 'Someone else is scoring')}</b></span>
      <button className="primary" id="take-over" disabled={taking} onClick={take}>{tr('Weiter eintragen', 'Take over')}</button>
    </div>
  );
}

/** Zwei Stände derselben Partie (hier ging es weiter, dort auch, anders): fragen statt still überschreiben.
 *  Beide Zettel lassen sich vor der Wahl ansehen, abweichende Felder sind markiert. Erscheint überall, auch wenn
 *  die Partie hier schon beendet ist. */
export function ConflictSheet() {
  const { game, players } = useApp();
  const me = useLiveMe();
  const [list, setList] = useState<import('./live').Conflict[]>([]);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'mine' | 'theirs'>('mine');
  const [st, setSt] = useState<{ mine: GameState; theirs: GameState } | null>(null);
  useEffect(() => {
    let off: (() => void) | undefined, alive = true;
    void import('./live').then(l => { if (!alive) return; const f = () => setList(l.allConflicts()); f(); off = l.onConflicts(f); });
    return () => { alive = false; off?.(); };
  }, []);
  const c = list.find(x => x.localId === game?.game.id) ?? list[0] ?? null;
  const cKey = c ? c.localId + c.remote.game.updated_at : '';
  useEffect(() => {
    if (!c) { setSt(null); return; }
    let alive = true;
    void import('./live').then(l => l.conflictStates(c, players)).then(x => { if (alive) setSt(x); });
    return () => { alive = false; };
  }, [cKey, players]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setView('mine'), [c?.localId]);
  if (!c || !me) return null;
  const name = c.sameAccount ? null : players.find(p => p.linkedUserId === c.who)?.name ?? null;
  const show = (x: string, done: boolean) => {
    const n = x.slice(1);
    if (x[0] !== 'r') return done ? tr(`Beendet mit ${n} Feldern`, `Finished, ${n} fields`) : tr(`${n} Felder`, `${n} fields`);
    return done ? tr(`Beendet nach Runde\u00a0${n}`, `Finished after round\u00a0${n}`) : tr(`Runde\u00a0${n}`, `Round\u00a0${n}`);
  };
  const local = c.localId;
  const run = async (keep: boolean) => {
    setBusy(true);
    try {
      const [live, { createOutbox }, { pushNow }] = await Promise.all([import('./live'), import('./outbox'), import('./share')]);
      const box = createOutbox();
      if (keep) { await live.keepMine(local, me, appState().players, box); await pushNow(box).catch(() => undefined); }
      else await live.takeTheirs(local, me, box);
      await act().applyShared(local);
      // War sie hier beendet und läuft dort weiter: Verlauf und offene Partien neu laden
      if (!keep && c.mineDone && !c.theirsDone) await act().reloadFromDb();
    } catch { act().notify(tr('Gerade keine Verbindung', 'No connection right now')); }
    setBusy(false);
  };
  const who = name ?? tr('Jemand', 'Someone');
  const msg = c.theirsDone && c.mineDone
    ? (c.sameAccount ? tr('Auf deinem anderen Gerät wurde die Partie anders beendet.', 'Your other device finished the game differently.')
      : tr(`${who} hat die Partie anders beendet.`, `${who} finished the game differently.`))
    : c.theirsDone
      ? (c.sameAccount ? tr('Auf deinem anderen Gerät wurde die Partie inzwischen beendet.', 'Your other device finished the game in the meantime.')
        : tr(`${who} hat die Partie inzwischen beendet.`, `${who} finished the game in the meantime.`))
      : c.mineDone
        ? (c.sameAccount ? tr('Du hast die Partie beendet, auf deinem anderen Gerät ging es aber weiter.', 'You finished the game, but your other device kept going.')
          : tr(`Du hast die Partie beendet, ${who} hat aber weiter eingetragen.`, `You finished the game, but ${who} kept scoring.`))
        : (c.sameAccount ? tr('Auf deinem anderen Gerät ging es inzwischen anders weiter.', 'Your other device continued differently in the meantime.')
          : c.theyChanged ? tr(`${who} hat inzwischen weiter eingetragen.`, `${who} kept scoring in the meantime.`)
            : tr(`${who} trägt inzwischen ein.`, `${who} is scoring now.`));
  const them = c.sameAccount ? tr('Anderes Gerät', 'Other device') : name ?? tr('Dort', 'There');
  const from = name ? tr(`von ${name}`, `from ${name}`) : null;
  const onlyTheirs = c.theirsDone && !c.mineDone;
  const onGame = game?.game.id === local;
  const title = onGame || !st ? tr('Zwei Stände', 'Two versions') : `${shown(st.mine.game.rules.name)}: ${tr('zwei Stände', 'two versions')}`;
  return (
    <>
      <div className="scrim" />
      <div className="bsheet" role="dialog" aria-label={tr('Zwei Stände', 'Two versions')} id="conflict"><div className="grab" />
        <div className="sheet-body">
          <h3>{title}</h3>
          <p className="conflict-msg">{msg}
            {c.from !== null && ' ' + tr(`Ab Runde\u00a0${c.from} weichen die Stände ab.`, `They differ from round\u00a0${c.from} on.`)}</p>
          <div className="conflict-tabs" role="tablist">
            <button role="tab" id="conflict-mine-tab" aria-selected={view === 'mine'} onClick={() => setView('mine')}>
              <span>{tr('Bei dir', 'Here')}</span><b id="conflict-mine">{show(c.mine, c.mineDone)}</b></button>
            <button role="tab" id="conflict-theirs-tab" aria-selected={view === 'theirs'} onClick={() => setView('theirs')}>
              <span>{them}</span><b id="conflict-theirs">{show(c.theirs, c.theirsDone)}</b></button>
          </div>
          {st && <Peek s={view === 'mine' ? st.mine : st.theirs} other={view === 'mine' ? st.theirs : st.mine} />}
          <div className="conflict-actions">
            <button className="primary" id="conflict-theirs-take" disabled={busy} onClick={() => run(false)}>
              {from ? (c.theirsDone ? tr(`Ergebnis ${from} übernehmen`, `Use result ${from}`) : tr(`Stand ${from} übernehmen`, `Use version ${from}`))
                : (c.theirsDone ? tr('Anderes Ergebnis übernehmen', 'Use other result') : tr('Anderen Stand übernehmen', 'Use other version'))}</button>
            {!onlyTheirs && <button className="secondary" id="conflict-keep" disabled={busy} onClick={() => run(true)}>
              {c.mineDone ? tr('Mein Ergebnis behalten', 'Keep my result') : tr('Meinen Stand behalten', 'Keep mine')}</button>}
          </div>
        </div>
      </div>
    </>
  );
}

/** Ein Zettel zum Ansehen: Runden mal Spieler, Summe unten. Was im anderen Stand anders ist, ist markiert. */
function Peek({ s, other }: { s: GameState; other: GameState }) {
  const box = useRef<HTMLDivElement>(null);
  const ps = seated(s);
  const at = (g: GameState, i: number, pid: string) => { const r = g.rounds.find(x => x.index === i); return r ? scoreOf(g, r.id, pid) : null; };
  const rows = [...s.rounds].sort((a, b) => a.index - b.index);
  const sum = totals(s), sumO = totals(other);
  useEffect(() => {
    const el = box.current, d = el?.querySelector<HTMLElement>('tbody .diff');
    if (el && d) el.scrollTop = Math.max(0, d.offsetTop - 44);
  }, [s]);
  return (
    <div className="conflict-peek" ref={box} id="conflict-peek">
      <table>
        <thead><tr><th />{ps.map(p => <th key={p.id}>{p.name}</th>)}</tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.id}><td>{r.cat ? shown(r.cat.label) : r.index + 1}</td>
            {ps.map(p => { const v = at(s, r.index, p.id); return <td key={p.id} className={v !== at(other, r.index, p.id) ? 'diff' : undefined}>{v ?? ''}</td>; })}</tr>
        ))}</tbody>
        <tfoot><tr><td>Σ</td>{ps.map(p => <td key={p.id} className={sum[p.id] !== sumO[p.id] ? 'diff' : undefined}>{sum[p.id] ?? 0}</td>)}</tr></tfoot>
      </table>
    </div>
  );
}
