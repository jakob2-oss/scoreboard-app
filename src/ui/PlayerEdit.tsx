import { useRef, useState } from 'react';
import { act, useApp } from '../store';
import { PLAYER_COLORS } from '../lib/color';
import { photoFromFile } from '../lib/photo';
import { Avatar } from './Avatar';
import { IconBack } from './icons';

/** Spieler bearbeiten: Foto, Name, Farbe, Das bin ich, Löschen */
export function PlayerEdit() {
  const { editPlayer, players } = useApp();
  const [del, setDel] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const p = players.find(x => x.id === editPlayer);
  if (!p) return null;
  const a = act();
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { a.setPlayerPhoto(p.id, await photoFromFile(f)); } catch { a.notify('Foto lässt sich nicht öffnen'); }
  };
  return (
    <section className="screen" id="s-player-edit">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => a.goBack(() => a.openProfile(p.id))} aria-label="Zurück"><IconBack /></button>
        <div className="grow"><h2>Bearbeiten</h2></div>
      </div>
      <div className="scroll">
        <div className="gutter pe-body">
          <div className="pe-photo">
            <button className="pe-av" onClick={() => file.current?.click()} aria-label="Foto wählen"><Avatar p={p} cls="huge" /></button>
            <div className="pe-photo-btns">
              <button className="pe-link" id="pe-photo" onClick={() => file.current?.click()}>{p.photo ? 'Foto ändern' : 'Foto wählen'}</button>
              {p.photo && <button className="pe-link muted" id="pe-photo-del" onClick={() => a.setPlayerPhoto(p.id, null)}>Entfernen</button>}
            </div>
            <input ref={file} id="pe-file" type="file" accept="image/*" hidden onChange={pick} />
          </div>
          <div className="field">
            <label htmlFor="pe-name">Name</label>
            <input id="pe-name" key={p.name} defaultValue={p.name} maxLength={18} autoComplete="off"
              onBlur={e => a.renamePlayer(p.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          </div>
          <div className="field">
            <label>Farbe</label>
            <div className="pe-colors" role="radiogroup" aria-label="Farbe">
              {PLAYER_COLORS.map(c => <button key={c} role="radio" aria-checked={p.color === c} aria-label={'Farbe ' + c} style={{ background: c }} onClick={() => a.setPlayerColor(p.id, c)} />)}
            </div>
          </div>
          <label className="switch-row">
            <input type="checkbox" id="pe-self" checked={!!p.self} onChange={e => a.setSelf(e.target.checked ? p.id : null)} />
            <span className="t"><b>Das bin ich</b></span>
          </label>
          <div className="menu-list pf-del">
            {!del
              ? <button className="warn" id="player-delete" onClick={() => setDel(true)}>Spieler löschen</button>
              : <div className="confirm-row"><button className="no" onClick={() => setDel(false)}>Abbrechen</button><button className="yes" id="player-delete-yes" onClick={() => a.deletePlayer(p.id)}>Wirklich löschen</button></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
