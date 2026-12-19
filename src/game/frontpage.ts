/**
 * Titelseite nach einem Spieleabend: Schlagzeile, Kurzmeldungen, Tabelle und Poster-Zeilen.
 * Ein Abend sind alle Partien eines Tages; was bis 6 Uhr früh endet, zählt zum Vortag.
 * Reine Funktionen, keine Oberfläche. Der Ton folgt der Frech-Stufe.
 */
import { isEn, ordinal } from '../i18n';
import type { QuipLevel } from '../lib/modes';
import { isDuel, newsWeight, rivalNews, type RivalNews } from './rivals';
import { DEFAULT_POINTS, dayStar, eventsOf, inEvent, matchdays, performance, resultOf, seriesOpts, seriesPlaces, seriesTable, tableMoves, type HistGame, type SeriesRow, type SeriesSort } from './stats';
import { seriesNews, type SeriesNews, type SeriesNewsKind } from './seriesNews';
import { mostlyByHand, type League } from './league';

const pad = (n: number) => String(n).padStart(2, '0');
/** Tag des Abends (Ortszeit), Partien bis 6 Uhr früh gehören zum Vortag */
export function eveningOf(iso: string): string {
  const d = new Date(Date.parse(iso) - 6 * 36e5);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface Evening { day: string; games: HistGame[] }
/** Alle Abende in zeitlicher Reihenfolge */
export function evenings(list: HistGame[]): Evening[] {
  const map = new Map<string, HistGame[]>();
  for (const g of [...list].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))) {
    const d = eveningOf(g.finishedAt); map.set(d, [...(map.get(d) ?? []), g]);
  }
  return [...map.entries()].map(([day, games]) => ({ day, games }));
}

// ---------------------------------------------------------------- Wörter

const NUM = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const ORD = ['', 'ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten', 'siebten', 'achten', 'neunten', 'zehnten', 'elften', 'zwölften'];
/** „vier“, ab 13 als Ziffer; vor einem Hauptwort „ein“ bzw. „eine“ für die Eins */
export const numWord = (n: number, one = 'eins') => (n === 1 ? one : n < NUM.length ? NUM[n] : String(n));
export const ordWord = (n: number) => (n < ORD.length ? ORD[n] : `${n}.`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Genitiv eines Namens: „Bens“, „Max’“ */
export const gen = (name: string) => (/[sßxz]$/i.test(name) ? name + '’' : name + 's');
const plural = (n: number, one: string, many: string, art = 'ein') => `${numWord(n, art)} ${n === 1 ? one : many}`;
/** Englisch: Zahlwörter, Ordnungszahlen, Genitiv; E wählt die Fassung der Sprache */
const NUM_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORD_EN = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const numE = (n: number) => (n < NUM_EN.length ? NUM_EN[n] : String(n));
const ordE = (n: number) => (n < ORD_EN.length ? ORD_EN[n] : ordinal(n));
/** Punkte mit echtem Minuszeichen */
const fmtPts = (n: number) => (n < 0 ? '−' + Math.abs(n) : String(n));
const genE = (name: string) => (/s$/i.test(name) ? name + '’' : name + '’s');
const pluralE = (n: number, one: string, many: string) => `${numE(n)} ${n === 1 ? one : many}`;
const E = <A,>(de: A, en: A): A => (isEn ? en : de);

// ---------------------------------------------------------------- Geschichten

export type StoryKind = RivalNews['kind'] | SeriesNewsKind | 'sweep' | 'lastStreak' | 'drought' | 'nightStreak' | 'star'
  | 'premiere' | 'debut' | 'firstWin' | 'hattrick' | 'everyone' | 'close' | 'blowout' | 'marathon' | 'variety' | 'night' | 'redLamp' | 'tie' | 'double'
  | 'gameRecord' | 'personalBest' | 'gameResult';
export interface Story {
  kind: StoryKind; weight: number;
  /** Rubrik über der Schlagzeile */
  kicker: string;
  /** Schlagzeile; *so* markierte Wörter werden hervorgehoben */
  headline: string;
  /** Kurzmeldung: Titel und ein Satz */
  title: string; text: string;
  /** Poster: drei bis vier kurze Zeilen in Großbuchstaben */
  poster: string[];
  /** Wer die Geschichte macht */
  who: string;
}

/** Text je Frech-Stufe, gern mit mehreren Varianten */
type T = Record<QuipLevel, string | string[]>;
const hash = (x: string) => [...x].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Variante stabil aus dem seed (Abend und Geschichte), damit dieselbe Titelseite gleich bleibt */
const pick = (t: T, level: QuipLevel, seed = '', rot = 0) => { const v = t[level]; return Array.isArray(v) ? v[(hash(seed) + rot) % v.length] : v; };

export function rivalStory(n: RivalNews, nm: (id: string) => string, level: QuipLevel, rot = 0): Story {
  const W = nm(n.who), O = nm(n.other), a = n.after.a === n.who ? n.after.winsA : n.after.winsB, b = n.after.a === n.who ? n.after.winsB : n.after.winsA;
  const score = E(`${a} zu ${b}`, `${a} to ${b}`), sd = n.kind + W + O; // Namen statt IDs: auf jedem Gerät dieselbe Fassung
  const s = (kicker: string, headline: T, title: string, text: string, poster: string[]): Story =>
    ({ kind: n.kind, weight: newsWeight(n), kicker, headline: pick(headline, level, sd, rot), title, text, poster, who: n.who });
  switch (n.kind) {
    case 'streak': return s(E('Dauerduell', 'Rivalry'), E({
      brav: [`${W} gewinnt zum *${ordWord(n.n)}* Mal in Folge gegen ${O}`, `${W} bleibt gegen ${O} ungeschlagen, *${numWord(n.n)}* Siege in Serie`],
      frech: [`${W} schlägt ${O} zum *${ordWord(n.n)}* Mal in Folge`, `${O} sucht noch das Rezept gegen ${W}. *${cap(numWord(n.n))}* Pleiten in Serie`, `${W} gegen ${O}: Es wird *langsam peinlich*`],
      atzig: [`${W} schlägt ${O}. *Wieder.*`, `${W}. ${O}. Das *alte Lied.*`, `*${n.n}* in Folge. ${W} gegen ${O}.`]
    }, {
      brav: [`${W} beats ${O} for the *${ordE(n.n)}* time in a row`, `${W} stays unbeaten against ${O}, *${numE(n.n)}* wins in a row`],
      frech: [`${W} beats ${O} for the *${ordE(n.n)}* straight time`, `${O} still has no answer to ${W}. *${cap(numE(n.n))}* losses in a row`, `${W} vs ${O}: this is getting *embarrassing*`],
      atzig: [`${W} beats ${O}. *Again.*`, `${W}. ${O}. The *same old story.*`, `*${n.n}* in a row. ${W} over ${O}.`]
    }), E('Dauerduell', 'Rivalry'), E(`${W} schlägt ${O} zum ${ordWord(n.n)} Mal in Folge.`, `${W} beats ${O} for the ${ordE(n.n)} time in a row.`), E([W, 'SCHON', 'WIEDER.'], [W, 'DID IT', 'AGAIN.']));
    case 'revenge': return s(E('Revanche', 'Revenge'), E({
      brav: [`${W} beendet ${gen(O)} Siegesserie`, `Endlich: ${W} schlägt ${O} *wieder*`],
      frech: [`Revanche! ${W} stoppt ${O} nach *${numWord(n.n)}* Niederlagen`, `${O} verliert gegen ${W}. Die Serie ist *Geschichte*`, `Schluss mit lustig für ${O}: ${W} *gewinnt*`],
      atzig: [`${W} dreht das Duell. ${O} *staunt.*`, `Und plötzlich gewinnt *${W}.*`, `${gen(O)} Serie ist *vorbei.*`]
    }, {
      brav: [`${W} ends ${genE(O)} winning streak`, `At last: ${W} beats ${O} *again*`],
      frech: [`Revenge! ${W} stops ${O} after *${numE(n.n)}* defeats`, `${O} loses to ${W}. The streak is *history*`, `The party is over for ${O}: ${W} *wins*`],
      atzig: [`${W} turns the tables. ${O} *stunned.*`, `And suddenly *${W}* wins.`, `${genE(O)} streak is *over.*`]
    }), E('Revanche', 'Revenge'), E(`${W} beendet ${gen(O)} Serie von ${numWord(n.n)} Siegen.`, `${W} ends ${genE(O)} run of ${numE(n.n)} wins.`), E(['REVANCHE', 'FÜR', `${W}.`], ['REVENGE', 'FOR', `${W}.`]));
    case 'lead': return s(E('Machtwechsel', 'Power shift'), E({
      brav: [`${W} übernimmt im Duell mit ${O} die *Führung*`, `${W} liegt gegen ${O} jetzt *vorn*`],
      frech: [`Machtwechsel: ${W} zieht an ${O} *vorbei*`, `${O} muss ${W} jetzt *hinterherschauen*`],
      atzig: [`${W} *vorn.* ${O} dahinter.`, `${W} zieht vorbei. *Einfach so.*`]
    }, {
      brav: [`${W} takes the *lead* against ${O}`, `${W} is now *ahead* of ${O}`],
      frech: [`Power shift: ${W} overtakes ${O}`, `${O} is now looking at ${genE(W)} *back*`],
      atzig: [`${W} *ahead.* ${O} behind.`, `${W} goes past. *Just like that.*`]
    }), E('Machtwechsel', 'Power shift'), E(`${W} führt im Duell mit ${O} jetzt ${score}.`, `${W} now leads ${O} ${score}.`), E([W, 'ZIEHT', 'VORBEI.'], [W, 'TAKES', 'THE LEAD.']));
    case 'level': return s(E('Ausgleich', 'All square'), E({
      brav: [`${W} gleicht im Duell mit ${O} *aus*`, `Wieder *Gleichstand* zwischen ${W} und ${O}`],
      frech: [`Ausgleich! ${W} holt ${O} *ein*`, `${O} hat sich zu früh gefreut. *${score}*`],
      atzig: [`${W} und ${O}. *${score}.* Alles offen.`, `Patt. ${W} gegen ${O}, *${score}.*`]
    }, {
      brav: [`${W} draws level with ${O}`, `*All square* again between ${W} and ${O}`],
      frech: [`Equalizer! ${W} catches *up* with ${O}`, `${O} celebrated too soon. *${score}*`],
      atzig: [`${W} and ${O}. *${score}.* Wide open.`, `Stalemate. ${W} vs ${O}, *${score}.*`]
    }), E('Ausgleich', 'All square'), E(`${W} und ${O} stehen jetzt ${score}.`, `${W} and ${O} now stand at ${score}.`), E([`${a} ZU ${b}.`, 'ALLES', 'OFFEN.'], [`${a} TO ${b}.`, 'WIDE', 'OPEN.']));
    case 'milestone': return s(E('Jubiläum', 'Milestone'), E({
      brav: `${W} und ${O} spielen zum *${n.n}.* Mal gegeneinander`,
      frech: `${W} gegen ${O}, zum *${n.n}.* Mal. Kein Ende in Sicht`,
      atzig: `${W} gegen ${O}. Zum *${n.n}.* Mal.`
    }, {
      brav: `${W} and ${O} meet for the *${ordinal(n.n)}* time`,
      frech: `${W} vs ${O}, round *${n.n}*. No end in sight`,
      atzig: `${W} vs ${O}. Number *${n.n}.*`
    }), E('Jubiläum', 'Milestone'), E(`${n.n}. Duell, ${W} liegt ${score} ${a >= b ? 'vorn' : 'zurück'}.`, `Duel number ${n.n}, ${W} is ${a >= b ? 'ahead' : 'behind'} ${score}.`), E(['DUELL', `NR. ${n.n}.`], ['DUEL', `NO. ${n.n}.`]));
    default: return s(E('Duell', 'Duel'), E({
      brav: [`${W} gewinnt das Duell gegen ${O}`, `${W} hat gegen ${O} die *Nase vorn*`],
      frech: [`${W} schlägt ${O}, *mal wieder*`, `${O} gegen ${W}: Es bleibt *schwierig*`],
      atzig: [`${W} gegen ${O}. *${score}.*`, `${W} vor ${O}. *Wie so oft.*`]
    }, {
      brav: [`${W} wins the duel against ${O}`, `${W} has the *edge* over ${O}`],
      frech: [`${W} beats ${O}, *once again*`, `${O} vs ${W}: still *tough going*`],
      atzig: [`${W} vs ${O}. *${score}.*`, `${W} ahead of ${O}. *As usual.*`]
    }), E('Duell', 'Duel'), E(`${W} gegen ${O} steht jetzt ${score}.`, `${W} vs ${O} now stands at ${score}.`), E([W, 'GEGEN', `${O}.`], [W, 'VERSUS', `${O}.`]));
  }
}

/** Geschichte aus der Gesamttabelle einer Serie; Wortlaut je Frech-Stufe, Fassung wechselt mit rot */
export function seriesStory(n: SeriesNews, nm: (id: string) => string, level: QuipLevel, rot = 0): Story {
  const W = nm(n.who), O = n.other ? nm(n.other) : '', m = n.m ?? 0, sd = 'S' + n.kind + W;
  const s = (kicker: string, headline: T, title: string, text: string, poster: string[]): Story =>
    ({ kind: n.kind, weight: n.weight, kicker, headline: pick(headline, level, sd, rot), title, text, poster, who: n.who });
  switch (n.kind) {
    case 'champion': return s(E('Seriensieg', 'Series win'), E({
      brav: [`${W} gewinnt die *Serie*`, `Der Seriensieg geht an *${W}*`],
      frech: [`${W} gewinnt die Serie. *Gefeiert wird bis morgen früh*`, `Die Serie gehört *${W}*. Die anderen klatschen tapfer`],
      atzig: [`Serie vorbei. *${W}.*`, `${W} nimmt die *Serie* mit nach Hause.`]
    }, {
      brav: [`${W} wins the *series*`, `The series goes to *${W}*`],
      frech: [`${W} wins the series. *The party goes on till dawn*`, `The series belongs to *${W}*. The others clap bravely`],
      atzig: [`Series over. *${W}.*`, `${W} takes the *series* home.`]
    }), E('Seriensieg', 'Series win'), E(`${W} gewinnt die Serie mit ${n.n === 1 ? 'einem Sieg' : `${numWord(n.n)} Siegen`}.`, `${W} wins the series with ${pluralE(n.n, 'win', 'wins')}.`), E([W, 'HOLT', 'DIE', 'SERIE.'], [W, 'TAKES', 'THE', 'SERIES.']));
    case 'takeover': return s(E('Tabelle', 'Standings'), E({
      brav: [`${W} übernimmt die *Tabellenspitze*`, `${W} ist neu an der *Spitze*`],
      frech: O ? [`${W} stößt ${O} vom *Thron*`, `Neu an der Spitze: *${W}.* ${O} schaut zu`] : [`${W} stürmt an die *Spitze*`, `Neu an der Spitze: *${W}*`],
      atzig: [`${W}. *Ganz oben.*`, `${W} vorn. *Ab jetzt.*`]
    }, {
      brav: [`${W} goes *top of the table*`, `${W} is the new *leader*`],
      frech: O ? [`${W} knocks ${O} off the *throne*`, `New leader: *${W}.* ${O} looks on`] : [`${W} storms to the *top*`, `New leader: *${W}*`],
      atzig: [`${W}. *On top.*`, `${W} ahead. *From now on.*`]
    }), E('Tabellenspitze', 'Top of the table'), O ? E(`${W} löst ${O} an der Spitze ab.`, `${W} takes over the lead from ${O}.`) : E(`${W} führt die Tabelle jetzt an.`, `${W} now leads the table.`), E([W, 'GANZ', 'OBEN.'], [W, 'ON', 'TOP.']));
    case 'kickoff': return s(E('Auftakt', 'Kickoff'), E({
      brav: [`${W} führt nach dem *Auftakt*`], frech: [`Auftakt nach Maß für *${W}*`], atzig: [`Auftakt. *${W} vorn.*`]
    }, {
      brav: [`${W} leads after the *opener*`], frech: [`A dream start for *${W}*`], atzig: [`Opener. *${W} ahead.*`]
    }), E('Auftakt', 'Kickoff'), E(`${W} führt die Tabelle zum Auftakt an.`, `${W} leads the table after the opener.`), E([W, 'VORN.'], [W, 'AHEAD.']));
    case 'stays': return s(E('Spitzenreiter', 'Leader'), E({
      brav: [`${W} bleibt *vorn*`, `${W} verteidigt die *Spitze*`],
      frech: [`${W} bleibt oben. Die anderen *suchen noch den Weg*`, `Wer stoppt *${W}*?`],
      atzig: [`${W}. *Immer noch oben.*`]
    }, {
      brav: [`${W} stays *on top*`, `${W} defends the *lead*`],
      frech: [`${W} stays on top. The others are *still looking for the way*`, `Who will stop *${W}*?`],
      atzig: [`${W}. *Still on top.*`]
    }), E('Spitzenreiter', 'Leader'), E(`${W} führt die Tabelle zum ${ordWord(n.n)} Mal in Folge an.`, `${W} leads the table for the ${ordE(n.n)} time in a row.`), E([W, 'BLEIBT', 'OBEN.'], [W, 'STAYS', 'ON TOP.']));
    case 'sharedTop': return s(E('Gleichstand', 'All square'), E({
      brav: [`${W} und ${O} teilen sich die *Spitze*`], frech: [`Oben wird es *eng*: ${W} und ${O} gleichauf`], atzig: [`${W}. ${O}. *Gleichauf.*`]
    }, {
      brav: [`${W} and ${O} share the *top spot*`], frech: [`It is getting *tight* at the top: ${W} and ${O} level`], atzig: [`${W}. ${O}. *Level.*`]
    }), E('Gleichstand', 'All square'), n.n === 2 ? E(`${W} und ${O} stehen gemeinsam vorn.`, `${W} and ${O} are level at the top.`) : E(`${cap(numWord(n.n))} teilen sich Platz eins.`, `${cap(numE(n.n))} share first place.`), E(['OBEN', 'WIRD', 'ES', 'ENG.'], ['TIGHT', 'AT THE', 'TOP.']));
    case 'tight': return s(E('Kopf an Kopf', 'Neck and neck'), E({
      brav: [`Nur *ein Punkt* zwischen ${W} und ${O}`], frech: [`${O} sitzt ${W} *im Nacken*`], atzig: [`Ein Punkt. *${W} vor ${O}.*`]
    }, {
      brav: [`Just *one point* between ${W} and ${O}`], frech: [`${O} is breathing down ${genE(W)} *neck*`], atzig: [`One point. *${W} ahead of ${O}.*`]
    }), E('Kopf an Kopf', 'Neck and neck'), E(`${W} führt mit einem Punkt vor ${O}.`, `${W} leads ${O} by one point.`), E(['EIN', 'PUNKT.'], ['ONE', 'POINT.']));
    case 'runaway': return s(E('Vorsprung', 'Runaway'), E({
      brav: [`${W} zieht *davon*`], frech: [`${W} ist *auf und davon*`, `Die anderen sehen nur noch ${gen(W)} *Rücklichter*`], atzig: [`${W}. *Weit vorn.*`]
    }, {
      brav: [`${W} pulls *away*`], frech: [`${W} is *long gone*`, `The others only see ${genE(W)} *tail lights*`], atzig: [`${W}. *Way ahead.*`]
    }), E('Vorsprung', 'Runaway'), E(`${W} hat ${plural(n.n, 'Sieg', 'Siege')} mehr als alle anderen.`, `${W} has ${pluralE(n.n, 'win', 'wins')} more than anyone else.`), E([W, 'ZIEHT', 'DAVON.'], [W, 'PULLS', 'AWAY.']));
    case 'climb': return s(E('Aufsteiger', 'Climber'), E({
      brav: [`${W} klettert auf *Platz ${m}*`], frech: [`${W} springt *${numWord(n.n)} Plätze* nach oben`, `Aufwärts: ${W} jetzt auf *Platz ${m}*`], atzig: [`${W}. *${n.n} Plätze rauf.*`]
    }, {
      brav: [`${W} climbs to *${ordinal(m)} place*`], frech: [`${W} jumps *${numE(n.n)} places*`, `Going up: ${W} now *${ordinal(m)}*`], atzig: [`${W}. *${n.n} places up.*`]
    }), E('Aufsteiger', 'Climber'), E(`${W} klettert um ${numWord(n.n)} Plätze auf Platz ${m}.`, `${W} climbs ${numE(n.n)} places to ${ordinal(m)}.`), E([W, 'KLETTERT.'], [W, 'CLIMBS.']));
    case 'fall': return s(E('Absturz', 'Slide'), E({
      brav: [`${W} rutscht auf *Platz ${m}*`], frech: [`${W} geht in der Tabelle *baden*`, `Freier Fall für ${W}: *Platz ${m}*`], atzig: [`${W}. *${n.n} Plätze runter.*`]
    }, {
      brav: [`${W} slips to *${ordinal(m)} place*`], frech: [`${W} takes a *dive* in the table`, `Free fall for ${W}: *${ordinal(m)}*`], atzig: [`${W}. *${n.n} places down.*`]
    }), E('Absturz', 'Slide'), E(`${W} rutscht um ${numWord(n.n)} Plätze auf Platz ${m}.`, `${W} drops ${numE(n.n)} places to ${ordinal(m)}.`), E([W, 'FÄLLT.'], [W, 'FALLS.']));
    case 'samePlace': return s(E('Stammplatz', 'Usual spot'), E({
      brav: [`${W} landet zum *${ordWord(n.n)}* Mal in Folge auf Platz ${m}`], frech: [`${W} hat *Platz ${m}* gepachtet`, `Platz ${m}, schon wieder: *${W}*`], atzig: [`${W}. Platz ${m}. *Wie immer.*`]
    }, {
      brav: [`${W} finishes *${ordinal(m)}* for the ${ordE(n.n)} time in a row`], frech: [`${W} has a *lease* on ${ordinal(m)} place`, `${ordinal(m)} again: *${W}*`], atzig: [`${W}. ${ordinal(m)}. *As always.*`]
    }), E('Stammplatz', 'Usual spot'), E(`${W} landet zum ${ordWord(n.n)} Mal in Folge auf Platz ${numWord(m)}.`, `${W} finishes ${ordinal(m)} for the ${ordE(n.n)} time in a row.`), E(['PLATZ', `${m}.`, 'WIE', 'IMMER.'], [ordinal(m).toUpperCase(), 'AS', 'ALWAYS.']));
    case 'firstWin': return s(E('Endlich', 'At last'), E({
      brav: [`${W} gewinnt zum *ersten Mal* in dieser Serie`], frech: [`${W} gewinnt endlich. *Im ${ordWord(n.n)} Anlauf*`], atzig: [`${W}. *Endlich.*`]
    }, {
      brav: [`${W} wins for the *first time* in this series`], frech: [`${W} finally wins. *At the ${ordE(n.n)} attempt*`], atzig: [`${W}. *At last.*`]
    }), E('Erster Seriensieg', 'First win'), E(`${W} gewinnt im ${ordWord(n.n)} Anlauf zum ersten Mal in der Serie.`, `${W} wins for the first time in the series, at the ${ordE(n.n)} attempt.`), E(['ENDLICH', `${W}.`], ['AT LAST', `${W}.`]));
    default: return s(E('Warten', 'Waiting'), E({
      brav: [`${W} wartet noch auf den *ersten Sieg*`], frech: [`${W} sammelt Erfahrung. *Siege kommen später*`, `${n.n} Partien, *kein Sieg*: ${W}`], atzig: [`${W}. *Noch kein Sieg.*`]
    }, {
      brav: [`${W} is still waiting for the *first win*`], frech: [`${W} is gathering experience. *Wins come later*`, `${n.n} games, *no wins*: ${W}`], atzig: [`${W}. *No win yet.*`]
    }), E('Ohne Sieg', 'No win yet'), E(`${W} ist nach ${n.n} Partien noch ohne Sieg in der Serie.`, `${W} has played ${n.n} games in the series without a win.`), E([W, 'WARTET.'], [W, 'WAITS.']));
  }
}

/** Letzter Platz: schlechteste Platzierung einer Partie mit mindestens zwei Plätzen */
const isLast = (g: HistGame, id: string) => { const r = resultOf(g, id); const worst = Math.max(...g.results.map(x => x.place)); return !!r && worst > 1 && r.place === worst; };
/** Wie oft hintereinander (rückwärts ab dem Ende) ein Spieler in seinen Partien `test` erfüllt */
function runFromEnd(list: HistGame[], id: string, test: (g: HistGame) => boolean): number {
  let n = 0;
  for (const g of [...list].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))) { if (!resultOf(g, id)) continue; if (!test(g)) break; n++; }
  return n;
}

export interface LigaInfo { eventId: string; name: string; matchday: number; sort: SeriesSort; plan: boolean; rows: SeriesRow[]; places: number[]; moves: Record<string, number | 'neu'>; star: string | null }
export interface FrontPage {
  day: string; number: number;
  games: number; kinds: number;
  lead: Story; briefs: Story[];
  star: { id: string; wins: number } ;
  laterne: string | null;
  /** Bildunterschrift zum Foto des Siegers */
  caption: string;
  /** Zusammenfassung in einem Satz (Poster) */
  summary: string;
  /** Wertung des Abends (Siege, Platzpunkte) */
  table: SeriesRow[];
  /** Duell des Abends: häufigstes Paar in Zweier-Partien heute, wenn die den Abend prägen */
  duel: { a: string; b: string; winsA: number; winsB: number } | null;
  liga: LigaInfo | null;
  variant: 'zeitung' | 'sport' | 'poster';
}

export interface FrontOpts { level: QuipLevel; names: Record<string, string>; events?: { id: string; name: string; kind?: string; points?: number[]; cuts?: string[]; league?: League | null; endedAt?: string | null; minGames?: number | null; bestOf?: number | null }[];
  /** intern: ohne Blick auf den Vorabend */
  inner?: boolean }

/** Titelseite eines Abends; `all` ist der ganze Verlauf (für Rivalitäten und Serien), `day` der Abend (eveningOf) */
export function frontPage(all: HistGame[], day: string, o: FrontOpts): FrontPage | null {
  const evs = evenings(all), idx = evs.findIndex(e => e.day === day); if (idx < 0) return null;
  const tonight = evs[idx].games, ids = new Set(tonight.map(g => g.id));
  // Fassung aus dem Tag, nicht aus der Zahl der Abende auf diesem Gerät: gemeinsame Abende lesen sich überall gleich
  const rot = hash(day);
  const start = tonight[0].finishedAt;
  const before = all.filter(g => g.finishedAt < start && !ids.has(g.id)), upto = [...before, ...tonight];
  const nm = (id: string) => o.names[id] ?? '?', L = o.level;
  const table = seriesTable(tonight, DEFAULT_POINTS, 'points');
  const top = [...table].sort((a, b) => b.wins - a.wins || b.points - a.points || b.perf - a.perf)[0];
  const star = { id: top.playerId, wins: top.wins }, S = nm(star.id);
  const players = table.map(r => r.playerId);
  // Erster Abend dieser Runde: niemand vom Tisch hat vorher gespielt (nicht: der erste Abend auf diesem Gerät)
  const first = !before.some(g => g.results.some(r => players.includes(r.playerId)));
  const low = players.length > 1 ? [...players].sort((a, b) => performance(tonight, a).score - performance(tonight, b).score)[0] : null;
  const laterne = low && low !== star.id ? low : null;

  // Fassungen wechseln von Abend zu Abend (rot), damit dieselbe Geschichte nicht gleich klingt
  const stories: Story[] = rivalNews(before, tonight).map(n => rivalStory(n, nm, L, rot));
  const G = tonight.length, kinds = new Set(tonight.map(g => g.key)).size;
  const add = (kind: StoryKind, weight: number, who: string, kicker: string, headline: T, title: string, text: string, poster: string[]) =>
    stories.push({ kind, weight, who, kicker, headline: pick(headline, L, kind + nm(who), rot), title, text, poster });
  const winsOf = (id: string) => tonight.filter(g => resultOf(g, id)?.place === 1).length;
  const playedOf = (id: string) => tonight.filter(g => resultOf(g, id)).length;

  if (G >= 2 && star.wins === G) add('sweep', 8 + G, star.id, 'Triumph', E({
    brav: [G === 2 ? `${S} gewinnt *beide* Partien` : `${S} gewinnt *alle ${numWord(G)}* Partien`, `Makellos: ${S} gewinnt *jede* Partie`],
    frech: [`${S} gewinnt alles. *Alles.*`, `${S} lässt *nichts* übrig`, `Die anderen durften *zuschauen*`],
    atzig: [`${S}. *${G} von ${G}.* Fertig.`, `Perfekter Abend. *${S}.*`]
  }, {
    brav: [G === 2 ? `${S} wins *both* games` : `${S} wins *all ${numE(G)}* games`, `Flawless: ${S} wins *every* game`],
    frech: [`${S} wins everything. *Everything.*`, `${S} leaves *nothing* for the rest`, `The others were allowed to *watch*`],
    atzig: [`${S}. *${G} out of ${G}.* Done.`, `Perfect night. *${S}.*`]
  }), E('Makellos', 'Flawless'), E(G === 2 ? `${S} gewinnt beide Partien des Abends.` : `${S} gewinnt alle ${numWord(G)} Partien des Abends.`, G === 2 ? `${S} wins both games of the night.` : `${S} wins all ${numE(G)} games of the night.`), E(['ALLES', `${S}.`], ['ALL', `${S}.`]));

  for (const id of players) {
    const N = nm(id), w = winsOf(id), pl = playedOf(id);
    const lastRun = runFromEnd(upto, id, g => isLast(g, id));
    if (lastRun >= 3 && tonight.some(g => isLast(g, id))) add('lastStreak', 3 + lastRun, id, 'Drama', E({
      brav: [`${N} landet zum *${ordWord(lastRun)}* Mal in Folge hinten`],
      frech: [`${N} verteidigt den letzten Platz zum *${ordWord(lastRun)}* Mal`, `${N} hat ein Abo auf den *letzten Platz*`],
      atzig: [`${N} sammelt letzte Plätze. Nummer *${lastRun}.*`, `${N} bleibt sich *treu.* Ganz hinten.`]
    }, {
      brav: [`${N} finishes last for the *${ordE(lastRun)}* time in a row`],
      frech: [`${N} defends last place for the *${ordE(lastRun)}* time`, `${N} has a season ticket for *last place*`],
      atzig: [`${N} collects last places. Number *${lastRun}.*`, `${N} stays *loyal.* To the bottom.`]
    }), E('Hinten dran', 'Bringing up the rear'), E(`${N} landet zum ${ordWord(lastRun)} Mal in Folge auf dem letzten Platz.`, `${N} finishes last for the ${ordE(lastRun)} time in a row.`), E([N, 'HÄLT', 'DIE', 'STELLUNG.'], [N, 'HOLDS', 'THE', 'FORT.']));
    else if (pl >= 2 && tonight.every(g => !resultOf(g, id) || isLast(g, id))) add('redLamp', 4, id, 'Drama', E({
      brav: [`Für ${N} war heute nicht der Abend`],
      frech: [`${N} ist in *jeder* Partie Schlusslicht`, `${N} zahlt die Runde. *Und die nächste.*`],
      atzig: [`${N}. Konsequent *ganz hinten.*`]
    }, {
      brav: [`Tonight was not ${genE(N)} night`],
      frech: [`${N} comes last in *every* game`, `${N} buys the round. *And the next one.*`],
      atzig: [`${N}. Consistently *at the bottom.*`]
    }), E('Rote Laterne', 'Lanterne rouge'), E(`${N} landet in allen ${numWord(pl)} Partien hinten.`, `${N} finishes last in all ${numE(pl)} games.`), E([N, 'ZAHLT.'], [N, 'PAYS.']));
    const prev = before.filter(g => resultOf(g, id));
    if (!prev.length) {
      if (!first && w) add('debut', 6.5, id, E('Neu dabei', 'New face'), E({
        brav: [`${N} gewinnt gleich beim ersten Mal`, `Starker Einstand für ${N}`],
        frech: [`Neu dabei und *schon gewonnen*: ${N}`, `${N} kommt, sieht und *gewinnt*`],
        atzig: [`${N}. Debüt. *Sieg.*`, `Neu am Tisch und *gleich vorn*: ${N}`]
      }, {
        brav: [`${N} wins at the very first try`, `A strong debut for ${N}`],
        frech: [`New here and *already winning*: ${N}`, `${N} came, saw and *won*`],
        atzig: [`${N}. Debut. *Win.*`, `New at the table and *straight to the top*: ${N}`]
      }), E('Einstand', 'Debut'), E(`${N} spielt zum ersten Mal mit und gewinnt.`, `${N} plays for the first time and wins.`), E(['NEU.', N, 'GEWINNT.'], ['NEW.', N, 'WINS.']));
      else if (!first) add('debut', 1.5, id, E('Neu dabei', 'New face'), E({ brav: `Willkommen, ${N}`, frech: `${N} ist neu und lernt noch`, atzig: `Neu am Tisch: *${N}.*` }, { brav: `Welcome, ${N}`, frech: `${N} is new and still learning`, atzig: `New at the table: *${N}.*` }), E('Neu dabei', 'New face'), E(`${N} spielt zum ersten Mal mit.`, `${N} plays for the first time.`), E(['HALLO,', `${N}.`], ['HELLO,', `${N}.`]));
    } else if (w && !prev.some(g => resultOf(g, id)!.place === 1)) add('firstWin', 7, id, E('Erster Sieg', 'First win'), E({
      brav: [`Der *erste Sieg* für ${N}`, `${N} gewinnt *zum ersten Mal*`],
      frech: [`Es ist passiert: ${N} *gewinnt*`, `${N} gewinnt. *Wurde auch Zeit*`],
      atzig: [`${N}. Erster Sieg. *Endlich.*`]
    }, {
      brav: [`The *first win* for ${N}`, `${N} wins *for the first time*`],
      frech: [`It happened: ${N} *wins*`, `${N} wins. *About time*`],
      atzig: [`${N}. First win. *Finally.*`]
    }), E('Erster Sieg', 'First win'), E(`${N} gewinnt zum ersten Mal überhaupt.`, `${N} wins for the very first time.`), E(['ENDLICH', `${N}.`], ['FINALLY', `${N}.`]));
    else if (w) {
      const dry = runFromEnd(before, id, g => resultOf(g, id)!.place !== 1);
      if (dry >= 5) add('drought', 5 + Math.min(4, dry / 3), id, 'Comeback', E({
        brav: [`${N} gewinnt wieder`, `Durststrecke vorbei für ${N}`],
        frech: [`${N} gewinnt endlich wieder. *Nach ${dry} Partien.*`, `${N} hat das Gewinnen *nicht verlernt*`],
        atzig: [`${N} ist *zurück.*`, `${N} kann es *noch.*`]
      }, {
        brav: [`${N} wins again`, `The dry spell is over for ${N}`],
        frech: [`${N} finally wins again. *After ${dry} games.*`, `${N} has *not forgotten* how to win`],
        atzig: [`${N} is *back.*`, `${N} *still* has it.`]
      }), E('Durststrecke vorbei', 'Dry spell over'), E(`${N} gewinnt zum ersten Mal nach ${dry} Partien.`, `${N} wins for the first time in ${dry} games.`), E([N, 'IST', 'ZURÜCK.'], [N, 'IS', 'BACK.']));
    }
    // Dreierpack: drei Siege hintereinander an diesem Abend (ohne alle gewonnen)
    let run = 0, best = 0; for (const g of tonight) { if (!resultOf(g, id)) continue; run = resultOf(g, id)!.place === 1 ? run + 1 : 0; best = Math.max(best, run); }
    if (best >= 3 && w < G) add('hattrick', 5 + best, id, E('Lauf', 'On a roll'), E({
      brav: [`${N} gewinnt *${numWord(best)}* Partien in Folge`],
      frech: [`${N} ist nicht zu bremsen: *${numWord(best)}* Siege am Stück`, `Hattrick! ${N} läuft *heiß*`],
      atzig: [`${best} Siege am Stück. *${N}.*`]
    }, {
      brav: [`${N} wins *${numE(best)}* games in a row`],
      frech: [`${N} is unstoppable: *${numE(best)}* wins straight`, `Hat trick! ${N} is *on fire*`],
      atzig: [`${best} wins straight. *${N}.*`]
    }), E('Lauf', 'Winning streak'), E(`${N} gewinnt ${numWord(best)} Partien hintereinander.`, `${N} wins ${numE(best)} games in a row.`), E([N, 'LÄUFT.'], [N, 'ROLLS ON.']));
    else if (w === 2 && G >= 3 && id === star.id) add('double', 3, id, E('Doppelpack', 'Double'), E({
      brav: [`Doppelpack für ${N}`], frech: [`${N} gewinnt zweimal und *redet von nichts anderem*`], atzig: [`Zwei Siege. *${N}.* Läuft.`]
    }, {
      brav: [`Two wins for ${N}`], frech: [`${N} wins twice and *talks about nothing else*`], atzig: [`Two wins. *${N}.* Smooth.`]
    }), E('Doppelpack', 'Double'), E(`${N} gewinnt zwei Partien.`, `${N} wins two games.`), E(['ZWEI', 'FÜR', `${N}.`], ['TWO', 'FOR', `${N}.`]));
  }

  // Abendsieger mehrere Abende in Folge (meiste Siege am Abend, allein)
  const nightStar = (games: HistGame[]) => { const t = seriesTable(games, DEFAULT_POINTS, 'points').sort((a, b) => b.wins - a.wins); return t[0] && t[0].wins > 0 && t[0].wins !== t[1]?.wins ? t[0].playerId : null; };
  let nights = 0; for (let k = idx; k >= 0 && nightStar(evs[k].games) === star.id; k--) nights++;
  if (nights >= 2) add('nightStreak', 5 + Math.min(5, nights), star.id, E('Dauersieger', 'Streak'), E({
    brav: [`${S} gewinnt den *${ordWord(nights)}* Abend in Folge`, `Schon wieder ${S}: *${numWord(nights)}* Abende am Stück`],
    frech: [`${S} gewinnt den ${ordWord(nights)} Abend in Folge. *Langsam wird es langweilig*`, `Abend ${nights} in Folge für ${S}. Die anderen *üben noch*`],
    atzig: [`${S}. Abend *${nights}.* In Folge.`, `${S}. *Schon wieder.*`]
  }, {
    brav: [`${S} wins the *${ordE(nights)}* night in a row`, `${S} again: *${numE(nights)}* nights straight`],
    frech: [`${S} wins the ${ordE(nights)} night in a row. *It is getting boring*`, `Night ${nights} in a row for ${S}. The others are *still practicing*`],
    atzig: [`${S}. Night *${nights}.* In a row.`, `${S}. *Again.*`]
  }), E('Dauersieger', 'Night after night'), E(`${S} gewinnt den ${ordWord(nights)} Abend in Folge.`, `${S} wins the ${ordE(nights)} night in a row.`), E([S, 'SCHON', 'WIEDER.'], [S, 'AGAIN.']));

  if (players.length >= 3 && G >= players.length && players.every(id => winsOf(id) > 0)) add('everyone', 5, star.id, E('Gerecht', 'Fair share'), E({
    brav: [`*Jeder* gewinnt mindestens einmal`, `Ein Abend mit *lauter Siegern*`],
    frech: [`Kuschelabend: *jeder* gewinnt mal`, `Heute gibt es *keine* Verlierer. Fast.`],
    atzig: [`Jeder einmal. *Gerecht verteilt.*`, `Fair verteilt. *Verdächtig fair.*`]
  }, {
    brav: [`*Everyone* wins at least once`, `A night of *winners only*`],
    frech: [`Group hug: *everyone* gets a win`, `No losers tonight. *Almost.*`],
    atzig: [`One each. *Fairly shared.*`, `Fairly shared. *Suspiciously fair.*`]
  }), E('Für jeden was', 'Something for everyone'), E(`Alle ${numWord(players.length)} gewinnen mindestens eine Partie.`, `All ${numE(players.length)} win at least one game.`), E(['JEDER', 'MAL.'], ['EVERYONE', 'WINS.']));

  // Knappe und klare Partien (nur mit echten Punkten, nicht bei Platz-Spielen)
  for (const g of tonight) {
    const r = [...g.results].sort((x, y) => x.place - y.place), [r1, r2] = r;
    if (!r1 || !r2 || r1.place === r2.place || g.results.every(x => x.total === x.place)) continue;
    const gap = Math.abs(r1.total - r2.total), top = Math.max(1, Math.abs(r1.total), Math.abs(r2.total)), W = nm(r1.playerId), O = nm(r2.playerId);
    if (gap > 0 && gap <= Math.max(2, top * .03)) add('close', 4.5, r1.playerId, E('Krimi', 'Thriller'), E({
      brav: [`${W} gewinnt ${g.name} *ganz knapp*`, `Krimi beim ${g.name}: ${W} vor ${O}`],
      frech: [`${W} gewinnt ${g.name} mit *${gap === 1 ? 'einem Punkt' : `${gap} Punkten`}*. ${O} schäumt`, `Fotofinish beim ${g.name}: ${W} hauchdünn vor ${O}`],
      atzig: [`${g.name}. ${W}. *Millimeter.*`, `${W} vor ${O}. *Um ${gap === 1 ? 'einen Punkt' : `${gap} Punkte`}.*`]
    }, {
      brav: [`${W} wins ${g.name} *by a whisker*`, `${g.name} thriller: ${W} ahead of ${O}`],
      frech: [`${W} wins ${g.name} by *${gap === 1 ? 'one point' : `${gap} points`}*. ${O} is fuming`, `Photo finish at ${g.name}: ${W} just ahead of ${O}`],
      atzig: [`${g.name}. ${W}. *Inches.*`, `${W} ahead of ${O}. *By ${gap === 1 ? 'one point' : `${gap} points`}.*`]
    }), E('Fotofinish', 'Photo finish'), E(`${W} gewinnt ${g.name} mit ${gap === 1 ? 'einem Punkt' : `${gap} Punkten`} vor ${O}.`, `${W} wins ${g.name} by ${gap === 1 ? 'one point' : `${gap} points`} over ${O}.`), E(['KNAPP.', W, 'VORN.'], ['CLOSE.', W, 'AHEAD.']));
    else if (r.length >= 2 && gap >= top * .5 && top >= 20) add('blowout', 3, r1.playerId, E('Machtdemonstration', 'Show of force'), E({
      brav: [`Deutlicher Sieg für ${W} beim ${g.name}`],
      frech: [`${W} zerlegt alle beim ${g.name}`, `${g.name}: ${W} spielt allein, die anderen *zählen mit*`],
      atzig: [`${g.name}. ${W}. *Deutlich.*`]
    }, {
      brav: [`A clear win for ${W} at ${g.name}`],
      frech: [`${W} takes everyone apart at ${g.name}`, `${g.name}: ${W} plays alone, the others *keep score*`],
      atzig: [`${g.name}. ${W}. *Clear.*`]
    }), E('Klare Sache', 'No contest'), E(`${W} gewinnt ${g.name} mit großem Vorsprung.`, `${W} wins ${g.name} by a wide margin.`), E(['KLARE', 'SACHE.', W], ['NO', 'CONTEST.', W]));
    if (r1.place === 1 && g.results.filter(x => x.place === 1).length > 1) add('tie', 3, r1.playerId, E('Unentschieden', 'Tie'), E({
      brav: [`Geteilter Sieg beim ${g.name}`], frech: [`${g.name} endet *unentschieden*. Keiner gibt nach.`], atzig: [`${g.name}. *Unentschieden.*`]
    }, {
      brav: [`A shared win at ${g.name}`], frech: [`${g.name} ends in a *tie*. Nobody backs down.`], atzig: [`${g.name}. *Tie.*`]
    }), E('Geteilt', 'Shared'), E(`${g.name} endet mit geteiltem ersten Platz.`, `${g.name} ends with a shared first place.`), E(['PATT.'], ['TIE.']));
  }

  // Die Spiele selbst: Rekord im Spiel, persönlicher Bestwert, sonst das Ergebnis. Tragen ruhige Abende
  for (const g of tonight) {
    const r = [...g.results].sort((x, y) => x.place - y.place), [r1, r2] = r;
    if (!r1 || g.results.every(x => x.total === x.place)) continue;
    const W = nm(r1.playerId), pts = fmtPts(r1.total), high = !r2 || r1.total >= r2.total;
    const better = (a: number, b: number) => (high ? a > b : a < b);
    const prevWins = before.filter(x => x.key === g.key).map(x => x.results.find(y => y.place === 1)?.total).filter((v): v is number => v !== undefined);
    const prevOwn = before.filter(x => x.key === g.key).map(x => resultOf(x, r1.playerId)?.total).filter((v): v is number => v !== undefined);
    if (r1.place === 1 && prevWins.length >= 3 && prevWins.every(v => better(r1.total, v))) add('gameRecord', 6, r1.playerId, E('Rekord', 'Record'), E({
      brav: [`${W} stellt mit *${pts}* einen ${g.name}-Rekord auf`, `Neuer ${g.name}-Rekord: *${pts}* Punkte von ${W}`],
      frech: [`${pts} Punkte beim ${g.name}. ${W} schreibt *Geschichte*`, `So viel hatte beim ${g.name} *noch keiner*: ${W}`],
      atzig: [`${g.name}. ${W}. *${pts}.* Rekord.`]
    }, {
      brav: [`${W} sets a ${g.name} record with *${pts}*`, `New ${g.name} record: *${pts}* points by ${W}`],
      frech: [`${pts} points at ${g.name}. ${W} makes *history*`, `Nobody ever did *this well* at ${g.name}: ${W}`],
      atzig: [`${g.name}. ${W}. *${pts}.* Record.`]
    }), E('Rekord', 'Record'), E(`${W} spielt beim ${g.name} ${pts} Punkte, so gut wie noch keiner hier.`, `${W} scores ${pts} at ${g.name}, the best ever here.`), E(['REKORD.', W], ['RECORD.', W]));
    else if (prevOwn.length >= 3 && prevOwn.every(v => better(r1.total, v))) add('personalBest', 4, r1.playerId, E('Bestwert', 'Personal best'), E({
      brav: [`Bisher bestes ${g.name} von ${W}`, `Bestwert für ${W}: *${pts}* beim ${g.name}`],
      frech: [`${W} übertrifft sich beim ${g.name} *selbst*`, `${pts} Punkte. ${W} hat beim ${g.name} *geübt*`],
      atzig: [`${W}. ${g.name}. *Bestwert.*`]
    }, {
      brav: [`${genE(W)} best ${g.name} yet`, `Personal best for ${W}: *${pts}* at ${g.name}`],
      frech: [`${W} *outdoes* themselves at ${g.name}`, `${pts} points. ${W} has been *practicing* ${g.name}`],
      atzig: [`${W}. ${g.name}. *Personal best.*`]
    }), E('Bestwert', 'Personal best'), E(`${W} holt beim ${g.name} ${pts} Punkte, so viele wie noch nie.`, `${W} scores ${pts} at ${g.name}, a personal best.`), E(['BESTWERT.', W], ['BEST.', W]));
    if (r1.place !== 1) continue;
    // Ergebnis der Partie: bei einer einzigen Partie die Schlagzeile, sonst Füllstoff für die Kurzmeldungen
    const O = r2 && r2.place > 1 ? nm(r2.playerId) : null;
    add('gameResult', G === 1 ? 2.5 : 1, r1.playerId, g.name, E({
      brav: [O ? `${W} gewinnt ${g.name} vor ${O}` : `${W} gewinnt ${g.name}`, `${g.name} geht an ${W}, *${pts}* Punkte`],
      frech: [O ? `${W} schlägt ${O} beim ${g.name}` : `${W} holt sich ${g.name}`, `${pts} Punkte beim ${g.name}: ${W} *zufrieden*`],
      atzig: [`${g.name}. *${W}.*`, `${W}. ${g.name}. *${pts}.*`]
    }, {
      brav: [O ? `${W} wins ${g.name} ahead of ${O}` : `${W} wins ${g.name}`, `${g.name} goes to ${W}, *${pts}* points`],
      frech: [O ? `${W} beats ${O} at ${g.name}` : `${W} takes ${g.name}`, `${pts} points at ${g.name}: ${W} is *pleased*`],
      atzig: [`${g.name}. *${W}.*`, `${W}. ${g.name}. *${pts}.*`]
    }), g.name, E(O ? `${W} gewinnt mit ${pts} Punkten vor ${O}.` : `${W} gewinnt mit ${pts} Punkten.`, O ? `${W} wins with ${pts} points ahead of ${O}.` : `${W} wins with ${pts} points.`), E([g.name.toUpperCase() + '.', W], [g.name.toUpperCase() + '.', W]));
  }

  if (G >= 6) add('marathon', 3 + G / 4, star.id, 'Marathon', E({
    brav: [`*${cap(numWord(G))}* Partien an einem Abend`],
    frech: [`*${cap(numWord(G))}* Partien. Hat keiner auf die Uhr geschaut?`, `Keiner wollte nach Hause: *${numWord(G)}* Partien`],
    atzig: [`${G} Partien. *Durchgezogen.*`]
  }, {
    brav: [`*${cap(numE(G))}* games in one night`],
    frech: [`*${cap(numE(G))}* games. Did anyone check the clock?`, `Nobody wanted to go home: *${numE(G)}* games`],
    atzig: [`${G} games. *All the way.*`]
  }), 'Marathon', E(`${cap(numWord(G))} Partien an einem Abend.`, `${cap(numE(G))} games in one night.`), E([`${G}`, 'PARTIEN.'], [`${G}`, 'GAMES.']));
  if (kinds >= 3) add('variety', 2.5, star.id, E('Querbeet', 'Mixed bag'), E({
    brav: [`*${cap(numWord(kinds))}* Spiele an einem Abend`], frech: [`Querbeet: *${numWord(kinds)}* Spiele, keiner hatte genug`], atzig: [`${cap(numWord(kinds))} Spiele. *Ein Abend.*`]
  }, {
    brav: [`*${cap(numE(kinds))}* different games in one night`], frech: [`A bit of everything: *${numE(kinds)}* games, and nobody had enough`], atzig: [`${cap(numE(kinds))} games. *One night.*`]
  }), E('Querbeet', 'Mixed bag'), E(`${cap(numWord(kinds))} verschiedene Spiele.`, `${cap(numE(kinds))} different games.`), E(['QUER', 'BEET.'], ['MIXED', 'BAG.']));
  const lastH = new Date(tonight[G - 1].finishedAt).getHours();
  if (lastH < 6) add('night', 2.5, star.id, E('Nachteulen', 'Night owls'), E({
    brav: [`Gespielt bis *nach Mitternacht*`], frech: [`Um ${lastH} Uhr war noch *lange nicht Schluss*`, `Die Nachbarn wissen jetzt, *wer gewonnen hat*`], atzig: [`${lastH} Uhr. *Noch eine Runde.*`]
  }, {
    brav: [`Played until *past midnight*`], frech: [`At ${lastH} a.m. it was *far from over*`, `The neighbors now know *who won*`], atzig: [`${lastH} a.m. *One more round.*`]
  }), E('Nachteulen', 'Night owls'), E(`Die letzte Partie endet nach ${lastH} Uhr.`, `The last game ends after ${lastH} a.m.`), E(['NOCH', 'EINE', 'RUNDE.'], ['ONE', 'MORE', 'ROUND.']));
  if (first) add('premiere', 6, star.id, 'Premiere', E({
    brav: [`Der *erste* Abend, ${S} gewinnt`], frech: [`Erster Abend, erster Sieger: *${S}*`, `Es beginnt. Und ${S} hat *schon gewonnen*`], atzig: [`Abend eins. *${S}.*`]
  }, {
    brav: [`The *first* night, ${S} wins`], frech: [`First night, first winner: *${S}*`, `It begins. And ${S} has *already won*`], atzig: [`Night one. *${S}.*`]
  }), 'Premiere', E(`Der erste Abend in der Geschichte dieser Runde.`, `The first night in the history of this group.`), E(['ABEND', 'EINS.', `${S}.`], ['NIGHT', 'ONE.', `${S}.`]));

  // Serie: der Abend gehört (überwiegend) zu ihr; dann zählt die Gesamttabelle
  let liga: LigaInfo | null = null;
  const counts = new Map<string, number>(); tonight.forEach(g => eventsOf(g).forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1)));
  const evId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const ev = evId ? o.events?.find(e => e.id === evId && (e.kind ?? 'serie') === 'serie') : undefined;
  // Spielplan überwiegend von Hand entschieden: die wenigen App-Partien erzählen nichts über die Serie
  if (ev && counts.get(ev.id)! * 2 >= G && mostlyByHand(ev.league)) return null;
  if (ev && counts.get(ev.id)! * 2 >= G) {
    const plan = !!ev.league, sort: SeriesSort = plan ? 'points' : 'perf', opts = seriesOpts(ev), cuts = plan ? ev.cuts : undefined;
    const games = upto.filter(g => inEvent(g, ev.id)), pts = ev.points ?? DEFAULT_POINTS;
    const rows = seriesTable(games, pts, sort, opts), moves = tableMoves(games, pts, sort, cuts, opts), ds = dayStar(games, pts, cuts);
    liga = { eventId: ev.id, name: ev.name, matchday: matchdays(games, cuts).length, sort, plan, rows, places: seriesPlaces(rows, sort), moves, star: ds?.playerId ?? null };
    const fresh = games.filter(g => ids.has(g.id)), mineAll = all.filter(g => inEvent(g, ev.id));
    const ended = !!ev.endedAt && mineAll.every(g => g.finishedAt <= fresh[fresh.length - 1].finishedAt);
    for (const n of seriesNews(games.filter(g => !ids.has(g.id)), fresh, { pts, sort, opts, ended, cuts })) stories.push(seriesStory(n, nm, L, rot));
  }

  // Ohne Serie: wiederkehrende Platzierungen über alle Partien
  if (!liga) for (const n of seriesNews(before, tonight, { pts: DEFAULT_POINTS, sort: 'perf' })) if (n.kind === 'samePlace') stories.push(seriesStory(n, nm, L, rot));

  const lostAll = players.filter(id => !winsOf(id));
  const starStory: Story = {
    kind: 'star', weight: 2, kicker: E('Abend', 'Tonight'), who: star.id,
    headline: pick(E({
      brav: [`${S} gewinnt den Abend`, `${S} ist der Star des Abends`, `${S} holt ${plural(star.wins, 'Sieg', 'Siege')}`],
      frech: [`${S} holt sich den Abend`, `${S} gewinnt und wird es *allen erzählen*`, `Alle gegen ${S}. Und ${S} *gewinnt*`, lostAll.length ? `${S} gewinnt, ${nm(lostAll[0])} *guckt zu*` : `${S} räumt ab`],
      atzig: [`Der Abend gehört *${S}.*`, `${S}. *Einfach ${S}.*`, `Heute: *${S}.*`]
    }, {
      brav: [`${S} wins the night`, `${S} is the star of the night`, `${S} takes ${pluralE(star.wins, 'win', 'wins')}`],
      frech: [`${S} claims the night`, `${S} wins and will *tell everyone*`, `Everyone against ${S}. And ${S} *wins*`, lostAll.length ? `${S} wins, ${nm(lostAll[0])} *watches*` : `${S} cleans up`],
      atzig: [`The night belongs to *${S}.*`, `${S}. *Just ${S}.*`, `Tonight: *${S}.*`]
    }), L, 'star', rot),
    title: E('Abendsieg', 'Winner of the night'), text: E(`${S} gewinnt ${star.wins} von ${G} ${G === 1 ? 'Partie' : 'Partien'}.`, `${S} wins ${star.wins} of ${G} ${G === 1 ? 'game' : 'games'}.`), poster: E([S, 'WAR', 'HIER.'], [S, 'WAS', 'HERE.'])
  };
  stories.push(starStory);
  // Dieselbe Schlagzeile wie am Abend davor (gleiche Art, gleiche Person) rückt nach hinten
  const prev = idx > 0 && !o.inner ? frontPage(all, evs[idx - 1].day, { ...o, inner: true }) : null;
  if (prev) for (const st of stories) if (st.kind === prev.lead.kind && st.who === prev.lead.who) st.weight -= 6;
  stories.sort((a, b) => b.weight - a.weight);
  const lead = stories[0];
  // Kurzmeldungen: zwei weitere, möglichst über andere Leute oder andere Themen; die Rote Laterne, wenn Platz ist
  const briefs: Story[] = [];
  for (const s of stories.slice(1)) {
    if (briefs.length >= 2) break;
    if (s.kind === 'star' && lead.who === star.id) continue;
    if (s.kind === lead.kind && s.who === lead.who) continue;
    if (!briefs.some(b => b.kind === s.kind)) briefs.push(s);
  }
  if (laterne && briefs.length < 2 && !briefs.some(b => b.kind === 'redLamp') && lead.kind !== 'redLamp') briefs.push({
    kind: 'star', weight: 0, kicker: '', who: laterne, headline: '', poster: [],
    title: E('Rote Laterne', 'Lanterne rouge'), text: pick(isEn ? { brav: [`${nm(laterne)} still has room to improve.`, `${nm(laterne)} is still practicing.`], frech: [`${nm(laterne)} pays for the round.`, `${nm(laterne)} buys the next round.`], atzig: [`${nm(laterne)} was generous tonight.`, `${nm(laterne)} is playing the long game.`] } : { brav: [`${nm(laterne)} hat noch Luft nach oben.`, `${nm(laterne)} übt noch.`], frech: [`${nm(laterne)} zahlt die Runde.`, `${nm(laterne)} spendiert die nächste Runde.`], atzig: [`${nm(laterne)} war heute großzügig.`, `${nm(laterne)} spielt auf lange Sicht.`] }, L, 'lamp', rot)
  });
  if (briefs.length < 2 && lead.kind !== 'star') briefs.push(starStory);

  // Duell des Abends: nur aus Zweier-Partien, und nur wenn die mindestens die Hälfte des Abends ausmachen
  let duel: FrontPage['duel'] = null;
  const pairs = tonight.filter(isDuel);
  if (pairs.length * 2 >= G) for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    const a = players[i], b = players[j]; let wa = 0, wb = 0, n = 0;
    for (const g of pairs) { const ra = resultOf(g, a), rb = resultOf(g, b); if (!ra || !rb) continue; n++; if (ra.place < rb.place) wa++; else if (rb.place < ra.place) wb++; }
    if (n && (!duel || n > duel.winsA + duel.winsB || (wa + wb > duel.winsA + duel.winsB))) duel = wa >= wb ? { a, b, winsA: wa, winsB: wb } : { a: b, b: a, winsA: wb, winsB: wa };
  }
  if (['streak', 'revenge', 'lead', 'level', 'milestone', 'win'].includes(lead.kind)) {
    // Schlagzeile über ein Duell: dieses Paar in den Kasten
    const n = rivalNews(before, tonight).find(x => x.who === lead.who);
    if (n) { let wa = 0, wb = 0; for (const g of pairs) { const ra = resultOf(g, n.who), rb = resultOf(g, n.other); if (ra && rb) { if (ra.place < rb.place) wa++; else if (rb.place < ra.place) wb++; } } duel = { a: n.who, b: n.other, winsA: wa, winsB: wb }; }
  }

  const caption = pick(isEn ? {
    brav: [`${S} is happy with ${pluralE(star.wins, 'win', 'wins')}.`, `${S} after the night: satisfied.`],
    frech: [`${S} after the night: unimpressed.`, `${S} is not giving interviews.`, `${S} soaks up the applause. At length.`],
    atzig: [`${S}, totally relaxed.`, `${S}, sunglasses on, eyes forward.`]
  } : {
    brav: [`${S} freut sich über ${plural(star.wins, 'Sieg', 'Siege')}.`, `${S} nach dem Abend: zufrieden.`],
    frech: [`${S} nach dem Abend: unbeeindruckt.`, `${S} gibt keine Interviews.`, `${S} lässt sich feiern. Ausgiebig.`],
    atzig: [`${S}, ganz entspannt.`, `${S}, Sonnenbrille auf, Blick nach vorn.`]
  }, L, 'cap', rot);
  const summary = isEn
    ? cap(`${pluralE(G, 'game', 'games')}, ${pluralE(star.wins, 'win', 'wins')} for ${S}`) + (laterne ? `, the lanterne rouge for ${nm(laterne)}.` : '.')
    : cap(`${plural(G, 'Partie', 'Partien', 'eine')}, ${plural(star.wins, 'Sieg', 'Siege')} für ${S}`) + (laterne ? `, die Rote Laterne für ${nm(laterne)}.` : '.');
  const variant = liga ? 'sport' : L === 'atzig' ? 'poster' : 'zeitung';
  return { day, number: idx + 1, games: G, kinds, lead, briefs, star, laterne, caption, summary, table, duel, liga, variant };
}
