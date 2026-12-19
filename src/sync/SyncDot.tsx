import { tr } from '../i18n';
import { useLiveMe } from './useLive';
import { syncOpen, useSyncState } from './syncState';

/** Kleiner Punkt, solange noch etwas abzugleichen ist: pulsiert unterwegs, steht still ohne Netz */
export function SyncDot({ cls }: { cls?: string }) {
  const s = useSyncState(), me = useLiveMe();
  if (!me || !syncOpen(s)) return null;
  return <i className={'sync-dot' + (s.offline ? ' off' : '') + (cls ? ' ' + cls : '')} id={cls ? undefined : 'sync-dot'} role="status"
    aria-label={s.offline ? tr('Noch nicht abgeglichen', 'Not synced yet') : tr('Wird abgeglichen', 'Syncing')} />;
}
