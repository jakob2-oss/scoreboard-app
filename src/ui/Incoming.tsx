import { useState } from 'react';
import { act, useApp } from '../store';
import { plural, shown, tr } from '../i18n';
import { Avatar } from './Avatar';

/** Empfangene Partien oder Serie: Vorschau, Spieler zuordnen, übernehmen */
export function Incoming() {
  const { incoming, players } = useApp();
  const [match, setMatch] = useState<Record<string, string | null>>(() => Object.fromEntries((incoming?.plan.players ?? []).map(g => [g.remote.id, g.match])));
  if (!incoming) return null;
  const { plan } = incoming;
  const mine = players.filter(p => !p.deletedAt);
  const pick = (id: string, to: string | null) => setMatch(m => {
    // ein eigener Spieler steht nur für einen Menschen aus dem Paket
    const next = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, to && v === to ? null : v]));
    return { ...next, [id]: to };
  });
  const what = plan.eventNew ? (plan.fresh === plan.games ? tr(`Neue Serie mit ${plural(plan.games, 'Partie', 'Partien', 'game', 'games')}`, `New series with ${plural(plan.games, 'game', 'games', 'game', 'games')}`)
      : plan.fresh === 0 ? tr(`Neue Serie, alle ${plan.games} Partien schon da`, `New series, all ${plan.games} games already here`)
        : tr(`Neue Serie mit ${plan.games} Partien, davon ${plan.fresh} neu`, `New series with ${plan.games} games, ${plan.fresh} of them new`))
    : plan.fresh === 0 ? (plan.changed ? plural(plan.changed, 'Partie geändert', 'Partien geändert', 'game changed', 'games changed') : tr('Nichts Neues dabei', 'Nothing new'))
    : plan.fresh === plan.games ? plural(plan.games, 'neue Partie', 'neue Partien', 'new game', 'new games')
      : tr(`${plan.games} Partien, davon ${plan.fresh} neu`, `${plan.games} games, ${plan.fresh} of them new`);
  return (
    <>
      <div className="scrim" onClick={() => act().dropIncoming()} />
      <div className="bsheet" id="incoming" role="dialog" aria-label={plan.title}>
        <div className="grab" />
        <div className="sheet-body">
          <div className="eyebrow">{plan.isEvent ? tr('Serie', 'Series') : tr('Partie', 'Game')}</div>
          <h3 id="in-title">{plan.isEvent ? plan.title : shown(plan.title)}</h3>
          <p className="in-what" id="in-what">{what}</p>
          <div className="group"><div className="eyebrow">{tr('Spieler', 'Players')}</div>
            <div className="list">
              {plan.players.map(g => (
                <label key={g.remote.id} className="row in-row">
                  <Avatar p={g.remote} />
                  <span className="t"><b>{g.remote.name}</b></span>
                  <select className="in-pick" aria-label={g.remote.name} value={match[g.remote.id] ?? ''} onChange={e => pick(g.remote.id, e.target.value || null)}>
                    <option value="">{tr('Neu anlegen', 'Add new')}</option>
                    {mine.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>
          <div className="pad-actions in-acts">
            <button className="secondary" id="in-drop" onClick={() => act().dropIncoming()}>{tr('Verwerfen', 'Discard')}</button>
            <button className="primary" id="in-take" onClick={() => act().acceptIncoming(match)}>{tr('Übernehmen', 'Add')}</button>
          </div>
        </div>
      </div>
    </>
  );
}
