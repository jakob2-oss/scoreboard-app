import { shown, tr } from '../i18n';
import { useRef, useState } from 'react';
import { act, useApp } from '../store';
import { MAX_KEYS, MAX_STEPS, STEP_CHOICES, TABLE_START, fallbackName, isTableKind, makeFreeTemplate, stepsOf, updateFreeTemplate } from '../game/templates';
import type { End, Template } from '../model/types';
import { GameRecords } from './Records';
import { PastGames } from './GameList';
import { ScoringPreview } from './ScoringPreview';
import { GamePage } from './GamePage';
import { FREE_ICON, FREE_SCENE, LOOK_COLORS, LOOK_PATTERNS, MOTIFS, MOTIF_NAMES, motifIcon, ownArt, lookOf } from './art';
import { CROP_CENTER, sourceFromFile, type Crop } from '../lib/photo';
import { PhotoCrop } from './PhotoCrop';
import type { Motif } from '../model/types';
import { names } from './Home';
import { gameDef } from '../game/games';
import { PlayOptions } from './EndPicker';
import { CatEditor } from './CatEditor';

export const FREE_TINT = '#e7e4f7';
/** Uhr für die Vorschau der Regeln (nichts wird gespeichert) */
const DRAFT_CLOCK = { uid: () => 'vorschau', now: () => new Date().toISOString() };

const PATTERN_NAMES: Record<string, string> = {
  dots: tr('Punkte', 'Dots'), checker: tr('Raster', 'Checks'), waves: tr('Wellen', 'Waves'), stripes: tr('Streifen', 'Stripes'), lozenge: tr('Rauten', 'Diamonds'), hex: tr('Waben', 'Honeycomb'), rays: tr('Strahlen', 'Rays'), blocks: tr('Blöcke', 'Blocks')
};

/** Regeln eines eigenen Spiels als Stichpunkte */
function pointsOf(t: Template): [string, string][] {
  // Kopie eines festen Spiels: dessen Regeln, dazu eigene Notizfelder
  // Tisch-Modus: Regeln aus den eigenen Phasen (auch bei Kopien von Schwimmen und Schocken)
  // Anzahl der Leben und Deckel sowie das Spielende stehen darunter zum Einstellen, nicht in den Regeln
  if (t.scoring === 'lives') return [[tr('Ohne Leben', 'No lives left'), t.params?.swim === false ? tr('ist man raus', 'and you are out') : tr('schwimmt man, danach ist man raus', 'you swim, then you are out')], [tr('Gewinner', 'Winner'), tr('wer als Letzter übrig bleibt', 'the last player left')]];
  if (t.scoring === 'tokens') {
    const h = t.params?.halves ?? 2;
    // Chic: jedes Antippen bewegt genau einen Deckel
    const one = !!t.params?.chic;
    if (t.params?.phase2 === 'return') return [[tr('Verteilen', 'Deal out'), one ? tr('wer die Runde verliert, nimmt einen Deckel aus der Mitte', 'whoever loses the round takes one lid from the middle') : tr('Verlierer nehmen Deckel aus der Mitte', 'losers take lids from the middle')],
      [tr('Zurück', 'Give back'), one ? tr('wer die Runde gewinnt, spielt einen Deckel zurück, ohne Deckel ist man raus', 'whoever wins the round gives one lid back, no lids and you are out') : tr('Sieger spielen Deckel zurück in die Mitte, ohne Deckel ist man raus', 'winners return lids to the middle, no lids and you are out')],
      ...(h > 1 ? [[tr('Durchgang', 'Half'), tr('verliert, wer zuletzt noch Deckel hat', 'lost by whoever still has lids last')], [tr('Verlierer', 'Loser'), tr(`wer ${h} Durchgänge verliert`, `whoever loses ${h} halves`)]] as [string, string][] : [[tr('Verlierer', 'Loser'), tr('wer zuletzt noch Deckel hat', 'whoever still has lids last')]] as [string, string][])];
    return [[tr('Durchgang', 'Half'), tr('verliert, wer alle Deckel hat', 'lost by whoever has all the lids')],
      [tr('Verlierer', 'Loser'), h === 1 ? tr('wer den ersten Durchgang verliert', 'whoever loses the first half') : tr(`wer ${h} Durchgänge verliert${h === 2 ? ', sonst entscheidet das Finale' : ''}`, `whoever loses ${h} halves${h === 2 ? ', otherwise the final decides' : ''}`)]];
  }
  const base = t.params?.base ? gameDef(t.params.base) : undefined;
  // Kategorien-Zettel: Regeln aus den eigenen Kategorien
  if (t.scoring === 'categories') {
    const cs = t.params?.categories ?? [], b = t.params?.bonus;
    const list = (up: boolean) => names(cs.filter(c => (c.section === 'up') === up).map(c => shown(c.label)));
    const p: [string, string][] = [];
    if (base?.points?.[0]) p.push(base.points[0]);
    if (cs.some(c => c.section === 'up')) p.push([tr('Oben', 'Upper section'), list(true)]);
    if (cs.some(c => c.section !== 'up')) p.push([tr('Unten', 'Lower section'), list(false)]);
    if (b) p.push([tr('Bonus', 'Bonus'), tr(`${b.value} Punkte ab ${b.at} oben`, `${b.value} points for ${b.at} or more in the upper section`)]);
    return p;
  }
  if (base?.points) return [...base.points, ...(t.params?.notes?.length ? [[tr('Notizfelder', 'Note fields'), names(t.params.notes)] as [string, string]] : [])];
  if (t.params?.resultOnly) {
    const place = t.params.unit === 'Platz';
    const p: [string, string][] = [[tr('Eintragen', 'Enter'), place ? tr('Platz am Ende', 'place at the end') : tr('Punkte am Ende', 'points at the end')], [tr('Gewinner', 'Winner'), place ? tr('Platz 1', '1st place') : t.win === 'high' ? tr('höchste Punktzahl', 'highest score') : tr('niedrigste Punktzahl', 'lowest score')]];
    if (t.params.notes?.length) p.push([tr('Zusatzfelder', 'Extra fields'), names(t.params.notes)]);
    return p;
  }
  const p: [string, string][] = [
    [tr('Gewinner', 'Winner'), t.win === 'high' ? tr('höchste Punktzahl', 'highest score') : tr('niedrigste Punktzahl', 'lowest score')],
    [tr('Schnelltasten', 'Quick keys'), names(stepsOf(t).map(String))]
  ];
  if (t.scoring === 'rank') p.splice(0, 1, [tr('Wertung', 'Scoring'), tr('Rang je Runde, Präsident bis Arschloch', 'rank each round, President to Scum')]);

  if (t.params?.split?.length === 2) p.push([tr('Je Runde', 'Each round'), tr(`${t.params.split[0].label} und ${t.params.split[1].label}`, `${t.params.split[0].label} and ${t.params.split[1].label}`)]);
  if (t.params?.zeroSum) p.push([tr('Nullsumme', 'Zero sum'), tr('jede Runde ergibt 0', 'every round adds up to 0')]);
  if (t.params?.keys?.length) p.push([tr('Tasten', 'Keys'), names(t.params.keys.map(k => k.label))]);
  if (t.params?.notes?.length) p.push([tr('Notizfelder', 'Note fields'), names(t.params.notes)]);
  return p;
}

/**
 * Freies Spiel (Einmal-Partie), eigene Vorlage erstellen, oder Seite eines eigenen Spiels
 * (Ansicht mit Regeln, Bearbeiten, Löschen).
 */
export function Setup() {
  const { setup, editKey, templates, setupTemplate, selected, players, favs, template } = useApp();
  const a = act();
  const own = editKey ? templates.find(t => t.key === editKey) : undefined;
  const editing = useApp().setupEditing, setEditing = (on: boolean) => act().setSetupEditing(on);
  const [confirm, setConfirm] = useState(false);
  const [ownStep, setOwnStep] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<{ src: string; crop: Crop } | null>(null);
  const [note, setNote] = useState('');
  const [keyName, setKeyName] = useState('');
  const [keyOp, setKeyOp] = useState<'add' | 'set' | 'mul'>('add');
  const [keyVal, setKeyVal] = useState('');
  // Schnelltasten und eigene Tasten erst auf Wunsch, damit die Einrichtung schlank bleibt
  const [keysOpen, setKeysOpen] = useState(false);
  const addKey = (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseInt(keyVal, 10), label = keyName.trim();
    if (!label || Number.isNaN(v) || setup.keys.some(k => k.label === label)) return;
    a.updateSetup({ keys: [...setup.keys, { label, op: keyOp, v }] });
    setKeyName(''); setKeyVal('');
  };
  const endKind = setup.end.type;
  const endValue = setup.end.type === 'target' || setup.end.type === 'rounds' ? setup.end.value : 0;
  const valid = (setup.mode !== 'result' && isTableKind(setup.kind)) || endKind === 'none' || endKind === 'categories' || endValue > 0;

  // Aussehen: eigene Spiele und neue Vorlagen bekommen Szene und Icon aus Name, Farbe und Muster
  // Motiv passend zur Spielart (Karten, Würfel, Brett), sonst zur Wertung, bis eins gewählt ist
  const kindMotif: Motif = setup.family === 'karten' ? 'karten' : setup.family === 'wuerfel' ? 'wuerfel' : setup.family === 'brett' ? 'figur' : setup.mode === 'result' ? 'pokal' : own?.scoring === 'categories' ? 'wuerfel' : setup.kind === 'lives' ? 'herz' : setup.kind === 'tokens' ? 'deckel' : setup.kind === 'rank' ? 'krone' : setup.kind === 'split' ? 'karten' : 'zettel';
  const art = setupTemplate ? ownArt(own?.key ?? 'neu', setup.name || own?.name || tr('Eigenes Spiel', 'Own game'), { ...own?.params, look: setup.look ?? own?.params?.look }, kindMotif) : null;
  const scene = art ? art.scene : FREE_SCENE, icon = art ? art.icon : FREE_ICON, tint = art ? art.tint : FREE_TINT;

  // Ansicht eines eigenen Spiels
  if (own && !editing) {
    const n = selected.filter(id => players.some(p => p.id === id)).length;
    const ready = n >= own.players.min && n <= own.players.max;
    return (
      <GamePage id="s-setup" scene={scene} icon={icon} tint={tint} title={own.name} onBack={() => a.goBack(a.goHome)} fav={{ on: favs.includes(own.key), toggle: () => a.toggleFav(own.key) }}
        dock={ready
          ? <><button className="secondary" onClick={() => a.toPlayers()}>{tr('Spieler', 'Players')}</button><button className="primary" id="quick-start" onClick={() => a.start()}>{tr(`Los mit ${n} Spielern`, `Start with ${n} players`)}</button></>
          : <button className="primary" id="setup-next" onClick={() => a.toPlayers()}>{tr('Spieler wählen', 'Choose players')}</button>}>
        <div className="rule-card" style={{ ['--acc' as string]: lookOf(own.key, own.params?.look).color }}>
          <ul className="rule-points">{pointsOf(own).map(([k, t]) => <li key={k}><b>{k}</b><span>{t}</span></li>)}</ul>
        </div>
        {template && <PlayOptions t={template} onEnd={e => a.setTemplateEnd(e)} onParam={(k, v) => a.setTemplateParam(k, v)} />}
        <GameRecords tpl={own} />
        <PastGames gameKey={own.key} />
        <div className="menu-list own-actions">
          <button id="tpl-edit" onClick={() => setEditing(true)}>{tr('Bearbeiten', 'Edit')}</button>
          {!confirm
            ? <button className="warn" id="tpl-delete" onClick={() => setConfirm(true)}>{tr('Spiel löschen', 'Delete game')}</button>
            : <div className="confirm-row"><button className="no" onClick={() => setConfirm(false)}>{tr('Abbrechen', 'Cancel')}</button><button className="yes" id="tpl-delete-yes" onClick={() => a.deleteTemplate(own.key)}>{tr('Wirklich löschen', 'Delete for good')}</button></div>}
        </div>
      </GamePage>
    );
  }

  const setEnd = (type: End['type'], value?: number) => {
    if (type === 'target') a.updateSetup({ end: { type, value: value ?? (endKind === 'target' ? endValue : 500) } });
    else if (type === 'rounds') a.updateSetup({ end: { type, value: value ?? (endKind === 'rounds' ? endValue : 10) } });
    else a.updateSetup({ end: { type: 'none' } });
  };
  const toggleStep = (n: number) => {
    const has = setup.steps.includes(n);
    if (!has && setup.steps.length >= MAX_STEPS) return;
    a.updateSetup({ steps: has ? setup.steps.filter(x => x !== n) : [...setup.steps, n].sort((x, y) => x - y) });
  };
  const addOwn = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(ownStep, 10);
    if (n > 0 && !setup.steps.includes(n) && setup.steps.length < MAX_STEPS) a.updateSetup({ steps: [...setup.steps, n].sort((x, y) => x - y) });
    setOwnStep('');
  };
  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    const n = note.trim();
    if (n && !setup.notes.includes(n) && setup.notes.length < 4) a.updateSetup({ notes: [...setup.notes, n] });
    setNote('');
  };
  const look = lookOf(own?.key ?? 'neu', setup.look ?? own?.params?.look);
  // Neue Vorlage: das Aussehen der Vorschau mitspeichern, damit es nach dem Speichern gleich bleibt
  // Beim Speichern Farbe, Muster und Motiv festhalten; Kopien fester Spiele ohne eigenes Aussehen behalten ihr Bild
  const keepLook = () => {
    if (!setupTemplate || (own?.params?.base && !setup.look)) return;
    a.updateSetup({ look: { color: look.color, pattern: look.pattern, motif: look.motif ?? kindMotif, ...(look.photo ? { photo: look.photo, photoSrc: look.photoSrc, photoCrop: look.photoCrop } : {}) } });
  };
  const setLook = (patch: Partial<NonNullable<typeof setup.look>>) => a.updateSetup({ look: { color: look.color, pattern: look.pattern, ...(look.motif ? { motif: look.motif } : {}), ...(look.photo ? { photo: look.photo, photoSrc: look.photoSrc, photoCrop: look.photoCrop } : {}), ...patch } });
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    const src = await sourceFromFile(f, 1200).catch(() => null);
    if (src) setCrop({ src, crop: CROP_CENTER }); else a.notify(tr('Foto konnte nicht geladen werden', 'Could not load the photo'));
  };
  const preview = [...setup.steps].sort((x, y) => y - x).map(n => -n).concat([...setup.steps].sort((x, y) => x - y));
  const result = setup.mode === 'result';
  const tableKind = !result && isTableKind(setup.kind);
  // Rang und Tisch-Modus: kein Gewinner-, Ende- oder Tastenfeld
  // Kategorien-Zettel (Kopie von Kniffel): Kategorien statt Schnelltasten, Tasten und Notizfeldern
  const cats = own?.scoring === 'categories';
  const rank = !result && (setup.kind === 'rank' || tableKind || cats);
  // Wertung nur bei normalen Rundenspielen umstellbar (Kopien von Wizard, Kniffel, Phase 10 bleiben, wie sie sind)
  const kindEditable = !own || (['rounds', 'rank', 'lives', 'tokens'].includes(own.scoring) && !own.params?.phases);
  // Regelkarte wie auf der Spielseite, live aus den Einstellungen
  const draft = own ? updateFreeTemplate(own, setup, DRAFT_CLOCK) : makeFreeTemplate(setup, DRAFT_CLOCK);
  const title = own ? own.name : setupTemplate ? (setup.name.trim() || tr('Eigenes Spiel', 'Own game')) : tr('Schnelles Spiel', 'Quick game');
  return (
    <GamePage id="s-setup" scene={scene} icon={icon} tint={tint} title={title} onBack={() => (own ? a.goBack(() => setEditing(false)) : a.goBack(a.goHome))}
      dock={<>
        {own && <button className="primary" id="setup-save" disabled={!valid} onClick={() => { keepLook(); a.saveSetupHome(); setEditing(false); }}>{tr('Speichern', 'Save')}</button>}
        {!own && setupTemplate && <button className="primary" id="setup-save" disabled={!valid || !setup.name.trim()} onClick={() => { keepLook(); a.saveNewTemplate(); }}>{tr('Speichern', 'Save')}</button>}
        {!setupTemplate && <button className="primary" id="setup-next" disabled={!valid} onClick={() => a.setupNext()}>{tr('Spieler wählen', 'Choose players')}</button>}
      </>}>
        <div className={'rule-card' + (cats ? '' : ' live')} id="setup-rules" style={{ ['--acc' as string]: look.color }}>
          <ul className="rule-points">{pointsOf(draft).map(([k, t]) => <li key={k}><b>{k}</b><span>{t}</span></li>)}</ul>
        </div>
        <div className="setup-body">
          <div className="field">
            <label htmlFor="setup-name">{tr('Name', 'Name')}</label>
            <input id="setup-name" value={setup.name} maxLength={28} autoComplete="off" placeholder={setupTemplate ? tr('Name des Spiels', 'Name of the game') : fallbackName()}
              onChange={e => a.updateSetup({ name: e.target.value })} />
          </div>
          {setupTemplate && !own && (
            <div className="field">
              <label>{tr('Gezählt wird', 'Count')}</label>
              <div className="seg">
                <button id="mode-rounds" aria-pressed={!result} onClick={() => a.updateSetup({ mode: 'rounds' })}>{tr('Jede Runde', 'Every round')}</button>
                <button id="mode-result" aria-pressed={result} onClick={() => a.updateSetup({ mode: 'result' })}>{tr('Nur am Ende', 'Only at the end')}</button>
              </div>
            </div>
          )}
          {setupTemplate && (
            <div className="field">
              <label>{tr('Spielart', 'Type')}</label>
              <div className="seg">
                {([['karten', tr('Karten', 'Cards')], ['wuerfel', tr('Würfel', 'Dice')], ['brett', tr('Brett', 'Board')], [null, tr('Andere', 'Other')]] as const).map(([f, l]) => (
                  <button key={l} id={`family-${f ?? 'none'}`} aria-pressed={setup.family === f} onClick={() => a.updateSetup({ family: f })}>{l}</button>
                ))}
              </div>
            </div>
          )}
          {result && (
            <div className="field">
              <label>{tr('Gewertet wird', 'Scored by')}</label>
              <div className="seg">
                <button id="unit-points" aria-pressed={setup.unit === 'Punkte'} onClick={() => a.updateSetup({ unit: 'Punkte' })}>{tr('Punkte', 'Points')}</button>
                <button id="unit-place" aria-pressed={setup.unit === 'Platz'} onClick={() => a.updateSetup({ unit: 'Platz' })}>{tr('Platz', 'Place')}</button>
              </div>
            </div>
          )}
          {!result && kindEditable && (
            <div className="field">
              <label>{tr('Wertung', 'Scoring')}</label>
              <div className="seg">
                <button id="kind-points" aria-pressed={setup.kind === 'points'} onClick={() => a.updateSetup({ kind: 'points' })}>{tr('Punkte', 'Points')}</button>
                <button id="kind-split" aria-pressed={setup.kind === 'split'} onClick={() => a.updateSetup({ kind: 'split' })}>{tr('Zwei Werte', 'Two values')}</button>
                <button id="kind-rank" aria-pressed={setup.kind === 'rank'} onClick={() => a.updateSetup({ kind: 'rank' })}>{tr('Rang', 'Rank')}</button>
              </div>
              <div className="seg seg-2">
                <button id="kind-lives" aria-pressed={setup.kind === 'lives'} onClick={() => a.updateSetup({ kind: 'lives', start: 0 })}>{tr('Leben verlieren', 'Lose lives')}</button>
                <button id="kind-tokens" aria-pressed={setup.kind === 'tokens'} onClick={() => a.updateSetup({ kind: 'tokens', start: 0 })}>{tr('Deckel verteilen', 'Hand out lids')}</button>
              </div>

              {setup.kind === 'split' && <div className="split-names">
                <input id="split-a" value={setup.splitNames[0]} maxLength={14} placeholder={tr('Erster Wert', 'First value')} aria-label={tr('Name des ersten Werts', 'Name of the first value')} onChange={e => a.updateSetup({ splitNames: [e.target.value, setup.splitNames[1]] })} />
                <input id="split-b" value={setup.splitNames[1]} maxLength={14} placeholder={tr('Zweiter Wert', 'Second value')} aria-label={tr('Name des zweiten Werts', 'Name of the second value')} onChange={e => a.updateSetup({ splitNames: [setup.splitNames[0], e.target.value] })} />
              </div>}
            </div>
          )}
          {(result || kindEditable) && <ScoringPreview kind={setup.kind} result={result} unit={setup.unit} win={setup.win} split={setup.splitNames} start={setup.start} />}
          {tableKind && !setupTemplate && <div className="field">
            <label htmlFor="table-start">{setup.kind === 'lives' ? tr('Leben je Spieler', 'Lives per player') : tr('Deckel in der Mitte', 'Lids in the middle')}</label>
            <input id="table-start" inputMode="numeric" pattern="[0-9]*" value={setup.start || TABLE_START[setup.kind as 'lives' | 'tokens']}
              onChange={e => a.updateSetup({ start: Math.min(99, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0) })} />
          </div>}
          {tableKind && setup.kind === 'lives' && <label className="switch-row">
            <input type="checkbox" id="phase-swim" checked={setup.swim} onChange={e => a.updateSetup({ swim: e.target.checked })} />
            <span className="t"><b>{tr('Schwimmen nach dem letzten Leben', 'Swim after the last life')}</b></span>
          </label>}
          {tableKind && setup.kind === 'tokens' && <div className="field">
            <label>{tr('Phasen', 'Phases')}</label>
            <div className="seg">
              <button id="phase2-pass" aria-pressed={setup.phase2 !== 'return'} onClick={() => a.updateSetup({ phase2: 'pass' })}>{tr('Verteilen', 'Deal out')}</button>
              <button id="phase2-return" aria-pressed={setup.phase2 === 'return'} onClick={() => a.updateSetup({ phase2: 'return' })}>{tr('Verteilen & zurück', 'Deal out & back')}</button>
            </div>
          </div>}
          {tableKind && setup.kind === 'tokens' && <div className="field">
            <label>{tr('Verloren nach Durchgängen', 'Lost after halves')}</label>
            <div className="seg">
              {[1, 2, 3].map(h => <button key={h} id={`phase-halves-${h}`} aria-pressed={setup.halves === h} onClick={() => a.updateSetup({ halves: h })}>{h}</button>)}
            </div>
          </div>}
          {!(result && setup.unit === 'Platz') && !rank && <div className="field">
            <label>{tr('Wer gewinnt?', 'Who wins?')}</label>
            <div className="seg">
              <button aria-pressed={setup.win === 'high'} onClick={() => a.updateSetup({ win: 'high' })}>{tr('Höchste Punktzahl', 'Highest score')}</button>
              <button aria-pressed={setup.win === 'low'} onClick={() => a.updateSetup({ win: 'low' })}>{tr('Niedrigste Punktzahl', 'Lowest score')}</button>
            </div>
          </div>}
          {cats && <CatEditor cats={setup.cats} bonus={setup.bonus} onCats={c => a.updateSetup({ cats: c })} onBonus={b => a.updateSetup({ bonus: b })} />}
          {!result && !tableKind && <>{!setupTemplate && <div className="field">
            <label>{tr('Spielende', 'Game ends')}</label>
            <div className="seg">
              <button aria-pressed={endKind === 'none'} onClick={() => setEnd('none')}>{tr('Offen', 'Open')}</button>
              <button aria-pressed={endKind === 'rounds'} onClick={() => setEnd('rounds')}>{tr('Runden', 'Rounds')}</button>
              <button aria-pressed={endKind === 'target'} onClick={() => setEnd('target')}>{tr('Punkte', 'Points')}</button>
            </div>
            {endKind !== 'none' && (
              <input id="setup-end" inputMode="numeric" pattern="[0-9]*" aria-label={endKind === 'target' ? tr('Zielpunkte', 'Target points') : tr('Anzahl Runden', 'Number of rounds')}
                value={endValue || ''} onChange={e => setEnd(endKind, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} />
            )}
          </div>}
          {!rank && !keysOpen && <div className="field">
            <label>{tr('Tasten', 'Keys')}</label>
            <button className="keys-open" id="keys-open" onClick={() => setKeysOpen(true)}>
              <span className="quick step-preview" aria-hidden="true">{preview.filter(n => n > 0).map(n => <span key={n}>{'+' + n}</span>)}{setup.keys.map(k => <span key={k.label}>{k.label}</span>)}</span>
              <b>{tr('Anpassen', 'Adjust')}</b>
            </button>
          </div>}
          {!rank && keysOpen && <div className="field">
            <label>{tr('Schnelltasten', 'Quick keys')}</label>
            <div className="chips step-chips">
              {[...new Set([...STEP_CHOICES, ...setup.steps])].sort((x, y) => x - y).map(n => (
                <button key={n} className="chip" aria-pressed={setup.steps.includes(n)} onClick={() => toggleStep(n)}>{n}</button>
              ))}
            </div>
            <form className="add-row own-step" onSubmit={addOwn}>
              <input id="own-step" inputMode="numeric" pattern="[0-9]*" placeholder={tr('Eigener Wert', 'Own value')} aria-label={tr('Eigene Schnelltaste', 'Own quick key')}
                value={ownStep} onChange={e => setOwnStep(e.target.value.replace(/\D/g, '').slice(0, 4))} />
              <button type="submit" disabled={!ownStep || setup.steps.length >= MAX_STEPS}>{tr('Hinzufügen', 'Add')}</button>
            </form>
            <div className="quick step-preview" aria-hidden="true">
              {preview.map(n => <span key={n}>{n > 0 ? '+' + n : '−' + -n}</span>)}
            </div>
          </div>}
          {setup.kind === 'points' && kindEditable && <label className="switch-row">
            <input type="checkbox" id="zero-sum" checked={setup.zeroSum} onChange={e => a.updateSetup({ zeroSum: e.target.checked })} />
            <span className="t"><b>{tr('Nullsumme', 'Zero sum')}</b></span>
          </label>}
          {!rank && keysOpen && <div className="field">
            <label>{tr('Eigene Tasten', 'Own keys')}</label>
            {setup.keys.length > 0 && <div className="chips note-chips">
              {setup.keys.map(k => <button key={k.label} className="chip on" aria-label={tr(`${k.label} entfernen`, `Remove ${k.label}`)} onClick={() => a.updateSetup({ keys: setup.keys.filter(x => x !== k) })}>{k.label} ✕</button>)}
            </div>}
            {setup.keys.length < MAX_KEYS && <form className="key-add" onSubmit={addKey}>
              <input id="key-name" value={keyName} maxLength={10} autoComplete="off" placeholder={tr('Name', 'Name')} aria-label={tr('Name der Taste', 'Key name')} onChange={e => setKeyName(e.target.value)} />
              <div className="seg key-op">
                {([['add', '+'], ['set', '='], ['mul', '×']] as const).map(([op, l]) => <button type="button" key={op} aria-pressed={keyOp === op} onClick={() => setKeyOp(op)}>{l}</button>)}
              </div>
              <button type="button" className="key-sign" id="key-sign" aria-pressed={keyVal.startsWith('-')} aria-label={tr('Vorzeichen', 'Sign')} onClick={() => setKeyVal(v => (v.startsWith('-') ? v.slice(1) : '-' + v))}>±</button>
              <input id="key-value" value={keyVal} inputMode="numeric" placeholder={tr('Wert', 'Value')} aria-label={tr('Wert der Taste', 'Key value')} onChange={e => setKeyVal(e.target.value.replace(/[^0-9-]/g, '').slice(0, 5))} />
              <button type="submit" disabled={!keyName.trim() || keyVal === '' || keyVal === '-'}>{tr('Hinzufügen', 'Add')}</button>
            </form>}
          </div>}</>}
          {!rank && <div className="field">
            <label>{result ? tr('Zusatzfelder', 'Extra fields') : tr('Notizfelder', 'Note fields')}</label>
            {setup.notes.length > 0 && <div className="chips note-chips">
              {setup.notes.map(n => <button key={n} className="chip on" aria-label={tr(`${n} entfernen`, `Remove ${n}`)} onClick={() => a.updateSetup({ notes: setup.notes.filter(x => x !== n) })}>{n} ✕</button>)}
            </div>}
            <form className="add-row" onSubmit={addNote}>
              <input id="note-name" value={note} maxLength={18} autoComplete="off" placeholder={tr('Neues Feld', 'New field')} aria-label={tr('Neues Notizfeld', 'New note field')} onChange={e => setNote(e.target.value)} />
              <button type="submit" disabled={!note.trim() || setup.notes.length >= 4}>{tr('Hinzufügen', 'Add')}</button>
            </form>
          </div>}
          {setupTemplate && (
            <div className="field">
              <label>{tr('Aussehen', 'Look')}</label>
              <div className="motifs" id="look-motifs">
                {MOTIFS.map(m => <button key={m} className="motif" id={`motif-${m}`} aria-pressed={(look.motif ?? kindMotif) === m} aria-label={MOTIF_NAMES[m]} onClick={() => setLook({ motif: m })}
                  dangerouslySetInnerHTML={{ __html: motifIcon(m, look.color, setup.name || own?.name || '?') }} />)}
              </div>
              <div className="look-colors">
                {LOOK_COLORS.map(c => <button key={c} className="look-c" style={{ background: c }} aria-label={tr('Farbe', 'Color')} aria-pressed={look.color === c} onClick={() => setLook({ color: c })} />)}
              </div>
              <div className="chips">
                {LOOK_PATTERNS.map(p => <button key={p} className="chip" aria-pressed={!look.photo && look.pattern === p} onClick={() => setLook({ pattern: p, photo: null, photoSrc: null, photoCrop: null })}>{PATTERN_NAMES[p]}</button>)}
                <button className="chip" id="look-photo" aria-pressed={!!look.photo} onClick={() => file.current?.click()}>{tr('Eigenes Foto', 'Own photo')}</button>
                {look.photo && <button className="chip" id="look-crop" onClick={() => setCrop({ src: look.photoSrc ?? look.photo!, crop: look.photoCrop ?? CROP_CENTER })}>{tr('Ausschnitt', 'Crop')}</button>}
                <input ref={file} type="file" accept="image/*" hidden onChange={pickPhoto} />
                {crop && <PhotoCrop src={crop.src} crop={crop.crop} format="scene" onClose={() => setCrop(null)}
                  onDone={(photo, c) => { setLook({ photo, photoSrc: crop.src, photoCrop: c }); setCrop(null); }} />}
              </div>
            </div>
          )}
          {!setupTemplate && <label className="switch-row">
            <input type="checkbox" checked={setup.save} onChange={e => a.updateSetup({ save: e.target.checked })} />
            <span className="t"><b>{tr('Als Vorlage speichern', 'Save as template')}</b></span>
          </label>}
        </div>
    </GamePage>
  );
}
