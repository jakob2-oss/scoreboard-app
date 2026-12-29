import { tr } from '../i18n';
import { act, useApp } from '../store';
import { gameDef } from '../game/games';
import { GamePage } from './GamePage';
import { GameRecords } from './Records';
import { FriendRanking } from '../sync/FriendRanking';
import { PastGames } from './GameList';
import { PlayOptions } from './EndPicker';
import type { End } from '../model/types';
import { GAME_ART } from './art';

/** Vorschlagswert für das Limit aus den bekannten Varianten des Spiels */
const limitOf = (opts: { end: End }[] | undefined, k: 'rounds' | 'target') => {
  const e = opts?.find(o => o.end.type === k)?.end;
  return e && 'value' in e ? e.value : undefined;
};

/** Spielseite eines festen Spiels: Szene, Regeln als Fließtext mit Beispiel, Optionen, Start */
export function GameInfo() {
  const { template, players, selected, favs } = useApp();
  const def = template && gameDef(template.key);
  if (!template || !def) return null;
  const art = GAME_ART[template.key];
  const a = act();
  const n = selected.filter(id => players.some(p => p.id === id)).length;
  const ready = n >= template.players.min && n <= template.players.max;
  return (
    <GamePage id="s-gamepage" scene={art.scene} icon={art.icon} tint={def.tint} title={template.name} onBack={() => a.goBack(a.goHome)} fav={{ on: favs.includes(template.key), toggle: () => a.toggleFav(template.key) }}
      dock={ready
        ? <><button className="secondary" onClick={() => a.toPlayers()}>{tr('Spieler', 'Players')}</button><button className="primary" id="quick-start" onClick={() => a.start()}>{tr(`Los mit ${n} Spielern`, `Start with ${n} players`)}</button></>
        : <button className="primary" id="to-players" onClick={() => a.toPlayers()}>{tr('Spieler wählen', 'Choose players')}</button>}>
      <div className="rule-card" style={{ ['--acc' as string]: def.acc }}>
        {def.points
          ? <ul className="rule-points">{[...def.points, ...(template.key === 'kniffel' && template.params?.xk ? [[tr('Kniffel-Bonus', 'Yahtzee Bonus'), tr('100 Punkte für jeden weiteren Kniffel', '100 for each extra Yahtzee')]] : [])].map(([k, t]) => <li key={k}><b>{k}</b><span>{t}</span></li>)}</ul>
          : <p dangerouslySetInnerHTML={{ __html: def.text }} />}
        {def.example && <div className="rule-ex">
          {def.example.map(([v, l]) => <div key={l} className="ex-t"><b>{v}</b><small>{l}</small></div>)}
        </div>}
      </div>
      <PlayOptions t={template} onEnd={e => a.setTemplateEnd(e)} onParam={(k, v) => a.setTemplateParam(k, v)}
        rounds={limitOf(def.endOptions, 'rounds')} points={limitOf(def.endOptions, 'target') ?? 100} />
      {template.scoring === 'lives' && template.params?.swim !== false && <div className="field">
        <label>{tr('Schwimmen darf', 'Who may swim')}</label>
        <div className="seg">
          <button id="swim-all" aria-pressed={!template.params?.swimFirst} onClick={() => a.setTemplateParam('swimFirst', undefined)}>{tr('Jeder', 'Everyone')}</button>
          <button id="swim-first" aria-pressed={!!template.params?.swimFirst} onClick={() => a.setTemplateParam('swimFirst', true)}>{tr('Nur der Erste', 'Only the first')}</button>
        </div>
      </div>}
      {template.params?.deal === 'schafkopf' && <div className="field">
        <label>{tr('Tarife', 'Rates')}</label>
        <div className="card ser-points">
          {(['Sauspiel', 'Solo'] as const).map((nm, i) => {
            const t = (template.params?.tarif as number[] | undefined) ?? [10, 50];
            const set = (d: number) => a.setTemplateParam('tarif', t.map((x, k) => (k === i ? Math.max(5, x + d) : x)));
            return (
              <div key={nm} className="pt-row">
                <span className="pt-place">{nm}</span>
                <button className="pt-btn" aria-label={tr(`${nm} weniger`, `${nm} less`)} onClick={() => set(-5)}>−</button>
                <b className="pt-val" id={`tarif-${i}`}>{t[i]}</b>
                <button className="pt-btn" aria-label={tr(`${nm} mehr`, `${nm} more`)} onClick={() => set(5)}>+</button>
              </div>
            );
          })}
        </div>
      </div>}
      {template.scoring === 'bids' && <label className="switch-row">
        <input type="checkbox" id="noeven-on" checked={!!template.params?.noEvenBids} onChange={e => a.setTemplateParam('noEvenBids', e.target.checked || undefined)} />
        <span className="t"><b>{tr('Ansagen dürfen nicht aufgehen', 'Bids must not add up to the tricks')}</b></span>
      </label>}
      {!!template.params?.skatCalc && <label className="switch-row">
        <input type="checkbox" id="seeger-on" checked={!!template.params?.seeger} onChange={e => a.setTemplateParam('seeger', e.target.checked || undefined)} />
        <span className="t"><b>Seeger-Fabian</b></span>
      </label>}
      {template.key === 'qwixx' && <div className="field qx-mode">
        <label>{tr('Eintragen', 'Scoring')}</label>
        <div className="seg">
          <button id="qx-full" aria-pressed={!!template.params?.full} onClick={() => a.setTemplateParam('full', true)}>{tr('Ganzer Zettel', 'Full sheet')}</button>
          <button id="qx-end" aria-pressed={!template.params?.full} onClick={() => a.setTemplateParam('full', undefined)}>{tr('Nur Endstand', 'Final score')}</button>
        </div>
      </div>}
      {template.key === 'kniffel' && <label className="switch-row">
        <input type="checkbox" id="xk-on" checked={!!template.params?.xk} onChange={e => a.setTemplateParam('xk', e.target.checked || undefined)} />
        <span className="t"><b>{tr('Kniffel-Bonus', 'Yahtzee Bonus')}</b></span>
      </label>}
      {template.params?.deal === 'doko' && <label className="switch-row">
        <input type="checkbox" id="bock-on" checked={!!template.params?.bock} onChange={e => a.setTemplateParam('bock', e.target.checked || undefined)} />
        <span className="t"><b>Bockrunden</b></span>
      </label>}
      <GameRecords tpl={template} />
      <FriendRanking gameKey={template.key} />
      <PastGames gameKey={template.key} />
      <div className="menu-list own-actions">
        <button id="customize" onClick={() => a.customizeGame(def.template)}>{tr('Als eigenes Spiel anpassen', 'Customize as your own game')}</button>
      </div>
    </GamePage>
  );
}
