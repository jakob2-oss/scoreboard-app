import { plural, tr } from '../i18n';
import { useApp } from '../store';
import { matchTitle, type Bracket, type Match } from '../game/bracket';
import { nameList, playerOf } from './lookup';

/**
 * Erinnerung vor dem Zurücknehmen: welche Tische im Turnier wegfallen und wie viele Partien
 * das Turnier verlassen (sie bleiben im Verlauf).
 */
export function BracketLoss({ b, matches, games }: { b: Bracket; matches: Match[]; games: number }) {
  const { players } = useApp();
  const who = (m: Match) => (m.players.length === 2 ? m.players.map(id => playerOf(players, id).name).join(tr(' gegen ', ' vs. ')) : nameList(m.players.map(id => playerOf(players, id).name)));
  return (
    <div className="tn-loss" id="tn-loss">
      {matches.length > 0 && <>
        <div className="eyebrow">{tr('Fällt mit weg', 'Goes with it')}</div>
        <div className="list">
          {matches.map(m => <div key={m.id} className="row"><span className="t"><b>{matchTitle(b, m.id)}</b><small>{who(m)}</small></span></div>)}
        </div>
      </>}
      {games > 0 && <p className="tn-loss-games">{plural(games, 'Partie bleibt', 'Partien bleiben', 'game stays', 'games stay')}{tr(' im Verlauf, ohne Turnier.', ' in the history, outside the tournament.')}</p>}
    </div>
  );
}
