import type { Player } from '../model/types';
import { onColor } from '../lib/color';

export function Avatar({ p, big, cls }: { p: Pick<Player, 'name' | 'color'> & { photo?: string | null }; big?: boolean; cls?: string }) {
  const c = 'av' + (big ? ' big' : '') + (cls ? ' ' + cls : '');
  if (p.photo) return <span className={c + ' photo'} aria-hidden="true" style={{ backgroundImage: `url(${p.photo})` }} />;
  return (
    <span className={c} aria-hidden="true"
      style={{ ['--c' as string]: p.color, ['--on' as string]: onColor(p.color) }}>
      {(p.name.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
