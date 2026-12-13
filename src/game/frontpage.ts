/**
 * Titelseite nach einem Spieleabend: Schlagzeile, Kurzmeldungen, Tabelle und Poster-Zeilen.
 * Ein Abend sind alle Partien eines Tages; was bis 6 Uhr früh endet, zählt zum Vortag.
 * Reine Funktionen, keine Oberfläche. Der Ton folgt der Frech-Stufe.
 */
import { isEn, ordinal } from '../i18n';
import type { QuipLevel } from '../lib/modes';
import { newsWeight, rivalNews, type RivalNews } from './rivals';
import { DEFAULT_POINTS, dayStar, matchdays, performance, resultOf, seriesPlaces, seriesTable, tableMoves, type HistGame, type SeriesRow } from './stats';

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
const genE = (name: string) => (/s$/i.test(name) ? name + '’' : name + '’s');
const pluralE = (n: number, one: string, many: string) => `${numE(n)} ${n === 1 ? one : many}`;
const E = <A,>(de: A, en: A): A => (isEn ? en : de);

// ---------------------------------------------------------------- Geschichten

export type StoryKind = RivalNews['kind'] | 'sweep' | 'lastStreak' | 'drought' | 'leader' | 'star'
  | 'premiere' | 'debut' | 'firstWin' | 'hattrick' | 'everyone' | 'close' | 'blowout' | 'marathon' | 'variety' | 'night' | 'redLamp' | 'tie' | 'double';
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
  const score = E(`${a} zu ${b}`, `${a} to ${b}`), sd = n.kind + n.who + n.other;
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

/** Letzter Platz: schlechteste Platzierung einer Partie mit mindestens zwei Plätzen */
const isLast = (g: HistGame, id: string) => { const r = resultOf(g, id); const worst = Math.max(...g.results.map(x => x.place)); return !!r && worst > 1 && r.place === worst; };
/** Wie oft hintereinander (rückwärts ab dem Ende) ein Spieler in seinen Partien `test` erfüllt */
function runFromEnd(list: HistGame[], id: string, test: (g: HistGame) => boolean): number {
  let n = 0;
  for (const g of [...list].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))) { if (!resultOf(g, id)) continue; if (!test(g)) break; n++; }
  return n;
}

export interface LigaInfo { eventId: string; name: string; matchday: number; rows: SeriesRow[]; places: number[]; moves: Record<string, number | 'neu'>; star: string | null }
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
  /** Duell des Abends: häufigstes Paar heute mit Siegen am Abend */
  duel: { a: string; b: string; winsA: number; winsB: number } | null;
  liga: LigaInfo | null;
  variant: 'zeitung' | 'sport' | 'poster';
}

export interface FrontOpts { level: QuipLevel; names: Record<string, string>; events?: { id: string; name: string; kind?: string; points?: number[]; cuts?: string[]; league?: unknown }[];
  /** intern: ohne Blick auf den Vorabend */
  inner?: boolean }

/** Titelseite eines Abends; `all` ist der ganze Verlauf (für Rivalitäten und Serien), `day` der Abend (eveningOf) */
export function frontPage(all: HistGame[], day: string, o: FrontOpts): FrontPage | null {
  const evs = evenings(all), idx = evs.findIndex(e => e.day === day); if (idx < 0) return null;
  const tonight = evs[idx].games, ids = new Set(tonight.map(g => g.id));
  const start = tonight[0].finishedAt;
  const before = all.filter(g => g.finishedAt < start && !ids.has(g.id)), upto = [...before, ...tonight];
  const nm = (id: string) => o.names[id] ?? '?', L = o.level;
  const table = seriesTable(tonight, DEFAULT_POINTS, 'points');
  const top = [...table].sort((a, b) => b.wins - a.wins || b.points - a.points || b.perf - a.perf)[0];
  const star = { id: top.playerId, wins: top.wins }, S = nm(star.id);
  const players = table.map(r => r.playerId);
  const low = players.length > 1 ? [...players].sort((a, b) => performance(tonight, a).score - performance(tonight, b).score)[0] : null;
  const laterne = low && low !== star.id ? low : null;

  // Fassungen wechseln von Abend zu Abend (rot), damit dieselbe Geschichte nicht gleich klingt
  const stories: Story[] = rivalNews(before, tonight).map(n => rivalStory(n, nm, L, idx));
  const G = tonight.length, kinds = new Set(tonight.map(g => g.key)).size;
  const add = (kind: StoryKind, weight: number, who: string, kicker: string, headline: T, title: string, text: string, poster: string[]) =>
    stories.push({ kind, weight, who, kicker, headline: pick(headline, L, kind + who, idx), title, text, poster });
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
      if (idx > 0 && w) add('debut', 6.5, id, E('Neu dabei', 'New face'), E({
        brav: [`${N} gewinnt gleich beim ersten Mal`, `Starker Einstand für ${N}`],
        frech: [`Neu dabei und *schon gewonnen*: ${N}`, `${N} kommt, sieht und *gewinnt*`],
        atzig: [`${N}. Debüt. *Sieg.*`, `Neu am Tisch und *gleich vorn*: ${N}`]
      }, {
        brav: [`${N} wins at the very first try`, `A strong debut for ${N}`],
        frech: [`New here and *already winning*: ${N}`, `${N} came, saw and *won*`],
        atzig: [`${N}. Debut. *Win.*`, `New at the table and *straight to the top*: ${N}`]
      }), E('Einstand', 'Debut'), E(`${N} spielt zum ersten Mal mit und gewinnt.`, `${N} plays for the first time and wins.`), E(['NEU.', N, 'GEWINNT.'], ['NEW.', N, 'WINS.']));
      else if (idx > 0) add('debut', 1.5, id, E('Neu dabei', 'New face'), E({ brav: `Willkommen, ${N}`, frech: `${N} ist neu und lernt noch`, atzig: `Neu am Tisch: *${N}.*` }, { brav: `Welcome, ${N}`, frech: `${N} is new and still learning`, atzig: `New at the table: *${N}.*` }), E('Neu dabei', 'New face'), E(`${N} spielt zum ersten Mal mit.`, `${N} plays for the first time.`), E(['HALLO,', `${N}.`], ['HELLO,', `${N}.`]));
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
  if (idx === 0) add('premiere', 6, star.id, 'Premiere', E({
    brav: [`Der *erste* Abend, ${S} gewinnt`], frech: [`Erster Abend, erster Sieger: *${S}*`, `Es beginnt. Und ${S} hat *schon gewonnen*`], atzig: [`Abend eins. *${S}.*`]
  }, {
    brav: [`The *first* night, ${S} wins`], frech: [`First night, first winner: *${S}*`, `It begins. And ${S} has *already won*`], atzig: [`Night one. *${S}.*`]
  }), 'Premiere', E(`Der erste Abend in der Geschichte dieser Runde.`, `The first night in the history of this group.`), E(['ABEND', 'EINS.', `${S}.`], ['NIGHT', 'ONE.', `${S}.`]));

  // Serie mit Spielplan: der Abend gehört (überwiegend) zu ihr
  let liga: LigaInfo | null = null;
  const counts = new Map<string, number>(); tonight.forEach(g => g.eventId && counts.set(g.eventId, (counts.get(g.eventId) ?? 0) + 1));
  const evId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const ev = evId ? o.events?.find(e => e.id === evId && !!e.league) : undefined;
  if (ev && counts.get(ev.id)! * 2 >= G) {
    const games = upto.filter(g => g.eventId === ev.id), pts = ev.points ?? DEFAULT_POINTS;
    const rows = seriesTable(games, pts, 'points'), moves = tableMoves(games, pts, 'points', ev.cuts), ds = dayStar(games, pts, ev.cuts);
    liga = { eventId: ev.id, name: ev.name, matchday: matchdays(games, ev.cuts).length, rows, places: seriesPlaces(rows, 'points'), moves, star: ds?.playerId ?? null };
    const lead = rows[0], mv = lead ? moves[lead.playerId] : 0, LN = lead ? nm(lead.playerId) : '';
    if (lead && typeof mv === 'number' && mv > 0) add('leader', 12, lead.playerId, E('Tabelle', 'Standings'), E({
      brav: [`${LN} übernimmt die *Tabellenspitze*`], frech: [`${LN} stürmt an die *Spitze*`, `Neuer Tabellenführer: *${LN}*`], atzig: [`${LN}. *Ganz oben.*`]
    }, {
      brav: [`${LN} goes *top of the table*`], frech: [`${LN} storms to the *top*`, `New leader: *${LN}*`], atzig: [`${LN}. *On top.*`]
    }), E('Tabellenspitze', 'Top of the table'), E(`${LN} führt die ${ev.name} jetzt an.`, `${LN} now leads ${ev.name}.`), E([LN, 'GANZ', 'OBEN.'], [LN, 'ON', 'TOP.']));
    else if (lead && liga.matchday === 1) add('leader', 5, lead.playerId, E('Auftakt', 'Kickoff'), E({
      brav: [`${LN} führt nach dem *ersten Spieltag*`], frech: [`Auftakt nach Maß für *${LN}*`], atzig: [`Spieltag eins. *${LN} vorn.*`]
    }, {
      brav: [`${LN} leads after the *first matchday*`], frech: [`A dream start for *${LN}*`], atzig: [`Matchday one. *${LN} ahead.*`]
    }), E('Auftakt', 'Kickoff'), E(`${LN} führt die ${ev.name} nach dem ersten Spieltag an.`, `${LN} leads ${ev.name} after the first matchday.`), E([LN, 'VORN.'], [LN, 'AHEAD.']));
  }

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
    }), L, 'star', idx),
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
    title: E('Rote Laterne', 'Lanterne rouge'), text: pick(isEn ? { brav: [`${nm(laterne)} still has room to improve.`, `${nm(laterne)} is still practicing.`], frech: [`${nm(laterne)} pays for the round.`, `${nm(laterne)} buys the next round.`], atzig: [`${nm(laterne)} was generous tonight.`, `${nm(laterne)} is playing the long game.`] } : { brav: [`${nm(laterne)} hat noch Luft nach oben.`, `${nm(laterne)} übt noch.`], frech: [`${nm(laterne)} zahlt die Runde.`, `${nm(laterne)} spendiert die nächste Runde.`], atzig: [`${nm(laterne)} war heute großzügig.`, `${nm(laterne)} spielt auf lange Sicht.`] }, L, 'lamp', idx)
  });
  if (briefs.length < 2 && lead.kind !== 'star') briefs.push(starStory);

  // Duell des Abends: Paar mit den meisten gemeinsamen Partien heute, Siege nur am Abend
  let duel: FrontPage['duel'] = null;
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    const a = players[i], b = players[j]; let wa = 0, wb = 0, n = 0;
    for (const g of tonight) { const ra = resultOf(g, a), rb = resultOf(g, b); if (!ra || !rb) continue; n++; if (ra.place < rb.place) wa++; else if (rb.place < ra.place) wb++; }
    if (n && (!duel || n > duel.winsA + duel.winsB || (wa + wb > duel.winsA + duel.winsB))) duel = wa >= wb ? { a, b, winsA: wa, winsB: wb } : { a: b, b: a, winsA: wb, winsB: wa };
  }
  if (['streak', 'revenge', 'lead', 'level', 'milestone', 'win'].includes(lead.kind)) {
    // Schlagzeile über ein Duell: dieses Paar in den Kasten
    const n = rivalNews(before, tonight).find(x => x.who === lead.who);
    if (n) { let wa = 0, wb = 0; for (const g of tonight) { const ra = resultOf(g, n.who), rb = resultOf(g, n.other); if (ra && rb) { if (ra.place < rb.place) wa++; else if (rb.place < ra.place) wb++; } } duel = { a: n.who, b: n.other, winsA: wa, winsB: wb }; }
  }

  const caption = pick(isEn ? {
    brav: [`${S} is happy with ${pluralE(star.wins, 'win', 'wins')}.`, `${S} after the night: satisfied.`],
    frech: [`${S} after the night: unimpressed.`, `${S} is not giving interviews.`, `${S} soaks up the applause. At length.`],
    atzig: [`${S}, totally relaxed.`, `${S}, sunglasses on, eyes forward.`]
  } : {
    brav: [`${S} freut sich über ${plural(star.wins, 'Sieg', 'Siege')}.`, `${S} nach dem Abend: zufrieden.`],
    frech: [`${S} nach dem Abend: unbeeindruckt.`, `${S} gibt keine Interviews.`, `${S} lässt sich feiern. Ausgiebig.`],
    atzig: [`${S}, ganz entspannt.`, `${S}, Sonnenbrille auf, Blick nach vorn.`]
  }, L, 'cap', idx);
  const summary = isEn
    ? cap(`${pluralE(G, 'game', 'games')}, ${pluralE(star.wins, 'win', 'wins')} for ${S}`) + (laterne ? `, the lanterne rouge for ${nm(laterne)}.` : '.')
    : cap(`${plural(G, 'Partie', 'Partien', 'eine')}, ${plural(star.wins, 'Sieg', 'Siege')} für ${S}`) + (laterne ? `, die Rote Laterne für ${nm(laterne)}.` : '.');
  const variant = liga ? 'sport' : L === 'atzig' ? 'poster' : 'zeitung';
  return { day, number: idx + 1, games: G, kinds, lead, briefs, star, laterne, caption, summary, table, duel, liga, variant };
}
