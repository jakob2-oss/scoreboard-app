// Konto löschen mit Widerruf bei Apple (App Store Richtlinie 5.1.1(v), docs/KONTO.md).
// Die iPhone-App fragt Apple vor dem Löschen erneut und schickt den Einmal-Code mit. Hier wird er gegen ein
// Refresh-Token getauscht und dieses sofort widerrufen; danach löscht delete_account() das Konto wie bisher.
// Geheim ist nur der private Schlüssel (.p8) als Secret APPLE_PRIVATE_KEY, eingetragen im Supabase-Dashboard.

const TEAM_ID = '9ADQ4TS5BQ';
const KEY_ID = 'RB9CPXD6RY';
const CLIENT_ID = 'de.oinano.app';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ''; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** client_secret für Apple: kurzlebiges JWT, mit dem .p8-Schlüssel signiert (ES256) */
async function clientSecret(pem: string): Promise<string> {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID }));
  const body = b64url(JSON.stringify({ iss: TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: CLIENT_ID }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(sig)}`;
}

/** Code gegen Refresh-Token tauschen und widerrufen. Liefert den Grund, falls es nicht geklappt hat. */
async function revoke(code: string): Promise<string | null> {
  const pem = Deno.env.get('APPLE_PRIVATE_KEY');
  if (!pem) return 'kein Schlüssel';
  const secret = await clientSecret(pem);
  const tok = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret, code, grant_type: 'authorization_code' })
  });
  const t = await tok.json().catch(() => ({}));
  const token = t.refresh_token ?? t.access_token;
  if (!token) return `Tausch: ${t.error ?? tok.status}`;
  const rev = await fetch('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret, token,
      token_type_hint: t.refresh_token ? 'refresh_token' : 'access_token' })
  });
  return rev.ok ? null : `Widerruf: ${rev.status}`;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'nur POST' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const as = { Authorization: auth, apikey };

  // Nur angemeldete Personen: erst prüfen, dann widerrufen, dann löschen
  const user = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: as });
  if (!user.ok) return reply({ error: 'nicht angemeldet' }, 401);

  const { code } = await req.json().catch(() => ({ code: undefined }));
  let revoked: string | null = 'kein Code';
  if (typeof code === 'string' && code) {
    try { revoked = await revoke(code); } catch (e) { revoked = String(e); }
  }

  const del = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_account`, {
    method: 'POST', headers: { ...as, 'Content-Type': 'application/json' }, body: '{}'
  });
  if (!del.ok) return reply({ error: `Löschen: ${del.status}` }, 500);
  return reply({ deleted: true, revoked: revoked === null, reason: revoked });
});
