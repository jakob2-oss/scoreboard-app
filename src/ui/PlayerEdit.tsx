import { tr } from '../i18n';
import { useRef, useState } from 'react';
import { act, useApp } from '../store';
import { PLAYER_COLORS } from '../lib/color';
import { CROP_CENTER, sourceFromFile, type Crop } from '../lib/photo';
import { PhotoCrop } from './PhotoCrop';
import { Avatar } from './Avatar';
import { IconBack } from './icons';
import { TransferRow } from '../sync/TransferUi';
import { MergeRow } from './MergeUi';
import { ANIMALS, NO_ANIMAL, animalName, animalOf, animalSvg } from './animals';

/** Spieler bearbeiten: Foto, Name, Farbe, Das bin ich, Löschen */
export function PlayerEdit() {
  const { editPlayer, players } = useApp();
  const [del, setDel] = useState(false);
  const [crop, setCrop] = useState<{ src: string; crop: Crop } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const p = players.find(x => x.id === editPlayer);
  if (!p) return null;
  const a = act();
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { setCrop({ src: await sourceFromFile(f), crop: CROP_CENTER }); } catch { a.notify(tr('Foto lässt sich nicht öffnen', 'Could not open the photo')); }
  };
  return (
    <section className="screen" id="s-player-edit">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => a.goBack(() => a.openProfile(p.id))} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{tr('Bearbeiten', 'Edit')}</h2></div>
      </div>
      <div className="scroll">
        <div className="gutter pe-body">
          <div className="pe-photo">
            <button className="pe-av" onClick={() => file.current?.click()} aria-label={tr('Foto wählen', 'Choose photo')}><Avatar p={p} cls="huge" /></button>
            <div className="pe-photo-btns">
              <button className="pe-link" id="pe-photo" onClick={() => file.current?.click()}>{p.photo ? tr('Foto ändern', 'Change photo') : tr('Foto wählen', 'Choose photo')}</button>
              {p.photo && <button className="pe-link" id="pe-photo-crop" onClick={() => setCrop({ src: p.photoSrc ?? p.photo!, crop: p.photoCrop ?? CROP_CENTER })}>{tr('Ausschnitt', 'Crop')}</button>}
              {p.photo && <button className="pe-link muted" id="pe-photo-del" onClick={() => a.setPlayerPhoto(p.id, null)}>{tr('Entfernen', 'Remove')}</button>}
            </div>
            <input ref={file} id="pe-file" type="file" accept="image/*" hidden onChange={pick} />
            {crop && <PhotoCrop src={crop.src} crop={crop.crop} format="avatar" onClose={() => setCrop(null)}
              onDone={(photo, c) => { a.setPlayerPhoto(p.id, photo, crop.src, c); setCrop(null); }} />}
          </div>
          <div className="field">
            <label htmlFor="pe-name">{tr('Name', 'Name')}</label>
            <input id="pe-name" key={p.name} defaultValue={p.name} maxLength={18} autoComplete="off"
              onBlur={e => a.renamePlayer(p.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          </div>
          <div className="field">
            <label>{tr('Farbe', 'Color')}</label>
            <div className="pe-colors" role="radiogroup" aria-label={tr('Farbe', 'Color')}>
              {PLAYER_COLORS.map(c => <button key={c} role="radio" aria-checked={p.color === c} aria-label={tr('Farbe ', 'Color ') + c} style={{ background: c }} onClick={() => a.setPlayerColor(p.id, c)} />)}
            </div>
          </div>
          {!p.photo && <div className="field">
            <label>{tr('Tier', 'Animal')}</label>
            <div className="pe-animals" role="radiogroup" aria-label={tr('Tier', 'Animal')}>
              <button role="radio" id="pe-animal-none" aria-checked={!animalOf(p)} aria-label={tr('Anfangsbuchstabe', 'Initial')} style={{ background: p.color }}
                onClick={() => a.setPlayerAnimal(p.id, NO_ANIMAL)}><span>{(p.name.trim()[0] || '?').toUpperCase()}</span></button>
              {ANIMALS.map(k => <button key={k} role="radio" aria-checked={animalOf(p) === k} aria-label={animalName(k)} style={{ background: p.color }}
                onClick={() => a.setPlayerAnimal(p.id, k)} dangerouslySetInnerHTML={{ __html: animalSvg(k, p.color) }} />)}
            </div>
          </div>}
          <label className="switch-row">
            <input type="checkbox" id="pe-self" checked={!!p.self} onChange={e => a.setSelf(e.target.checked ? p.id : null)} />
            <span className="t"><b>{tr('Das bin ich', 'This is me')}</b></span>
          </label>
          <TransferRow p={p} />
          <MergeRow p={p} />
          <div className="menu-list pf-del">
            {!del
              ? <button className="warn" id="player-delete" onClick={() => setDel(true)}>{tr('Spieler löschen', 'Delete player')}</button>
              : <div className="confirm-row"><button className="no" onClick={() => setDel(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="player-delete-yes" onClick={() => a.deletePlayer(p.id)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
