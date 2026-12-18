import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

/** Supabase erst laden, wenn die Community gebraucht wird (dynamischer Import):
 *  ohne Konto wird das Paket nie geladen, die App bleibt so schnell wie bisher. */
let client: Promise<SupabaseClient> | undefined;
export function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'oinano.auth' }
    }));
  return client;
}
