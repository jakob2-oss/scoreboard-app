import { useEffect, useState } from 'react';
import { LOCALE, tr } from '../i18n';
import { useSyncState } from './syncState';
import { dateShort } from '../ui/lookup';
import { communityEnabled } from './config';
import { communitySnap, isDemo, setSnap, useCommunity } from './useCommunity';
import { isNativeIos } from './nativeApple';
import { isNetError } from './offline';
import { backupOn, setBackupOn } from './backup';
import { useApp } from '../store';
import { WhoAmI } from '../ui/People';
import { MIN_PASSWORD, emailToName, nameToEmail, validName } from './username';

/** Google-Anmeldung pausiert, bis sie in der Google Cloud Console und in Supabase eingerichtet ist */
const GOOGLE_ON = false;

const NO_NET = () => tr('Gerade keine Verbindung', 'No connection right now');

type State = { userId: string | null; share: boolean; email?: string | null; byPassword?: boolean } | null;

/** Zeitpunkt des letzten Abgleichs: heute, gestern oder Datum, jeweils mit Uhrzeit */
export function syncWhen(iso: string, now = new Date()): string {
  const d = new Date(iso), time = d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return tr(`heute um ${time}`, `today at ${time}`);
  if (diff === 1) return tr(`gestern um ${time}`, `yesterday at ${time}`);
  return tr(`${dateShort(iso)} um ${time}`, `${dateShort(iso)} at ${time}`);
}

/** Konto als eine Zeile, in den Einstellungen und im eigenen Profil. Antippen öffnet das Konto-Blatt. Ohne Schalter: nichts. */
export function AccountSection({ id = 'account' }: { id?: string }) {
  const on = communityEnabled() || isDemo();
  const uid = useCommunity().userId;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<string | null>(() => isDemo() ? 'alex' : null);
  const synced = useSyncState().lastAt, lastAt = isDemo() ? new Date().toISOString() : synced;
  useEffect(() => {
    if (!on || isDemo() || !uid) { if (!isDemo()) setName(null); return; }
    let alive = true;
    (async () => {
      const c = await (await import('./client')).getClient();
      const user = await (await import('./account')).sessionUser(c);
      if (alive) setName(emailToName(user?.email) ?? tr('Apple-Konto', 'Apple account'));
    })().catch(() => undefined);
    return () => { alive = false; };
  }, [on, uid]);
  if (!on) return null;
  const signedIn = isDemo() || !!uid;
  return (
    <div className="group" id={id}>
      <div className="eyebrow">{tr('Konto', 'Account')}</div>
      <div className="list">
        <button className="row" id={id + '-open'} onClick={() => setOpen(true)}>
          {signedIn
            ? <span className="t"><b>{name ?? tr('Angemeldet', 'Signed in')}</b>
                <small>{lastAt ? tr(`Abgeglichen ${syncWhen(lastAt)}`, `Synced ${syncWhen(lastAt)}`) : tr('Noch nicht abgeglichen', 'Not synced yet')}</small></span>
            : <span className="t"><b>{tr('Anmelden', 'Sign in')}</b></span>}
        </button>
      </div>
      {open && <AccountSheet close={() => setOpen(false)} />}
    </div>
  );
}

/** Blatt „Anmelden“ oder „Konto“ */
function AccountSheet({ close }: { close: () => void }) {
  const on = communityEnabled() || isDemo();
  // Letzter bekannter Stand sofort, damit nichts zwischen angemeldet und abgemeldet springt
  const [st, setSt] = useState<State>(() => on && !isDemo() ? { userId: communitySnap().userId, share: communitySnap().share ?? true } : null);
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const hasSelf = useApp().players.some(p => p.self);
  // Vor jedem frühen return: React verlangt immer dieselben Hooks
  const [backup, setBackup] = useState(backupOn);
  // Benutzername und Passwort (docs/KONTO.md): erfundene Adresse unter nutzer.oinano.app, Testkonto mit @
  const [named, setNamed] = useState(false), [create, setCreate] = useState(false);
  const [mail, setMail] = useState(''), [pw, setPw] = useState('');
  const [pwNew, setPwNew] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    if (isDemo()) { setSt({ userId: 'demo-ich', share: true, email: 'alex@example.com' }); return; }
    let alive = true;
    (async () => {
      const c = await (await import('./client')).getClient();
      const user = await (await import('./account')).sessionUser(c), uid = user?.id ?? null;
      if (!alive) return;
      setSt(x => ({ userId: uid, share: x?.share ?? true, email: user?.email ?? null, byPassword: user?.app_metadata?.provider === 'email' }));
      if (!uid) return;
      const row = (await c.from('profiles').select('share_stats').eq('id', uid).maybeSingle()).data as { share_stats: boolean } | null;
      if (row && alive) { setSt(x => ({ ...x, userId: uid, share: row.share_stats })); setSnap({ ...communitySnap(), share: row.share_stats }); }
    })().catch(() => { /* offline: Stand bleibt */ });
    return () => { alive = false; };
  }, [on]);
  // Abmelden oder Löschen woanders: Stand mitziehen
  const shared = useCommunity().userId;
  useEffect(() => { if (on && !isDemo()) setSt(x => x && x.userId !== shared ? { ...x, userId: shared } : x); }, [on, shared]);
  if (!on || !st) return null;
  const client = async () => (await import('./client')).getClient();
  const signIn = async (provider: 'apple' | 'google') => {
    if (isDemo()) return;
    setMsg(null);
    try {
      if (provider === 'apple' && isNativeIos()) {
        const { signInWithAppleNative } = await import('./nativeApple');
        // Neu laden: Freunde, Live-Abgleich und Profil starten wie nach der Anmeldung im Web
        if (await signInWithAppleNative(await client())) location.reload();
        return;
      }
      await (await client()).auth.signInWithOAuth({ provider, options: { redirectTo: location.href.split('#')[0] } });
    } catch (e) { setMsg(isNetError(e) ? NO_NET() : tr('Anmeldung fehlgeschlagen', 'Sign-in failed')); }
  };
  const nameSignIn = async (create: boolean) => {
    if (isDemo() || !validName(mail)) return;
    if (pw.length < MIN_PASSWORD) { setMsg(tr(`Passwort mit mindestens ${MIN_PASSWORD} Zeichen`, `Password with at least ${MIN_PASSWORD} characters`)); return; }
    setMsg(null); setBusy(true);
    try {
      const auth = (await client()).auth, email = nameToEmail(mail);
      const { data, error } = create ? await auth.signUp({ email, password: pw }) : await auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      if (!data.session) throw new Error('keine Sitzung');
      location.reload();
    } catch (e) {
      const code = (e as { code?: string })?.code;
      setMsg(isNetError(e) ? NO_NET()
        : code === 'user_already_exists' ? tr('Benutzername schon vergeben', 'Username already taken')
        : code === 'invalid_credentials' ? tr('Benutzername oder Passwort falsch', 'Wrong username or password')
        : code === 'weak_password' ? tr(`Passwort mit mindestens ${MIN_PASSWORD} Zeichen`, `Password with at least ${MIN_PASSWORD} characters`)
        : tr('Anmeldung fehlgeschlagen', 'Sign-in failed'));
    }
    finally { setBusy(false); }
  };
  const changePassword = async () => {
    if (isDemo() || pwNew === null) return;
    if (pwNew.length < MIN_PASSWORD) { setMsg(tr(`Passwort mit mindestens ${MIN_PASSWORD} Zeichen`, `Password with at least ${MIN_PASSWORD} characters`)); return; }
    setMsg(null); setBusy(true);
    try {
      const { error } = await (await client()).auth.updateUser({ password: pwNew });
      if (error) throw error;
      setPwNew(null); setMsg(tr('Passwort geändert', 'Password changed'));
    } catch (e) { setMsg(isNetError(e) ? NO_NET() : tr('Passwort nicht geändert', 'Password not changed')); }
    finally { setBusy(false); }
  };
  const setShare = async (share: boolean) => {
    setMsg(null);
    setSt({ ...st, share }); setSnap({ ...communitySnap(), share });
    if (isDemo() || !st.userId) return;
    try {
      const c = await client();
      const up = await c.from('profiles').update({ share_stats: share }).eq('id', st.userId);
      if (up.error) throw up.error;
      if (!share) { const d = await c.from('profile_stats').delete().eq('user_id', st.userId); if (d.error) throw d.error; }
    } catch {
      // Nicht gespeichert: Schalter zurück, sonst zeigt er etwas, das Freunde nicht sehen
      setSt({ ...st, share: !share }); setSnap({ ...communitySnap(), share: !share }); setMsg(NO_NET());
    }
  };
  const toggleBackup = async (on: boolean) => {
    setMsg(null); setBackup(on); setBackupOn(on);
    if (isDemo() || !st.userId) return;
    try {
      if (on) { location.reload(); return; } // Abgleich startet beim Laden
      const [{ dropBackup }, { createOutbox }] = await Promise.all([import('./backup'), import('./outbox')]);
      const db = createOutbox().db;
      await dropBackup(await client(), st.userId, { get: async k => (await db.meta.get(k))?.value, set: async (k, v) => { await db.meta.put({ key: k, value: v }); } });
    } catch { setBackup(!on); setBackupOn(!on); setMsg(NO_NET()); }
  };
  const signOut = async () => { if (!isDemo()) await (await client()).auth.signOut(); setSt({ userId: null, share: true }); };
  const remove = async () => {
    setBusy(true);
    try {
      if (!isDemo()) {
        const { accountApi } = await import('./account');
        const api = accountApi(await client());
        let code: string | undefined;
        if (isNativeIos() && await api.isApple()) {
          // Apple verlangt den Widerruf der Anmeldung; dafür einmal bestätigen lassen
          const { appleCodeForDelete } = await import('./nativeApple');
          const got = await appleCodeForDelete();
          if (got === null) return;
          code = got || undefined;
        }
        await api.deleteAccount(code);
      }
      setSt({ userId: null, share: true }); setDel(false);
    } catch (e) { setMsg(isNetError(e) ? NO_NET() : tr('Löschen fehlgeschlagen', 'Deletion failed')); }
    finally { setBusy(false); }
  };
  return (
    <>
    <div className="scrim" onClick={close} />
    <div className="bsheet" id="account-sheet" role="dialog" aria-label={st.userId ? tr('Konto', 'Account') : tr('Anmelden', 'Sign in')}><div className="grab" />
    <div className="sheet-body">
      <h3>{st.userId ? tr('Konto', 'Account') : tr('Anmelden', 'Sign in')}</h3>
      {!st.userId
        ? <div className="account-login">
            {!named
              ? <>
                  <button className="login-btn apple" id="login-apple" onClick={() => signIn('apple')}><AppleLogo />{tr('Mit Apple anmelden', 'Sign in with Apple')}</button>
                  {/* Google ist pausiert (docs/KONTO.md); in der iPhone-App bräuchte es außerdem den Rückweg über oinano:// */}
                  {GOOGLE_ON && !isNativeIos() && <button className="login-btn google" id="login-google" onClick={() => signIn('google')}><GoogleLogo />{tr('Mit Google anmelden', 'Sign in with Google')}</button>}
                  <button className="login-btn google" id="login-name" onClick={() => { setNamed(true); setMsg(null); }}><UserGlyph />{tr('Mit Benutzername anmelden', 'Sign in with username')}</button>
                </>
              : <form className="test-login" id="name-login" onSubmit={e => { e.preventDefault(); void nameSignIn(create); }}>
                  <div className="seg" id="name-mode">
                    <button type="button" aria-pressed={!create} onClick={() => { setCreate(false); setMsg(null); }}>{tr('Anmelden', 'Sign in')}</button>
                    <button type="button" id="name-new" aria-pressed={create} onClick={() => { setCreate(true); setMsg(null); }}>{tr('Neues Konto', 'New account')}</button>
                  </div>
                  <input className="test-in" id="name-user" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    placeholder={tr('Benutzername', 'Username')} value={mail} onChange={e => { setMail(e.target.value); setMsg(null); }} />
                  <input className="test-in" id="name-pw" type="password" autoComplete={create ? 'new-password' : 'current-password'} placeholder={tr('Passwort', 'Password')}
                    value={pw} onChange={e => { setPw(e.target.value); setMsg(null); }} />
                  <button type="submit" className="login-btn primary" id="name-go" disabled={busy || !validName(mail) || !pw}>
                    {create ? tr('Konto anlegen', 'Create account') : tr('Anmelden', 'Sign in')}</button>
                  <button type="button" className="login-alt" id="name-back" onClick={() => { setNamed(false); setMsg(null); }}>{tr('Mit Apple anmelden', 'Sign in with Apple')}</button>
                </form>}
            {msg && <p className="invite-msg" role="status">{msg}</p>}
          </div>
        : <>
            {!hasSelf && <div className="menu-list">
              <button className="row" id="account-whoami" onClick={() => setWho(true)}><span className="t"><b>{tr('Wer bist du?', 'Who are you?')}</b></span></button>
            </div>}
            {who && <WhoAmI close={() => setWho(false)} />}
            <label className="switch-row">
              <input type="checkbox" id="share-stats" checked={st.share} onChange={e => setShare(e.target.checked)} />
              <span className="t"><b>{tr('Statistik für Freunde zeigen', 'Show stats to friends')}</b></span>
            </label>
            <label className="switch-row">
              <input type="checkbox" id="account-backup" checked={backup} onChange={e => toggleBackup(e.target.checked)} />
              <span className="t"><b>{tr('Alles mit meinem Konto sichern', 'Back up everything to my account')}</b></span>
            </label>
            {pwNew !== null && <form className="test-login" id="pw-form" onSubmit={e => { e.preventDefault(); void changePassword(); }}>
                  <input className="test-in" id="pw-new" type="password" autoComplete="new-password" placeholder={tr('Neues Passwort', 'New password')}
                    value={pwNew} onChange={e => { setPwNew(e.target.value); setMsg(null); }} />
                  <div className="name-row">
                    <button type="button" className="login-btn google" onClick={() => setPwNew(null)}>{tr('Abbrechen', 'Cancel')}</button>
                    <button type="submit" className="login-btn primary" id="pw-save" disabled={busy || !pwNew}>{tr('Speichern', 'Save')}</button>
                  </div>
                </form>}
            <div className="menu-list">
              {st.byPassword && pwNew === null && <button className="row" id="pw-change" onClick={() => { setPwNew(''); setMsg(null); }}><span className="t"><b>{tr('Passwort ändern', 'Change password')}</b></span></button>}
              <button className="row" id="sign-out" onClick={signOut}><span className="t"><b>{tr('Abmelden', 'Sign out')}</b></span></button>
            </div>
            <div className="menu-list pf-del">
              {!del
                ? <button className="warn" id="account-delete" onClick={() => setDel(true)}>{tr('Konto löschen', 'Delete account')}</button>
                : <div className="confirm-row"><button className="no" onClick={() => setDel(false)}>{tr('Abbrechen', 'Cancel')}</button>
                    <button className="yes" id="account-delete-yes" disabled={busy} onClick={remove}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
            </div>
            {msg && <p className="invite-msg" role="status">{msg}</p>}
          </>}
    </div>
    </div>
    </>
  );
}

/** Person als Zeichen für die Anmeldung mit Benutzername, gleiche Größe wie das Apple-Logo */
function UserGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="login-logo"><circle cx="12" cy="8" r="4.2" fill="currentColor" /><path fill="currentColor" d="M3.5 21c.6-4.6 4.2-7.4 8.5-7.4s7.9 2.8 8.5 7.4z" /></svg>;
}

/** Logos nach den Vorgaben von Apple und Google für Anmeldeknöpfe */
function AppleLogo() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="login-logo"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>;
}
function GoogleLogo() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="login-logo">
    <path fill="#FBBC05" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.6-5.6C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
    <path fill="#EA4335" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.6-5.6C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#34A853" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#4285F4" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z" />
  </svg>;
}
