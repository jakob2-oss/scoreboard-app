import { useRef, useState } from 'react';
import { tr } from '../i18n';
import { act, useApp } from '../store';
import { BANNERS, bannerHtml } from './banners';
import { CROP_CENTER, sourceFromFile, type Crop } from '../lib/photo';
import { PhotoCrop } from './PhotoCrop';
import { Diagram } from './Diagrams';
import { IconBack } from './icons';
import { PickCards } from './PlayerSelect';
import { TournamentPlan } from './Tournament';
import type { BracketOpts } from '../game/bracket';

type Kind = 'serie' | 'plan' | 'turnier';

/** Neue Serie anlegen: Name, Bild, Spieler und Art auf einer Seite. Das Titelbild oben zeigt gleich die Wahl. */
export function NewSeries({ onClose }: { onClose: () => void }) {
  const { players } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>('serie');
  const [sel, setSel] = useState<string[]>([]);
  const [banner, setBanner] = useState(() => Math.floor(Math.random() * BANNERS.length));
  const [photo, setPhoto] = useState<{ photo: string; src: string; crop: Crop } | null>(null);
  const [crop, setCrop] = useState<{ src: string; crop: Crop } | null>(null);
  const [newName, setNewName] = useState('');
  const [step, setStep] = useState(1);
  const file = useRef<HTMLInputElement>(null);
  const tap = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    try { setCrop({ src: await sourceFromFile(f), crop: CROP_CENTER }); } catch { act().notify(tr('Foto lässt sich nicht öffnen', 'Could not open the photo')); }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = newName.trim(); if (!n) return;
    const known = players.find(p => p.name.toLowerCase() === n.toLowerCase());
    const id = known?.id ?? await act().addPlayer(n, false);
    if (id) setSel(s => (s.includes(id) ? s : [...s, id]));
    setNewName('');
  };
  const create = () => act().startEvent(name, kind === 'turnier' ? 'turnier' : 'serie', kind === 'plan', {
    members: sel, banner: photo ? null : banner,
    ...(photo ? { bannerPhoto: photo.photo, bannerSrc: photo.src, bannerCrop: photo.crop } : {})
  });
  const go = () => {
    if (kind === 'turnier') { setStep(2); return; }
    const ev = create();
    if (ev) { onClose(); act().openSeries(ev.id); }
  };
  // Turnier: Spielweise und Auslosung, dann steht der Baum
  const startTn = (order: string[], o: BracketOpts) => {
    const ev = create(); if (!ev) return;
    act().bracketCreate(ev.id, order, o); onClose(); act().openSeries(ev.id);
  };
  if (step === 2) return (
    <section className="screen" id="s-new-series">
      <div className="top gutter">
        <button className="icon-btn" onClick={() => setStep(1)} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        <div className="grow"><h2>{name.trim()}</h2></div>
      </div>
      <div className="scroll"><div className="gutter ns-body ns-plan"><TournamentPlan sel={sel} onStart={startTn} /></div></div>
    </section>
  );
  // Offene Serie (Spieleabende): Spieler sind nur ein Anfang, wer mitspielt, kommt mit der Partie dazu
  const need = kind === 'serie' ? 0 : 2;
  const label = !name.trim() ? tr('Name fehlt', 'Name missing')
    : sel.length < need ? tr(`Mindestens ${need} Spieler`, `At least ${need} players`)
      : kind === 'turnier' ? tr('Weiter', 'Next') : tr('Serie starten', 'Start series');
  const KINDS: { k: Kind; t: string }[] = [
    { k: 'serie', t: tr('Serie', 'Series') }, { k: 'plan', t: tr('Jeder gegen jeden', 'Round robin') }, { k: 'turnier', t: tr('Turnier', 'Tournament') }
  ];
  return (
    <section className="screen" id="s-new-series">
      <div className="scroll">
        <div className="ser-top">
          <button className="ser-banner" id="ns-banner" aria-label={tr('Eigenes Foto', 'Own photo')} onClick={() => file.current?.click()}
            dangerouslySetInnerHTML={{ __html: bannerHtml({ id: 'neu', banner, bannerPhoto: photo?.photo }) }} />
          <button className="tpl-back" onClick={onClose} aria-label={tr('Zurück', 'Back')}><IconBack /></button>
        </div>
        <div className="gutter pf-body ns-body">
          <input className="ns-name" id="series-name" value={name} maxLength={32} autoComplete="off" autoFocus={false}
            placeholder={kind === 'turnier' ? tr('Name des Turniers', 'Tournament name') : tr('Name der Serie', 'Series name')} onChange={e => setName(e.target.value)} />
          <div className="group"><div className="eyebrow">{tr('Bild', 'Picture')}</div>
            <div className="ser-banners">
              {BANNERS.map((b, i) => (
                <button key={b.name} type="button" className="ser-bthumb" aria-pressed={!photo && banner === i} aria-label={b.name} id={`ns-banner-${i}`}
                  onClick={() => { setBanner(i); setPhoto(null); }} dangerouslySetInnerHTML={{ __html: bannerHtml({ id: 'neu', banner: i }) }} />
              ))}
              <button type="button" className="ser-bthumb ser-bphoto" aria-pressed={!!photo} id="ns-photo" aria-label={tr('Eigenes Foto', 'Own photo')} onClick={() => file.current?.click()}>
                {photo ? <img src={photo.photo} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}
              </button>
              <input ref={file} type="file" accept="image/*" hidden onChange={pickPhoto} />
            </div>
          </div>
          <div className="group ns-players">
            <PickCards selected={sel} onToggle={tap} />
            <form className="add-row" onSubmit={add}>
              <input id="ns-add-name" value={newName} onChange={e => setNewName(e.target.value)} placeholder={tr('Neuer Spieler', 'New player')} autoComplete="off" maxLength={18} aria-label={tr('Neuer Spielername', 'New player name')} />
              <button type="submit" disabled={!newName.trim()}>{tr('Hinzufügen', 'Add')}</button>
            </form>
          </div>
          <div className="group"><div className="eyebrow">{tr('Art', 'Type')}</div>
            <div className="seg ns-kinds" role="group" aria-label={tr('Art', 'Type')}>
              {KINDS.map(x => <button type="button" key={x.k} id={`kind-${x.k}`} aria-pressed={kind === x.k} onClick={() => setKind(x.k)}>{x.t}</button>)}
            </div>
            <Diagram kind={kind === 'plan' ? 'liga' : kind} id="kind-diagram" />
          </div>
        </div>
      </div>
      <div className="dock gutter">
        <button className="primary" id="series-start" disabled={!name.trim() || sel.length < need} onClick={go}>{label}</button>
      </div>
      {crop && <PhotoCrop src={crop.src} crop={crop.crop} format="banner" onClose={() => setCrop(null)}
        onDone={(p, c) => { setPhoto({ photo: p, src: crop.src, crop: c }); setCrop(null); }} />}
    </section>
  );
}
