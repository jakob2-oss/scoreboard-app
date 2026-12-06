/**
 * Sprüche des Otters. Drei Stufen: brav (freundlich), frech (kleine Sticheleien), atzig (lässig, trocken, knapp).
 * Kurz, ohne Erklärungen; {name} ist die Person, um die es geht. Reine Daten und eine Auswahlfunktion.
 */
import type { QuipLevel } from '../lib/modes';
import { isEn } from '../i18n';

export type QuipEvent = 'win' | 'close' | 'blowout' | 'last' | 'roundZero' | 'kniffel' | 'verfehlt' | 'chicRohr' | 'rausgeschickt' | 'schockAus' | 'skatLost' | 'skyjoDouble';

const Q: Record<QuipEvent, Record<QuipLevel, string[]>> = {
  win: {
    brav: ['Glückwunsch, {name}!', 'Starke Partie, {name}.', 'Verdient gewonnen, {name}.'],
    frech: ['{name} gewinnt. Die anderen üben noch.', '{name} räumt ab, der Rest räumt auf.', 'Applaus für {name}. Widerwillig, aber Applaus.', '{name} gewinnt und wird es allen erzählen.'],
    atzig: ['{name}. Mehr gibt es nicht zu sagen.', 'Sauber, {name}.', '{name} macht das einfach.', 'Läuft bei {name}.', '{name} gewinnt. Ganz ruhig.']
  },
  close: {
    brav: ['Knapper ging es kaum.', 'Ganz knapp, aber verdient.'],
    frech: ['Knapp ist auch gewonnen. Sagt {name}.', 'Ein Punkt Vorsprung, aber {name} feiert wie zehn.'],
    atzig: ['Haarscharf, {name}.', 'Auf den letzten Metern, {name}.']
  },
  blowout: {
    brav: ['Ein deutlicher Sieg für {name}.'],
    frech: ['Das war keine Partie, das war eine Vorführung.', '{name} hat niemanden mitspielen lassen.'],
    atzig: ['Klare Sache. {name}.', '{name} war allein auf dem Platz.']
  },
  last: {
    brav: ['{name}, nächstes Mal klappt es.', 'Kopf hoch, {name}.'],
    frech: ['{name} hat heute großzügig verloren.', '{name}, letzter Platz ist auch ein Platz.', '{name} spielt auf Revanche.'],
    atzig: ['{name} lässt heute den anderen den Vortritt.', '{name}, das war wohl nichts.', '{name} kommt wieder.']
  },
  roundZero: {
    brav: ['{name} ist raus.'],
    frech: ['{name} ist raus, der Rest zählt Strafpunkte.', '{name} legt ab. Die anderen zählen Karten.'],
    atzig: ['{name} legt ab. Fertig.', 'Hand leer, {name}.']
  },
  kniffel: {
    brav: ['Kniffel für {name}!'],
    frech: ['{name} würfelt Kniffel. Alle anderen: neidisch.', 'Kniffel! {name} grinst jetzt den ganzen Abend.'],
    atzig: ['Fünf gleiche. {name}.', 'Kniffel. {name} tut so, als wäre nichts.']
  },
  verfehlt: {
    brav: ['Knapp vorbei, {name}.'],
    frech: ['{name} hat sich verzockt.', 'Zu hoch gereizt, {name}.'],
    atzig: ['Hoch gepokert, {name}.', 'Gewagt, {name}. Leider nein.']
  },
  chicRohr: {
    brav: ['{name} zahlt die Runde.'],
    frech: ['Chic aus dem Rohr! {name} zahlt, Prost.', '{name} gibt einen aus. Freiwillig war das nicht.'],
    atzig: ['{name} gibt einen aus. Ehrensache.', 'Runde auf {name}.']
  },
  rausgeschickt: {
    brav: ['{name} ist raus.'],
    frech: ['{name} macht sich aus dem Staub.', '{name} ist raus und lacht.'],
    atzig: ['{name} ist raus. Ganz entspannt.', 'Tschüss, {name}.']
  },
  schockAus: {
    brav: ['Schock aus für {name}.'],
    frech: ['Schock aus! {name} sammelt jetzt Deckel.', '{name} bekommt alle Deckel. Alle.'],
    atzig: ['Alle Deckel zu {name}.', 'Schock aus. {name} nimmt es gelassen.']
  },
  skatLost: {
    brav: ['Das ging daneben, {name}.'],
    frech: ['{name} hat sich verreizt.', 'Mutig, {name}. Aber nein.'],
    atzig: ['Verreizt, {name}. Passiert.', 'Großes Spiel, kleiner Ertrag, {name}.']
  },
  skyjoDouble: {
    brav: ['Doppelt für {name}.'],
    frech: ['{name} beendet und zahlt doppelt. Autsch.', 'Zu früh gefreut, {name}. Doppelt.'],
    atzig: ['Zu früh aufgedeckt, {name}.', 'Doppelt, {name}. Hätte man wissen können.']
  }
};

/** Englische Sprüche, sinngemäß statt wörtlich; gleiche Anzahl je Stufe */
const Q_EN: Record<QuipEvent, Record<QuipLevel, string[]>> = {
  win: {
    brav: ['Congratulations, {name}!', 'Great game, {name}.', 'Well deserved, {name}.'],
    frech: ['{name} wins. The others are still practicing.', '{name} cleans up, the rest clean up after.', 'A round of applause for {name}. Reluctant, but applause.', '{name} wins and will tell everyone about it.'],
    atzig: ['{name}. Nothing more to say.', 'Smooth, {name}.', '{name} just does it.', '{name} is on a roll.', '{name} wins. No big deal.']
  },
  close: {
    brav: ['That could hardly have been closer.', 'By a whisker, but deserved.'],
    frech: ['A win is a win. Says {name}.', 'One point ahead, and {name} celebrates like it was ten.'],
    atzig: ['By a hair, {name}.', 'Right at the finish line, {name}.']
  },
  blowout: {
    brav: ['A clear win for {name}.'],
    frech: ['That was not a game, that was a demonstration.', '{name} did not let anyone else play.'],
    atzig: ['No contest. {name}.', '{name} had the table to themselves.']
  },
  last: {
    brav: ['{name}, next time it will work out.', 'Chin up, {name}.'],
    frech: ['{name} lost very generously today.', '{name}, last place is still a place.', '{name} is playing for the rematch.'],
    atzig: ['{name} let everyone else go first today.', '{name}, not your day.', '{name} will be back.']
  },
  roundZero: {
    brav: ['{name} is out.'],
    frech: ['{name} is out, the rest count penalty points.', '{name} goes out. The others count cards.'],
    atzig: ['{name} goes out. Done.', 'Empty hand, {name}.']
  },
  kniffel: {
    brav: ['Yahtzee for {name}!'],
    frech: ['{name} rolls a Yahtzee. Everyone else: jealous.', 'Yahtzee! {name} will be grinning all night.'],
    atzig: ['Five of a kind. {name}.', 'Yahtzee. {name} acts like it is nothing.']
  },
  verfehlt: {
    brav: ['Just missed, {name}.'],
    frech: ['{name} overplayed their hand.', 'Bid too high, {name}.'],
    atzig: ['Big bet, {name}.', 'Bold, {name}. Sadly no.']
  },
  chicRohr: {
    brav: ['{name} pays for the round.'],
    frech: ['Chic aus dem Rohr! {name} pays, cheers.', '{name} buys a round. Not exactly by choice.'],
    atzig: ['{name} buys a round. Matter of honor.', 'This round is on {name}.']
  },
  rausgeschickt: {
    brav: ['{name} is out.'],
    frech: ['{name} slips away.', '{name} is out and laughing.'],
    atzig: ['{name} is out. Totally relaxed.', 'Bye, {name}.']
  },
  schockAus: {
    brav: ['Schock out for {name}.'],
    frech: ['Schock out! {name} is collecting lids now.', '{name} gets all the lids. All of them.'],
    atzig: ['All lids to {name}.', 'Schock out. {name} takes it calmly.']
  },
  skatLost: {
    brav: ['That did not work out, {name}.'],
    frech: ['{name} overbid.', 'Brave, {name}. But no.'],
    atzig: ['Overbid, {name}. Happens.', 'Big game, small return, {name}.']
  },
  skyjoDouble: {
    brav: ['Double for {name}.'],
    frech: ['{name} goes out and pays double. Ouch.', 'Celebrated too soon, {name}. Double.'],
    atzig: ['Revealed too early, {name}.', 'Double, {name}. Could have seen that coming.']
  }
};

/** Spruch für ein Ereignis; seed wählt stabil eine Variante (z. B. Partie-ID), ohne seed zufällig */
export function quip(e: QuipEvent, level: QuipLevel, name: string, seed?: string): string {
  const pool = (isEn ? Q_EN : Q)[e][level];
  const i = seed === undefined ? Math.floor(Math.random() * pool.length) : [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % pool.length;
  return pool[i].replace(/\{name\}/g, name);
}
