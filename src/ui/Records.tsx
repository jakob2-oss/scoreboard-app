import { useState } from 'react';
import { LOCALE, tr } from '../i18n';
import { useApp } from '../store';
import { gameRecordTop, gameRecords, type GameRecord, type HistGame, type RecordEntry } from '../game/stats';
import { Avatar } from './Avatar';
import { GameDetail } from './History';
import type { Template } from '../model/types';
import { AWARD_ART } from './awardArt';
import { dateShort, nameList, playerOf } from './lookup';

/** Wie Rekorde für ein Spiel gezählt werden: Punkte nur, wenn es Punkte gibt (nicht Leben, Deckel oder Platz) */
export const recordOpts = (t: Pick<Template, 'win' | 'scoring' | 'params' | 'end'>) => ({
  win: t.win, points: t.scoring !== 'lives' && t.scoring !== 'tokens' && t.params?.unit !== 'Platz', zeroWins: !!t.params?.zeroWins, fixedRounds: t.end?.type === 'rounds'
});

/** Karten mit Abbildung, Titel, Zahl und Name (wie die Auszeichnungen der Serien).
 *  Mit Ranglisten: antippen zeigt darunter die ersten fünf, eine Zeile öffnet die Partie. */
export function RecordCards({ list, fresh, tops, games }: { list: GameRecord[]; fresh?: boolean; tops?: Partial<Record<GameRecord['key'], RecordEntry[]>>; games?: HistGame[] }) {
  const { players } = useApp();
  const [open, setOpen] = useState<GameRecord['key'] | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const names = (ids: string[]) => nameList(ids.map(id => playerOf(players, id).name));
  const rec = list.find(x => x.key === open), rows = open ? tops?.[open] ?? [] : [];
  const game = shown ? games?.find(g => g.id === shown) : undefined;
  return (
    <>
      <div className="ser-awards">
        {list.map(x => {
          const body = <>
            <span className="award-ill" dangerouslySetInnerHTML={{ __html: AWARD_ART[x.key] }} />
            <small>{fresh ? tr('Neuer Rekord', 'New record') : x.label}</small>
            <b>{x.n.toLocaleString(LOCALE)}<em>{x.unit}</em></b>
            <span className="award-who">{fresh ? x.label : names(x.who)}</span>
          </>;
          const can = !fresh && (tops?.[x.key]?.length ?? 0) > 1;
          return can
            ? <button key={x.key} className={'award a-' + x.key + (open === x.key ? ' on' : '')} data-record={x.key} aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>{body}</button>
            : <div key={x.key} className={'award a-' + x.key + (fresh ? ' fresh' : '')}>{body}</div>;
        })}
      </div>
      {rec && rows.length > 1 && <div className="list award-top" id="record-top" key={rec.key}>
        {rows.map((r, i) => { const place = rows.findIndex(o => o.n === r.n) + 1; return (
          <button key={r.gameId + i} className="row award-rank" onClick={() => setShown(r.gameId)}>
            <span className="award-place">{place}.</span>
            <Avatar p={playerOf(players, r.who[0])} />
            <span className="t"><b>{names(r.who)}</b><small>{dateShort(r.at)}</small></span>
            <span className="award-n">{r.n.toLocaleString(LOCALE)}{rec.unit && <em> {rec.unit}</em>}</span>
          </button>
        ); })}
      </div>}
      {game && <GameDetail h={game} onClose={() => setShown(null)} />}
    </>
  );
}

/** Rekorde eines Spiels auf seiner Seite; erst, wenn es Partien gibt */
export function GameRecords({ tpl }: { tpl: Template }) {
  const { history } = useApp();
  const games: HistGame[] = history.filter(h => h.key === tpl.key);
  const opts = recordOpts(tpl);
  const list = games.length ? gameRecords(games, opts) : [];
  if (!list.length) return null;
  return <div className="group records"><div className="eyebrow">{tr('Rekorde', 'Records')}</div><RecordCards list={list} tops={gameRecordTop(games, opts)} games={games} /></div>;
}
