import type { Player } from '../model/types';
import { onColor } from '../lib/color';
import { tr } from '../i18n';
import { usePlayerAnimal, useSelfId } from '../store';
import { useFriendPhoto } from '../sync/useCommunity';
import { animalOf, animalSvg } from './animals';

type AvatarP = Pick<Player, 'name' | 'color'> & { photo?: string | null; linkedUserId?: string | null; self?: boolean; animal?: string | null };

export function Avatar({ p, big, cls }: { p: AvatarP; big?: boolean; cls?: string }) {
  const c = 'av' + (big ? ' big' : '') + (cls ? ' ' + cls : '');
  const id = 'id' in p ? (p as { id: string }).id : undefined;
  // Lokaler Spieler ohne Konto: kleines Handy, sichtbar nur, wenn es Freunde gibt (body.has-friends)
  // In Partien fehlt „Das bin ich“ an der Kopie des Spielers, deshalb gegen die aktuelle Liste prüfen
  const selfId = useSelfId();
  const isMe = !!p.self || (!!id && id === selfId);
  const local = id && !id.startsWith('team-') && !p.linkedUserId && !isMe ? '' : undefined;
  // Das eigene Konto: „Ich“ am Bild (sichtbar in Spielerauswahl und Spielerseite, app.css)
  const me = isMe ? tr('Ich', 'Me') : undefined;
  // Verknüpfter Freund ohne eigenes Bild auf diesem Gerät: sein Profilbild
  // Freund mit Konto: sein eigenes Profilbild hat Vorrang vor einem Bild, das hier einmal gesetzt wurde
  const friendPhoto = useFriendPhoto(!isMe ? p.linkedUserId : null);
  // Tier: die Wahl steht am Spieler in der aktuellen Liste, Partien tragen nur Kopien
  const chosen = usePlayerAnimal(id);
  const photo = friendPhoto || p.photo;
  if (photo) return <span className={c + ' photo'} aria-hidden="true" data-l={local} data-me={me} style={{ backgroundImage: `url(${photo})` }} />;
  const animal = animalOf({ id, name: p.name, animal: chosen ?? p.animal });
  if (animal) return <span className={c + ' ani'} aria-hidden="true" data-l={local} data-me={me} style={{ ['--c' as string]: p.color }} dangerouslySetInnerHTML={{ __html: animalSvg(animal, p.color) }} />;
  return (
    <span className={c} aria-hidden="true" data-l={local} data-me={me}
      style={{ ['--c' as string]: p.color, ['--on' as string]: onColor(p.color) }}>
      {(p.name.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
