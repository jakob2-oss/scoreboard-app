import type { Player } from '../model/types';
import { onColor } from '../lib/color';

type AvatarP = Pick<Player, 'name' | 'color'> & { photo?: string | null; linkedUserId?: string | null; self?: boolean };

export function Avatar({ p, big, cls }: { p: AvatarP; big?: boolean; cls?: string }) {
  const c = 'av' + (big ? ' big' : '') + (cls ? ' ' + cls : '');
  // Lokaler Spieler ohne Konto: kleines „l“, sichtbar nur, wenn es Freunde gibt (body.has-friends)
  const local = 'id' in p && !p.linkedUserId && !p.self ? '' : undefined;
  if (p.photo) return <span className={c + ' photo'} aria-hidden="true" data-l={local} style={{ backgroundImage: `url(${p.photo})` }} />;
  return (
    <span className={c} aria-hidden="true" data-l={local}
      style={{ ['--c' as string]: p.color, ['--on' as string]: onColor(p.color) }}>
      {(p.name.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
