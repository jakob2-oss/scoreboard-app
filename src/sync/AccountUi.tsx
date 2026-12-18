import { useEffect, useState } from 'react';
import { tr } from '../i18n';
import { communityEnabled } from './config';
import { isDemo } from './useCommunity';

type State = { userId: string | null; share: boolean } | null;

/** Konto in den Einstellungen. Ohne Schalter: nichts. */
export function AccountSection() {
  const on = communityEnabled() || isDemo();
  const [st, setSt] = useState<State>(null);
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!on) return;
    if (isDemo()) { setSt({ userId: 'demo-ich', share: true }); return; }
    (async () => {
      const c = await (await import('./client')).getClient();
      const uid = (await c.auth.getUser()).data.user?.id ?? null;
      const share = uid ? ((await c.from('profiles').select('share_stats').eq('id', uid).maybeSingle()).data as { share_stats: boolean } | null)?.share_stats ?? true : true;
      setSt({ userId: uid, share });
    })().catch(() => setSt({ userId: null, share: true }));
  }, [on]);
  if (!on || !st) return null;
  const client = async () => (await import('./client')).getClient();
  const signIn = async (provider: 'apple' | 'google') => {
    if (isDemo()) return;
    await (await client()).auth.signInWithOAuth({ provider, options: { redirectTo: location.href.split('#')[0] } });
  };
  const setShare = async (share: boolean) => {
    setSt({ ...st, share });
    if (isDemo() || !st.userId) return;
    const c = await client();
    await c.from('profiles').update({ share_stats: share }).eq('id', st.userId);
    if (!share) await c.from('profile_stats').delete().eq('user_id', st.userId);
  };
  const signOut = async () => { if (!isDemo()) await (await client()).auth.signOut(); setSt({ userId: null, share: true }); };
  const remove = async () => {
    setBusy(true);
    try {
      if (!isDemo()) { const { accountApi } = await import('./account'); await accountApi(await client()).deleteAccount(); }
      setSt({ userId: null, share: true }); setDel(false);
    } finally { setBusy(false); }
  };
  return (
    <div className="group" id="account">
      <div className="eyebrow">{tr('Konto', 'Account')}</div>
      {!st.userId
        ? <div className="account-login">
            <button className="login-btn apple" id="login-apple" onClick={() => signIn('apple')}>{tr('Mit Apple anmelden', 'Sign in with Apple')}</button>
            <button className="login-btn google" id="login-google" onClick={() => signIn('google')}>{tr('Mit Google anmelden', 'Sign in with Google')}</button>
          </div>
        : <>
            <label className="switch-row">
              <input type="checkbox" id="share-stats" checked={st.share} onChange={e => setShare(e.target.checked)} />
              <span className="t"><b>{tr('Statistik für Freunde zeigen', 'Show stats to friends')}</b></span>
            </label>
            <div className="menu-list">
              <button className="row" id="sign-out" onClick={signOut}><span className="t"><b>{tr('Abmelden', 'Sign out')}</b></span></button>
            </div>
            <div className="menu-list pf-del">
              {!del
                ? <button className="warn" id="account-delete" onClick={() => setDel(true)}>{tr('Konto löschen', 'Delete account')}</button>
                : <div className="confirm-row"><button className="no" onClick={() => setDel(false)}>{tr('Abbrechen', 'Cancel')}</button>
                    <button className="yes" id="account-delete-yes" disabled={busy} onClick={remove}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
            </div>
          </>}
    </div>
  );
}
