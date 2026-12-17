/**
 * Nachrichten aus der Gesamttabelle einer Serie: was ein Abend (oder eine einzelne Partie) an der Tabelle
 * verändert. Gedacht für Gruppenrunden, in denen Zweikämpfe wenig aussagen: Wechsel an der Spitze,
 * Kletterer und Absteiger, wiederkehrende Platzierungen, Leute ohne Sieg, enge oder klare Abstände,
 * der Seriensieg. Reine Funktionen, keine Oberfläche.
 */
import { matchdays, resultOf, seriesPlaces, seriesTable, type HistGame, type SeriesOpts, type SeriesRow, type SeriesSort } from './stats';

export type SeriesNewsKind = 'champion' | 'takeover' | 'kickoff' | 'stays' | 'sharedTop' | 'tight' | 'runaway'
  | 'climb' | 'fall' | 'samePlace' | 'firstWin' | 'winless';

export interface SeriesNews {
  kind: SeriesNewsKind; weight: number;
  /** wer die Nachricht macht */
  who: string;
  /** zweite Person: abgelöster Spitzenreiter, Verfolger, Mitführender */
  other?: string;
  /** Zahl zur Nachricht: Platz, Plätze, Abstand, Partien, Siege, Abende */
  n: number;
  /** zweite Zahl: neuer Platz beim Klettern und Fallen, Platz bei wiederkehrender Platzierung */
  m?: number;
}

export interface SeriesNewsOpts {
  pts: number[]; sort: SeriesSort; opts?: SeriesOpts;
  /** Serie mit dieser Partie bzw. diesem Abend beendet: Seriensieg */
  ended?: boolean;
  /** Abschnitte der Serie (Spieltage), sonst Abende nach Datum */
  cuts?: string[];
}

const byTime = (list: HistGame[]) => [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
const isLast = (g: HistGame, id: string) => { const r = resultOf(g, id); const worst = Math.max(...g.results.map(x => x.place)); return !!r && worst > 1 && r.place === worst; };

/** Plätze je Person (ohne die unter der Mindestzahl an Partien) */
function placeMap(list: HistGame[], o: SeriesNewsOpts): { rows: SeriesRow[]; place: Record<string, number> } {
  const rows = seriesTable(list, o.pts, o.sort, o.opts), pl = seriesPlaces(rows, o.sort), place: Record<string, number> = {};
  rows.forEach((r, i) => { if (pl[i]) place[r.playerId] = pl[i]; });
  return { rows, place };
}
const leadersOf = (place: Record<string, number>) => Object.keys(place).filter(id => place[id] === 1);

/** Nachrichten, wenn `fresh` (Partien eines Abends oder eine Partie) zu `prev` (frühere Partien derselben Serie) hinzukommt */
export function seriesNews(prev: HistGame[], fresh: HistGame[], o: SeriesNewsOpts): SeriesNews[] {
  if (!fresh.length) return [];
  const all = byTime([...prev, ...fresh]), out: SeriesNews[] = [];
  const before = placeMap(prev, o), now = placeMap(all, o);
  const lead = leadersOf(now.place), lead0 = leadersOf(before.place);
  const playedNow = new Set(fresh.flatMap(g => g.results.map(r => r.playerId)));
  const row = (id: string) => now.rows.find(r => r.playerId === id)!;
  const enough = all.length >= 3;

  // Seriensieg: die Serie endet, einer steht allein oben
  if (o.ended && lead.length === 1) out.push({ kind: 'champion', weight: 20, who: lead[0], n: row(lead[0]).wins });

  // Spitze: Wechsel, Auftakt, Dauerführung, geteilt
  if (lead.length === 1 && !o.ended) {
    const L = lead[0];
    if (!prev.length) out.push({ kind: 'kickoff', weight: 5, who: L, n: 1 });
    else if (!lead0.includes(L)) out.push({ kind: 'takeover', weight: 12, who: L, other: lead0.length === 1 ? lead0[0] : undefined, n: 1 });
    else {
      // Wie viele Abende in Folge (bis jetzt) allein vorn
      const days = matchdays(all, o.cuts); let run = 0;
      for (let k = days.length; k > 0; k--) {
        const upto = days.slice(0, k).flatMap(d => d.games), l = leadersOf(placeMap(upto, o).place);
        if (l.length === 1 && l[0] === L) run++; else break;
      }
      if (run >= 3) out.push({ kind: 'stays', weight: 3 + Math.min(4, run / 2), who: L, n: run });
    }
  } else if (lead.length > 1 && enough && !o.ended) out.push({ kind: 'sharedTop', weight: 5, who: lead[0], other: lead[1], n: lead.length });

  // Abstand an der Spitze: Kopf an Kopf (Platzpunkte) oder klare Führung (Siege)
  if (lead.length === 1 && enough && !o.ended) {
    const L = lead[0], second = now.rows.filter(r => now.place[r.playerId] === 2);
    if (second.length === 1) {
      const gap = row(L).points - second[0].points;
      if (o.sort === 'points' && gap >= 0 && gap <= 1 && row(L).played >= 3) out.push({ kind: 'tight', weight: 4.5, who: L, other: second[0].playerId, n: gap });
    }
    const others = now.rows.filter(r => r.playerId !== L).map(r => r.wins), ahead = row(L).wins - Math.max(0, ...others);
    if (ahead >= 3 && all.length >= 6) out.push({ kind: 'runaway', weight: 3.5 + Math.min(3, ahead / 2), who: L, n: ahead });
  }

  // Kletterer und Absteiger (ab zwei Plätzen, wer heute dabei war)
  if (prev.length) {
    let up: SeriesNews | null = null, down: SeriesNews | null = null;
    for (const id of playedNow) {
      const p = before.place[id], q = now.place[id]; if (!p || !q) continue;
      const d = p - q;
      if (d >= 2 && q > 1 && (!up || d > up.n)) up = { kind: 'climb', weight: 5 + d, who: id, n: d, m: q };
      if (d <= -2 && (!down || -d > down.n)) down = { kind: 'fall', weight: 3 + -d, who: id, n: -d, m: q };
    }
    if (up) out.push(up);
    if (down && !(out.some(x => x.kind === 'takeover' && x.other === down!.who))) out.push(down);
  }

  // Wiederkehrende Platzierung: dreimal in Folge derselbe Platz, weder Sieg noch letzter Platz
  for (const id of playedNow) {
    const mine = all.filter(g => resultOf(g, id)).reverse();
    const p = resultOf(mine[0], id)!.place; if (p === 1 || isLast(mine[0], id)) continue;
    let run = 0; for (const g of mine) { if (resultOf(g, id)!.place !== p || isLast(g, id)) break; run++; }
    if (run >= 3 && fresh.some(g => resultOf(g, id)?.place === p)) out.push({ kind: 'samePlace', weight: 3.5 + Math.min(3, run - 2), who: id, n: run, m: p });
  }

  // Erster Sieg in der Serie, oder weiter ohne Sieg
  for (const id of playedNow) {
    const r = row(id), w0 = prev.filter(g => resultOf(g, id)?.place === 1).length, p0 = prev.filter(g => resultOf(g, id)).length;
    if (r.wins > 0 && w0 === 0 && p0 >= 3) out.push({ kind: 'firstWin', weight: 6, who: id, n: p0 + 1 });
    else if (r.wins === 0 && r.played >= 5) out.push({ kind: 'winless', weight: 3 + Math.min(3, r.played / 5), who: id, n: r.played });
  }
  return out.sort((a, b) => b.weight - a.weight);
}
