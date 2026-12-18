import type { Player } from '../model/types';
import { onColor } from '../lib/color';
import { useSelfId } from '../store';
import { useFriendPhoto } from '../sync/useCommunity';

type AvatarP = Pick<Player, 'name' | 'color'> & { photo?: string | null; linkedUserId?: string | null; self?: boolean };

export function Avatar({ p, big, cls }: { p: AvatarP; big?: boolean; cls?: string }) {
  const c = 'av' + (big ? ' big' : '') + (cls ? ' ' + cls : '');
  // Lokaler Spieler ohne Konto: kleines Handy, sichtbar nur, wenn es Freunde gibt (body.has-friends)
  // In Partien fehlt „Das bin ich“ an der Kopie des Spielers, deshalb gegen die aktuelle Liste prüfen
  const selfId = useSelfId();
  const local = 'id' in p && !p.linkedUserId && !p.self && (p as { id: string }).id !== selfId ? '' : undefined;
  // Verknüpfter Freund ohne eigenes Bild auf diesem Gerät: sein Profilbild
  const friendPhoto = useFriendPhoto(!p.photo && !p.self ? p.linkedUserId : null);
  const photo = p.photo || friendPhoto;
  if (photo) return <span className={c + ' photo'} aria-hidden="true" data-l={local} style={{ backgroundImage: `url(${photo})` }} />;
  return (
    <span className={c} aria-hidden="true" data-l={local}
      style={{ ['--c' as string]: p.color, ['--on' as string]: onColor(p.color) }}>
      {(p.name.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
