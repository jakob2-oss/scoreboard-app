import type { SupabaseClient, User } from '@supabase/supabase-js';

/** Konto und Freunde (docs/KONTO.md). Nur Aufrufe, keine Oberfläche. Alles hinter communityEnabled(). */

/** Kurzer Code: 7 Zeichen ohne 0 O 1 I L, angezeigt als „K7M 4QPX“. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const formatCode = (c: string) => c.length === 7 ? `${c.slice(0, 3)} ${c.slice(3)}` : c;
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 7 && [...c].every(ch => CODE_ALPHABET.includes(ch)) ? c : null;
}
/** Link zum Teilen (WhatsApp usw.) und im QR-Code: eine Seite mit „In der App öffnen“ (oinano://) und „Im Browser öffnen“ */
export const inviteLink = (token: string, code?: string) => `https://jakob2-oss.github.io/scoreboard-app/einladung.html#${token}${code ? `/${code}` : ''}`;
/** Code aus allen Formen des Links: Einladungsseite, Web-Version (#/einladung/), App (oinano://einladung/) */
export function tokenFromLink(url: string): string | null {
  const m = /(?:#\/einladung\/|oinano:\/\/einladung\/|einladung\.html#)([0-9a-f]{64})\b/.exec(url);
  return m ? m[1] : null;
}

type Fail = { message: string } | null;
const check = <T>(r: { data: T; error: Fail }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

/** Angemeldete Person aus der gespeicherten Sitzung. Ohne Netz und mit abgelaufenem Zugang liefert Supabase
 *  „keine Sitzung“ samt Fehler, obwohl die Sitzung gespeichert bleibt: dann zählt der gespeicherte Stand,
 *  sonst wirkte man nach jeder Fahrt ohne Netz abgemeldet. */
export async function sessionUser(c: SupabaseClient, storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Promise<User | null> {
  const { data, error } = await c.auth.getSession();
  if (data.session) return data.session.user;
  if (!error) return null;
  try { const v = JSON.parse(storage?.getItem(AUTH_KEY) ?? 'null') as { user?: User } | null; return v?.user?.id ? v.user : null; }
  catch { return null; }
}
export const AUTH_KEY = 'oinano.auth';

export function accountApi(c: SupabaseClient) {
  return {
    /** Anmelden mit dem ID-Token aus „Mit Apple anmelden“ oder Google (natives Plugin liefert ihn). */
    async signInWithIdToken(provider: 'apple' | 'google', token: string, nonce?: string) {
      const r = await c.auth.signInWithIdToken({ provider, token, nonce });
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },
    async signOut() { await c.auth.signOut(); },
    /** Aus der gespeicherten Sitzung, ohne Netz: offline bleibt man angemeldet */
    async userId(): Promise<string | null> { return (await sessionUser(c))?.id ?? null; },
    /** Nach der ersten Anmeldung: Profil anlegen, falls es fehlt. Name aus „Das bin ich“, sonst von Apple oder Google. */
    async ensureProfile(fallbackName: string | null): Promise<void> {
      const u = (await c.auth.getUser()).data.user; if (!u) return;
      const has = check(await c.from('profiles').select('id').eq('id', u.id).maybeSingle());
      if (has) return;
      const meta = (u.user_metadata ?? {}) as { full_name?: string; name?: string };
      const name = (fallbackName || meta.full_name || meta.name || '').trim().slice(0, 40) || 'Ich';
      check(await c.from('profiles').insert({ id: u.id, name }));
    },
    async saveProfile(p: { id: string; name: string; color: string | null; share_stats?: boolean }) {
      check(await c.from('profiles').upsert(p));
    },
    /** Konto mit allem Eigenen löschen (Apple-Pflicht), danach abmelden. Lokale Daten bleiben.
     *  Mit Apple-Code läuft es über die Edge Function delete-account, die zuerst die Anmeldung bei Apple widerruft. */
    async deleteAccount(appleCode?: string) {
      if (appleCode) {
        const { error } = await c.functions.invoke('delete-account', { body: { code: appleCode } });
        if (error) throw error;
      } else check(await c.rpc('delete_account'));
      await c.auth.signOut();
    },
    /** Mit Apple angemeldet? Dann muss beim Löschen widerrufen werden. */
    async isApple() { return (await sessionUser(c))?.app_metadata?.provider === 'apple'; },

    /** Fester Freundeslink (Migration 013): die vorhandene Einladung für viele, sonst eine neue. `renew` ersetzt sie. */
    async createFriendInvite(renew = false): Promise<{ token: string; code: string; link: string; expiresAt: string }> {
      type Row = { token: string; short_code: string; expires_at: string };
      const out = (r: Row) => ({ token: r.token, code: formatCode(r.short_code), link: inviteLink(r.token, r.short_code), expiresAt: r.expires_at });
      const cols = 'token, short_code, expires_at';
      if (renew) check(await c.from('invites').delete().eq('kind', 'friend').eq('multi', true));
      else {
        const got = await c.from('invites').select(cols).eq('kind', 'friend').eq('multi', true)
          .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1);
        if (!got.error && got.data?.length) return out(got.data[0] as Row);
      }
      const until = new Date(Date.now() + 10 * 365 * 864e5).toISOString();
      const made = await c.from('invites').insert({ kind: 'friend', multi: true, expires_at: until }).select(cols).single();
      // Server noch ohne Migration 013: einmalige Einladung wie bisher
      if (made.error) return out(check(await c.from('invites').insert({ kind: 'friend' }).select(cols).single()) as Row);
      return out(made.data as Row);
    },
    async createSeatInvite(seatId: string) {
      const row = check(await c.from('invites').insert({ kind: 'seat', seat_id: seatId }).select('token, short_code').single()) as
        { token: string; short_code: string };
      return { token: row.token, code: formatCode(row.short_code), link: inviteLink(row.token, row.short_code) };
    },
    /** Link-Code oder kurzer Code. Liefert den neuen Freund und gegebenenfalls Partie und Platz. */
    async acceptInvite(codeOrToken: string) {
      return check(await c.rpc('accept_invite', { p_token: codeOrToken })) as
        { kind: 'friend' | 'seat'; friend: string; game_id: string | null; seat_id: string | null };
    },
    async friends(): Promise<{ id: string; name: string; color: string | null; photo?: string | null }[]> {
      const me = (await c.auth.getSession()).data.session?.user.id;
      const pairs = check(await c.from('friends').select('user_a, user_b')) as { user_a: string; user_b: string }[];
      const ids = pairs.map(p => p.user_a === me ? p.user_b : p.user_a);
      if (!ids.length) return [];
      return check(await c.from('profiles').select('id, name, color, photo').in('id', ids)) as { id: string; name: string; color: string | null; photo?: string | null }[];
    },
    async unfriend(friendId: string) {
      const me = (await c.auth.getSession()).data.session?.user.id ?? '';
      const [a, b] = me < friendId ? [me, friendId] : [friendId, me];
      check(await c.from('friends').delete().eq('user_a', a).eq('user_b', b));
    },
    async takeOver(gameId: string) { check(await c.rpc('take_over', { p_game: gameId })); },
    async handOverSeries(seriesId: string, userId: string) { check(await c.rpc('hand_over_series', { p_series: seriesId, p_user: userId })); },
    async takeOverSeries(seriesId: string) { check(await c.rpc('take_over_series', { p_series: seriesId })); }
  };
}
export type AccountApi = ReturnType<typeof accountApi>;
