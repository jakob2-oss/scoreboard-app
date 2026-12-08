import type { End, Template } from '../model/types';
import { isEn, tr } from '../i18n';

/** Feste Spiele mit eigenen Regeln. Illustrationen dazu in src/ui/art.ts (gleicher Schlüssel). */
export interface GameDef {
  template: Template;
  /** Akzentfarbe für Hervorhebungen */
  acc: string;
  tint: string;
  /** Kurzer Fließtext, <b> markiert Kernpunkte */
  text: string;
  /** Regeln als Stichpunkte: [Schlüsselbegriff, kurzer Zusatz] */
  points?: [string, string][];
  /** Rechenbeispiel als Kacheln: [Wert, Beschriftung] */
  example?: [string, string][];
  /** Gruppe auf der Startseite: Rundenspiele oder Spiele, bei denen nur das Ergebnis zählt */
  group?: 'result';
  /** Spielart auf der Startseite; ohne (z. B. „Anderes Spiel“) steht es bei den eigenen Spielen */
  family?: Family;
  endOptions?: { label: string; end: End }[];
}

export const GAMES: GameDef[] = [
  {
    template: { key: 'wizard', version: 1, name: 'Wizard', scoring: 'bids', win: 'high', end: { type: 'rounds', value: 0 }, players: { min: 3, max: 6 } },
    points: [[tr('Karten', 'Cards'), tr('jede Runde eine mehr', 'one more each round')], [tr('Ansage', 'Bid'), tr('vor dem Spiel sagt jeder seine Stiche an', 'before play, everyone bids their tricks')], [tr('Getroffen', 'Bid made'), tr('20 Punkte plus 10 je Stich', '20 points plus 10 per trick')], [tr('Daneben', 'Bid missed'), tr('minus 10 je Stich Abweichung', 'minus 10 per trick off')]],
    acc: '#9a7ad6', tint: '#ece6fb',
    text: tr('Jede Runde gibt es <b>eine Karte mehr</b>. Bevor gespielt wird, sagt jeder an, wie viele Stiche er holt. Wer <b>genau richtig liegt</b>, bekommt <b>20 Punkte plus 10 pro Stich</b>. Wer danebenliegt, verliert <b>10 Punkte pro Stich Abweichung</b>.', 'Each round deals <b>one more card</b>. Before play, everyone bids how many tricks they will take. Bid <b>exactly right</b> and score <b>20 points plus 10 per trick</b>. Miss and lose <b>10 points per trick off</b>.'),
    example: [['2', tr('angesagt', 'bid')], ['2', tr('geholt', 'won')], ['+40', tr('Punkte', 'points')]]
  },
  {
    template: {
      key: 'romme', version: 1, name: tr('Rommé', 'Rummy'), scoring: 'rounds', win: 'low', end: { type: 'none' }, players: { min: 2, max: 6 },
      params: { zeroWins: true, block: true, quick: [{ label: 'Raus', op: 'set', v: 0 }, { label: '+5', op: 'add', v: 5 }, { label: '+10', op: 'add', v: 10 }, { label: '+20', op: 'add', v: 20 }, { label: '×2', op: 'mul', v: 2 }] }
    },
    points: [[tr('Raus', 'Out'), tr('wer zuerst ablegt, schreibt 0', 'whoever goes out first scores 0')], [tr('Handkarten', 'Cards in hand'), tr('zählen als Strafpunkte: Bilder 10, Ass 11, Joker 20', 'count as penalty points: picture cards 10, ace 11, joker 20')], [tr('Hand-Rommé', 'Hand Rummy'), tr('alles zählt doppelt', 'everything counts double')], [tr('Ende', 'End'), tr('nach vereinbarten Runden oder ab einer Punktgrenze', 'after the agreed rounds or at a points limit')], [tr('Sieger', 'Winner'), tr('die wenigsten Punkte', 'fewest points')]],
    acc: '#ef7a5c', tint: '#fde6df',
    text: tr('Wer zuerst alle Karten ablegt, schreibt eine <b>Null</b>. Alle anderen zählen ihre Handkarten als <b>Strafpunkte</b>: Bilder 10, Ass 11, Joker 20. Bei <b>Hand-Rommé</b> zählt alles doppelt. Nach den vereinbarten Runden oder an der Grenze ist Schluss, die <b>wenigsten Punkte gewinnen</b>.', "Whoever goes out first scores <b>zero</b>. Everyone else counts the cards in their hand as <b>penalty points</b>: picture cards 10, ace 11, joker 20. In <b>Hand Rummy</b> everything counts double. The game ends after the agreed rounds or at the limit, and the <b>fewest points win</b>."),
    example: [['25', tr('auf der Hand', 'in hand')], ['×2', tr('Hand-Rommé', 'Hand Rummy')], ['50', tr('Strafpunkte', 'penalty points')]],
    endOptions: [{ label: tr('10 Runden', '10 rounds'), end: { type: 'rounds', value: 10 } }, { label: tr('Bei 500', 'At 500'), end: { type: 'target', value: 500 } }, { label: tr('Offen', 'Open'), end: { type: 'none' } }]
  },
  {
    template: {
      key: 'skyjo', version: 1, name: 'Skyjo', scoring: 'rounds', win: 'low', end: { type: 'none' }, players: { min: 2, max: 8 },
      params: { block: true, ender: true, lowCrown: true, quick: [{ label: '\u22122', op: 'add', v: -2 }, { label: '\u22121', op: 'add', v: -1 }, { label: '+1', op: 'add', v: 1 }, { label: '+5', op: 'add', v: 5 }, { label: '+10', op: 'add', v: 10 }] }
    },
    points: [[tr('Kartenwerte', 'Card values'), tr('von −2 bis 12', 'from −2 to 12')], [tr('Aufdecken', 'Going out'), tr('wer die Runde beendet und nicht am wenigsten hat, zählt doppelt', 'whoever ends the round without the lowest score counts double')], [tr('Ende', 'End'), tr('ab 100 Punkten', 'at 100 points')], [tr('Sieger', 'Winner'), tr('die wenigsten Punkte', 'fewest points')]],
    acc: '#5fa8d3', tint: '#e1f0fa',
    text: tr('Am Ende jeder Runde zählt jeder seine Karten zusammen, von <b>−2 bis 12</b>. Wer die Runde beendet, aber nicht am wenigsten hat, zählt <b>doppelt</b>. Bei <b>100 Punkten</b> ist Schluss und die <b>wenigsten Punkte gewinnen</b>.', "At the end of each round, everyone adds up their cards, from <b>−2 to 12</b>. Whoever ends the round without the lowest score counts <b>double</b>. The game ends at <b>100 points</b> and the <b>fewest points win</b>."),
    example: [['18', tr('beendet', 'went out')], ['×2', tr('nicht am wenigsten', 'not lowest')], ['36', tr('Punkte', 'points')]],
    endOptions: [{ label: tr('Bei 100', 'At 100'), end: { type: 'target', value: 100 } }, { label: tr('Offen', 'Open'), end: { type: 'none' } }]
  }
];

const add = (label: string, v: number) => ({ label, op: 'add' as const, v });
const place = (n: number) => Array.from({ length: n }, (_, k) => ({ label: `${k + 1}.`, op: 'set' as const, v: k + 1 }));

GAMES.push(
  {
    template: { key: 'uno', version: 1, name: 'Uno', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 2, max: 8 },
      params: { winnerOnly: true, block: true, quick: [add('+5', 5), add('+10', 10), add('+20', 20), add('+50', 50)] } },
    points: [[tr('Rundensieger', 'Round winner'), tr('bekommt die Kartenwerte der anderen', 'scores the card values of everyone else')], [tr('Zahlenkarten', 'Number cards'), tr('ihr Augenwert', 'face value')], [tr('Aktionskarten', 'Action cards'), tr('20, schwarze Karten 50', 'Draw Two, Reverse, Skip 20, Wild cards 50')], [tr('Ziel', 'Goal'), tr('500 Punkte', 'first to 500 points')]],
    acc: '#ef7a5c', tint: '#fde2dc',
    text: tr('Wer seine letzte Karte ablegt, <b>gewinnt die Runde</b> und bekommt die Kartenwerte aller anderen gutgeschrieben: Zahlen zählen ihren Wert, Aktionskarten <b>20</b>, schwarze Karten <b>50</b>. Wer zuerst <b>500 Punkte</b> hat, gewinnt.', "Whoever plays their last card <b>wins the round</b> and scores the cards left in everyone else's hand: number cards at face value, action cards <b>20</b>, Wild cards <b>50</b>. First to <b>500 points</b> wins."),
    example: [['7 + 20', tr('Karten der anderen', "others' cards")], ['+50', tr('schwarze Karte', 'Wild card')], ['77', tr('für den Sieger', 'for the winner')]],
    endOptions: [{ label: tr('Bei 500', 'At 500'), end: { type: 'target', value: 500 } }, { label: tr('Offen', 'Open'), end: { type: 'none' } }]
  },
  {
    template: { key: 'scrabble', version: 1, name: 'Scrabble', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 2, max: 4 },
      params: { block: true, restTiles: true, quick: [add('+1', 1), add('+10', 10), { label: '×2', op: 'mul', v: 2 }, { label: '×3', op: 'mul', v: 3 }, add('Bingo +50', 50)] } },
    points: [[tr('Je Zug', 'Each turn'), tr('Wert des gelegten Worts', 'value of the word played')], [tr('Prämienfelder', 'Premium squares'), tr('Buchstabe oder Wort doppelt oder dreifach', 'double or triple letter or word')], [tr('Alle sieben Steine', 'Bingo'), tr('50 Punkte extra', '50 points bonus for all seven tiles')], [tr('Ende', 'End'), tr('übrige Steine werden abgezogen', 'unplayed tiles are deducted')]],
    acc: '#3fb39b', tint: '#dcf1e7',
    text: tr('Nach jedem Zug werden die <b>Buchstabenwerte des Worts</b> notiert, samt Prämienfeldern für doppelten oder dreifachen Wert. Wer alle sieben Steine auf einmal legt, bekommt <b>50 Punkte extra</b>. Am Ende zählen übrige Steine als Abzug.', "After each turn, the <b>letter values of the word</b> are written down, including premium squares for double or triple value. Playing all seven tiles at once earns a <b>50 point bonus</b>. At the end, unplayed tiles are deducted."),
    example: [['12', tr('Wortwert', 'word value')], ['×3', tr('Prämienfeld', 'premium square')], ['36', tr('Punkte', 'points')]]
  },
  {
    template: { key: 'siedler', version: 1, name: tr('Siedler', 'Catan'), scoring: 'rounds', win: 'high', end: { type: 'rounds', value: 1 }, players: { min: 2, max: 6 },
      params: { resultOnly: true, unit: 'Siegpunkte', quick: [add('\u22121', -1), add('+1', 1), add('+2', 2), { label: '10', op: 'set', v: 10 }] } },
    points: [[tr('Eintragen', 'Enter'), tr('Siegpunkte am Ende', 'victory points at the end')], [tr('Sieger', 'Winner'), tr('die meisten Siegpunkte', 'most victory points')]],
    acc: '#f0b13e', tint: '#fbecc9', group: 'result',
    text: tr('Am Ende trägt jeder seine <b>Siegpunkte</b> ein.', 'At the end, everyone enters their <b>victory points</b>.')
  },
  {
    template: { key: 'monopoly', version: 1, name: 'Monopoly', scoring: 'rounds', win: 'low', end: { type: 'rounds', value: 1 }, players: { min: 2, max: 8 },
      params: { resultOnly: true, unit: 'Platz', quick: place(6) } },
    points: [[tr('Eintragen', 'Enter'), tr('Platz am Ende', 'place at the end')], [tr('Erster', 'First'), tr('wer als Letzter übrig bleibt', 'the last player left')]],
    acc: '#3fb39b', tint: '#daf1e6', group: 'result',
    text: tr('Am Ende trägt jeder seinen <b>Platz</b> ein. Wer zuletzt übrig bleibt, ist Erster.', 'At the end, everyone enters their <b>place</b>. The last player left comes first.')
  },
  {
    template: { key: 'ergebnis', version: 1, name: tr('Anderes Spiel', 'Other game'), scoring: 'rounds', win: 'low', end: { type: 'rounds', value: 1 }, players: { min: 2, max: 8 },
      params: { resultOnly: true, unit: 'Platz', quick: place(6) } },
    points: [[tr('Eintragen', 'Enter'), tr('Platz am Ende', 'place at the end')]],
    acc: '#9a7ad6', tint: '#e7e4f7', group: 'result',
    text: tr('Am Ende trägt jeder seinen <b>Platz</b> ein.', 'At the end, everyone enters their <b>place</b>.')
  }
);

const setTo = (label: string, v: number) => ({ label, op: 'set' as const, v });
const times = (label: string, v: number) => ({ label, op: 'mul' as const, v });
const mult = (n: number) => [1, 2, 3, 4, 5].map(k => k * n);
const rest = { label: 'Ausgleich', op: 'rest' as const, v: 0 };

GAMES.push(
  {
    template: { key: 'kniffel', version: 1, name: tr('Kniffel', 'Yahtzee'), scoring: 'categories', win: 'high', end: { type: 'categories' }, players: { min: 1, max: 8 },
      params: { block: true, bonus: { at: 63, value: 35 }, categories: [
        { label: 'Einser', section: 'up', quick: mult(1) }, { label: 'Zweier', section: 'up', quick: mult(2) }, { label: 'Dreier', section: 'up', quick: mult(3) },
        { label: 'Vierer', section: 'up', quick: mult(4) }, { label: 'Fünfer', section: 'up', quick: mult(5) }, { label: 'Sechser', section: 'up', quick: mult(6) },
        { label: 'Dreierpasch', section: 'low', range: [5, 30] }, { label: 'Viererpasch', section: 'low', range: [5, 30] }, { label: 'Full House', section: 'low', fixed: 25 },
        { label: 'Kleine Straße', section: 'low', fixed: 30 }, { label: 'Große Straße', section: 'low', fixed: 40 }, { label: 'Kniffel', section: 'low', fixed: 50 },
        { label: 'Chance', section: 'low', range: [5, 30] }, ...(isEn ? [{ label: 'Yahtzee Bonus', section: 'low' as const, quick: mult(100), extra: true }] : [])] } },
    points: [[tr('Pro Zug', 'Each turn'), tr('bis zu drei Würfe, dann ein Feld ausfüllen', 'up to three rolls, then fill in one box')], [tr('Oben', 'Upper section'), tr('nur die passenden Augen zählen', 'only matching dice count')], [tr('Bonus', 'Bonus'), tr('35 Punkte ab 63 oben', '35 points for 63 or more in the upper section')], [tr('Kategorien', 'Categories'), tr('im Menü der Partie anpassbar', 'adjustable in the game menu')], ...(isEn ? [['Yahtzee Bonus', '100 for each extra Yahtzee'] as [string, string]] : [])],
    acc: '#3fb39b', tint: '#dff1ee', text: '', example: [['3×', tr('Vierer', 'Fours')], ['12', tr('Punkte', 'points')], ['+35', tr('ab 63 oben', '63 or more upper')]]
  },
  {
    // Qwixx: jeder kreuzt auf dem eigenen Zettel, am Ende werden nur die Kreuze je Reihe und die Fehlwürfe eingetragen
    template: { key: 'qwixx', version: 1, name: 'Qwixx', scoring: 'rounds', win: 'high', end: { type: 'rounds', value: 1 }, players: { min: 1, max: 8 },
      params: { resultOnly: true, unit: 'Punkte', sheet: [
        { key: 'rot', label: 'Rot', color: '#ef7a5c', max: 12 }, { key: 'gelb', label: 'Gelb', color: '#f0b13e', max: 12 },
        { key: 'gruen', label: 'Grün', color: '#5fbf8f', max: 12 }, { key: 'blau', label: 'Blau', color: '#6ea3e0', max: 12 },
        { key: 'fehl', label: 'Fehlwürfe', color: '#8f8aa8', max: 4, per: -5 }] } },
    points: [[tr('Kreuze', 'Crosses'), tr('zählen je Farbe gestaffelt: 1, 3, 6, 10 und so weiter, zwölf Kreuze bringen 78', 'score per color on a sliding scale: 1, 3, 6, 10 and so on, twelve crosses score 78')], [tr('Schloss', 'Lock'), tr('zählt als Kreuz und geht erst ab fünf Kreuzen in der Reihe', 'counts as a cross and needs at least five crosses in the row')],
      [tr('Fehlwurf', 'Penalty'), tr('kostet 5 Punkte', 'costs 5 points')], [tr('Ende', 'End'), tr('beim vierten Fehlwurf oder sobald zwei Reihen geschlossen sind', 'at the fourth penalty or once two rows are locked')], [tr('Sieger', 'Winner'), tr('die meisten Punkte', 'most points')]],
    acc: '#ef7a5c', tint: '#fde4d6', text: '', example: [['7', tr('Kreuze in Grün', 'crosses in green')], ['28', tr('Punkte', 'points')]]
  },
  {
    template: { key: 'phase10', version: 1, name: 'Phase 10', scoring: 'rounds', win: 'low', end: { type: 'none' }, players: { min: 2, max: 6 },
      params: { phases: true, block: true, quick: [setTo('Raus', 0), add('+5', 5), add('+10', 10), add('+15', 15), add('+25', 25)] } },
    points: [[tr('Je Runde', 'Each round'), tr('eigene Phase auslegen und abhaken', 'lay down your phase and check it off')], [tr('Handkarten', 'Cards in hand'), tr('1 bis 9 zählen 5, 10 bis 12 zählen 10, Aussetzen 15, Joker 25', '1 to 9 score 5, 10 to 12 score 10, Skip 15, Wild 25')], [tr('Sieger', 'Winner'), tr('wer zuerst Phase 10 schafft', 'first to complete phase 10')]],
    acc: '#f0b13e', tint: '#fdeccc', text: ''
  },
  {
    template: { key: 'schafkopf', version: 1, name: 'Schafkopf', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 4, max: 4 },
      params: { zeroSum: true, block: true, deal: 'schafkopf', tarif: [10, 50], quick: [add('\u221220', -20), add('\u221210', -10), add('+10', 10), add('+20', 20), rest] } },
    points: [['Sauspiel', tr('das Paar gewinnt den Tarif, die anderen zahlen', 'the pair wins the rate, the others pay')], [tr('Wenz und Solo', 'Wenz and Solo'), tr('der Spieler kassiert von allen drei', 'the player collects from all three')], [tr('Schneider und Laufende', 'Schneider and Laufende'), tr('erhöhen den Tarif', 'raise the rate')], [tr('Summe', 'Total'), tr('jede Runde ergibt zusammen 0', 'every round adds up to 0')]],
    acc: '#7cb85a', tint: '#e6f0dc', text: '', example: [['+20', 'Sauspiel'], ['+10', 'Schneider'], ['+30', tr('je Gewinner', 'per winner')]]
  },
  {
    template: { key: 'doppelkopf', version: 1, name: 'Doppelkopf', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 4, max: 5 },
      params: { zeroSum: true, block: true, deal: 'doko', quick: [add('\u22121', -1), add('+1', 1), add('+3', 3), times('×3', 3), rest] } },
    points: [[tr('Gewinner', 'Winners'), tr('bekommen den Spielwert', 'get the game value')], [tr('Verlierer', 'Losers'), tr('bekommen ihn abgezogen', 'have it deducted')], [tr('Ansagen', 'Announcements'), tr('Re, Kontra und Absagen erhöhen den Wert', 'Re, Kontra and further announcements raise the value')], ['Solo', tr('der Solist zählt dreifach', 'the soloist counts triple')], [tr('Summe', 'Total'), tr('jede Runde ergibt zusammen 0', 'every round adds up to 0')]],
    acc: '#9a7ad6', tint: '#e7e4f7', text: '', example: [['2', tr('Spielwert', 'Game value')], ['×3', 'Solo'], ['+6', tr('Solist', 'soloist')]]
  },
  {
    template: { key: 'binokel', version: 1, name: 'Binokel', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 3, max: 4 },
      params: { block: true, bidder: true, split: [
        { key: 'meld', label: 'Meldung', phase: 'Meldungen', quick: [add('+20', 20), add('+40', 40), add('+60', 60), add('+100', 100), add('+150', 150)] },
        { key: 'play', label: 'Stiche', phase: 'Stiche', quick: [add('+10', 10), add('+20', 20), add('+50', 50), times('Abgehen', -1), times('Verfehlt', -2)] }] } },
    points: [[tr('Reizen', 'Bidding'), tr('wer am höchsten bietet, spielt', 'the highest bidder plays')], [tr('Meldung', 'Meld'), tr('wird vor dem Ausspielen geschrieben', 'is written down before play')], [tr('Stiche', 'Tricks'), tr('kommen nach dem Spiel dazu', 'are added after play')], [tr('Abgehen', 'Concede'), tr('vor dem Spiel aufgeben, das Gebot zählt einfach negativ', 'give up before play, the bid counts once negative')], [tr('Gebot verfehlt', 'Bid missed'), tr('die Meldung zählt nicht, das Gebot doppelt negativ', 'the meld does not count, the bid counts double negative')], [tr('Ziel', 'Goal'), tr('1000 Punkte', '1000 points')]],
    acc: '#f09a4a', tint: '#fbe9d6', text: '', example: [['80', tr('Meldung', 'Meld')], ['+170', tr('Stiche', 'Tricks')], ['250', tr('Punkte', 'points')]],
    endOptions: [{ label: tr('Bei 1000', 'At 1000'), end: { type: 'target', value: 1000 } }, { label: tr('Bei 1500', 'At 1500'), end: { type: 'target', value: 1500 } }, { label: tr('Offen', 'Open'), end: { type: 'none' } }]
  }
);

GAMES.push({
  template: { key: 'arschloch', version: 1, name: tr('Arschloch', 'President'), scoring: 'rank', win: 'high', end: { type: 'none' }, players: { min: 3, max: 8 } },
  points: [[tr('Jede Runde', 'Each round'), tr('wer zuerst alle Karten los ist, wird Präsident', 'first to get rid of all cards becomes President')], [tr('Rollen', 'Roles'), tr('Präsident, Vize, Bürger, Vize-Arschloch, Arschloch', 'President, Vice President, Neutral, Vice Scum, Scum')],
    [tr('Punkte', 'points'), '+2, +1, 0, −1, −2'], [tr('Nächste Runde', 'Next round'), tr('das Arschloch gibt und muss dem Präsidenten seine besten Karten geben', 'the Scum deals and must give the President their best cards')]],
  acc: '#bba8e6', tint: '#ece6fb', text: '', example: [['+2', tr('Präsident', 'President')], ['0', tr('Bürger', 'Neutral')], ['−2', tr('Arschloch', 'Scum')]],
  endOptions: [{ label: tr('Offen', 'Open'), end: { type: 'none' } }, { label: tr('10 Runden', '10 rounds'), end: { type: 'rounds', value: 10 } }, { label: tr('20 Runden', '20 rounds'), end: { type: 'rounds', value: 20 } }]
});

// Tisch-Modus: Leben verlieren und Deckel verteilen, eingetragen direkt am Tisch
GAMES.push({
  template: { key: 'schwimmen', version: 1, name: 'Schwimmen', scoring: 'lives', win: 'high', end: { type: 'none' }, players: { min: 2, max: 9 }, params: { lives: 3 } },
  points: [[tr('Ziel', 'Goal'), tr('31 in einer Farbe, drei Gleiche zählen 30½', '31 in one suit, three of a kind count 30½')], [tr('Rundenende', 'End of round'), tr('das schwächste Blatt kostet ein Leben', 'the weakest hand costs a life')], [tr('Ohne Leben', 'No lives left'), tr('man schwimmt und spielt weiter', 'you swim and keep playing')],
    ['Feuer', tr('drei Asse, alle anderen verlieren ein Leben', 'three aces, everyone else loses a life')], [tr('Sieger', 'Winner'), tr('wer als Letzter übrig bleibt', 'the last player left')]],
  acc: '#5fa8d3', tint: '#e2eff8', text: ''
});
GAMES.push({
  template: { key: 'schocken', version: 1, name: 'Schocken', scoring: 'tokens', win: 'low', end: { type: 'none' }, players: { min: 2, max: 10 }, params: { tokens: 13 } },
  points: [[tr('Verlierer', 'Losers'), tr('bekommt so viele Deckel, wie der Wurf des Siegers wert ist', "gets as many lids as the winner's roll is worth")], [tr('Leere Mitte', 'Empty middle'), tr('der Sieger gibt eigene Deckel ab', 'the winner hands over their own lids')],
    ['Schock aus', tr('alle Deckel auf einmal', 'all lids at once')], [tr('Hälfte', 'Half'), tr('verliert, wer alle Deckel hat', 'lost by whoever has all the lids')], [tr('Partie', 'Game'), tr('verliert, wer zwei Hälften verliert, sonst entscheidet das Finale', 'lost by whoever loses two halves, otherwise the final decides')]],
  acc: '#d9634a', tint: '#fde6df', text: ''
});

// Chic: wie Schocken, in der zweiten Phase gehen Deckel zurück in die Mitte; rausschicken und Chic aus dem Rohr
GAMES.push({
  template: { key: 'chic', version: 1, name: 'Chic', scoring: 'tokens', win: 'low', end: { type: 'none' }, players: { min: 2, max: 10 }, params: { tokens: 13, phase2: 'return', chic: true, halves: 1 } },
  points: [[tr('Erste Phase', 'First phase'), tr('Verlierer nehmen Deckel aus der Mitte', 'losers take lids from the middle')], [tr('Zweite Phase', 'Second phase'), tr('Sieger spielen Deckel zurück, wer keine mehr hat, ist raus', 'winners give lids back, no lids left and you are out')],
    [tr('Rausschicken', 'Sending out'), tr('wer sich rausschickt, ist mit allen Deckeln raus und kann nicht mehr verlieren', 'whoever sends themselves out is out with all lids and can no longer lose')], ['Chic aus dem Rohr', tr('verliert sofort und zahlt die Runde, gespielt wird weiter', 'loses at once and pays the round, play goes on')],
    [tr('Verloren', 'Lost'), tr('wer am Ende als Einziger noch Deckel hat, zahlt', 'the last one still holding lids pays')]],
  acc: '#d9634a', tint: '#fde6df', text: ''
});

// Skat: Alleinspieler antippen (die anderen bekommen 0), dann Spielwert; verloren zählt doppelt negativ
GAMES.push({
  template: { key: 'skat', version: 1, name: 'Skat', scoring: 'rounds', win: 'high', end: { type: 'none' }, players: { min: 3, max: 4 },
    params: { winnerOnly: true, soloPrompt: 'Wer spielt?', dealer: true, block: true, skatCalc: true,
      quick: [{ label: 'Null 23', op: 'set', v: 23 }, { label: 'Null Hand 35', op: 'set', v: 35 }, { label: 'Null ouvert 46', op: 'set', v: 46 }, times('Verloren', -2)] } },
  points: [[tr('Reizen', 'Bidding'), tr('wer am höchsten reizt, spielt allein', 'the highest bidder plays alone')], [tr('Spielwert', 'Game value'), tr('Grundwert mal Spitzen und Stufen', 'base value times matadors and multipliers')], [tr('Grundwerte', 'Base values'), tr('Karo 9, Herz 10, Pik 11, Kreuz 12, Grand 24', 'Diamonds 9, Hearts 10, Spades 11, Clubs 12, Grand 24')],
    ['Null', tr('23, Hand 35, ouvert 46, ouvert Hand 59', '23, Hand 35, Ouvert 46, Ouvert Hand 59')], [tr('Verloren', 'Lost'), tr('doppelter Spielwert wird abgezogen', 'double the game value is deducted')], [tr('Eingepasst', 'Passed in'), tr('alle passen, niemand schreibt', 'everyone passes, nobody scores')]],
  acc: '#5b5a8f', tint: '#e4e3f2', text: '', example: [[tr('Kreuz', 'Clubs'), tr('Grundwert 12', 'base value 12')], ['×3', tr('mit 2, Spiel 3', 'with 2, game 3')], ['36', tr('Punkte', 'points')]],
  endOptions: [{ label: tr('36 Spiele', '36 deals'), end: { type: 'rounds', value: 36 } }, { label: tr('48 Spiele', '48 deals'), end: { type: 'rounds', value: 48 } }, { label: tr('Offen', 'Open'), end: { type: 'none' } }]
});

/** Spielarten für die Startseite, in dieser Reihenfolge */
export type Family = 'karten' | 'wuerfel' | 'brett';
export const FAMILIES: { id: Family; label: string }[] = [{ id: 'karten', label: tr('Kartenspiele', 'Card games') }, { id: 'wuerfel', label: tr('Würfelspiele', 'Dice games') }, { id: 'brett', label: tr('Brett- und Legespiele', 'Board and tile games') }];
// Skyjo steht nicht mehr zur Wahl (ein normaler Block reicht); die Regeln bleiben für alte Partien und Kopien
const FAMILY: Record<string, Family> = {
  wizard: 'karten', romme: 'karten', uno: 'karten', phase10: 'karten', schafkopf: 'karten', doppelkopf: 'karten', binokel: 'karten',
  arschloch: 'karten', schwimmen: 'karten', skat: 'karten', kniffel: 'wuerfel', qwixx: 'wuerfel', schocken: 'wuerfel', chic: 'wuerfel', scrabble: 'brett', siedler: 'brett', monopoly: 'brett'
};
for (const d of GAMES) d.family = FAMILY[d.template.key];
// Geber anzeigen (Wizard zeigt ihn immer)
for (const k of ['romme', 'schafkopf', 'doppelkopf', 'skat', 'uno', 'phase10', 'arschloch', 'binokel']) { const d = GAMES.find(x => x.template.key === k)!; d.template.params = { ...d.template.params, dealer: true }; }

export const gameDef = (key: string): GameDef | undefined => GAMES.find(g => g.template.key === key);
