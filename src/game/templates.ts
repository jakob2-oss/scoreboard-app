import { LOCALE, plural, tr } from '../i18n';
import { gameDef } from './games';
import type { Category, End, QuickKey, Scoring, Template, Win } from '../model/types';
import type { Clock } from '../lib/id';

/** Mögliche Zählschritte im freien Spiel; höchstens drei gleichzeitig (sechs Tasten). */
export const STEP_CHOICES = [1, 2, 5, 10, 20, 25, 50, 100];
export const MAX_STEPS = 3;
export const DEFAULT_STEPS = [1, 5, 10];

export interface FreeConfig {
  name: string;
  win: Win;
  end: End;
  steps: number[];
  /** Beim Start als Vorlage speichern */
  save: boolean;
  /** Notizfelder neben den Punkten */
  notes: string[];
  /** Aussehen eigener Spiele */
  look?: { color: string; pattern: string };
  /** Rundenspiel oder Endwertung (nur das Ergebnis am Ende) */
  mode: 'rounds' | 'result';
  /** Endwertung: gewertet nach Punkten oder Platz */
  unit: 'Punkte' | 'Platz';
  /** Rundenspiel: Punkte je Runde, zwei Werte je Runde (Summe) oder Rang je Runde */
  kind: Kind;
  /** Namen der zwei Werte (bei kind 'split') */
  splitNames: [string, string];
  /** Jede Runde ergibt zusammen 0 (mit Taste „Ausgleich“) */
  zeroSum: boolean;
  /** Eigene Schnelltasten */
  keys: QuickKey[];
  /** Tisch-Modus: Leben je Spieler bzw. Deckel in der Mitte (0 = Standard) */
  start: number;
  /** Tisch-Modus, Phasen: Schwimmen nach dem letzten Leben; Hälften bis zum Verlieren */
  swim: boolean;
  halves: number;
  /** Zweite Phase bei leerer Mitte: weitergeben (Schocken) oder zurück in die Mitte (Chic) */
  phase2: 'pass' | 'return';
  /** Kategorien-Zettel (Kopien von Kniffel): Zeilen und Bonus für oben */
  cats: Category[];
  bonus: { at: number; value: number } | null;
  /** Spielart auf der Startseite (leer: nur bei den eigenen Spielen) */
  family: 'karten' | 'wuerfel' | 'brett' | null;
}

export type Kind = 'points' | 'split' | 'rank' | 'lives' | 'tokens';
export const isTableKind = (k: Kind) => k === 'lives' || k === 'tokens';
export const TABLE_START = { lives: 3, tokens: 13 } as const;
export const MAX_KEYS = 3;

/** Wertung je Runde: ändert die Art nur bei normalen Rundenspielen (Wizard und Kniffel bleiben, wie sie sind) */
function kindRules(cfg: FreeConfig, prev?: Template): { scoring?: Scoring; params: Record<string, unknown> } {
  if (prev && !['rounds', 'rank', 'lives', 'tokens'].includes(prev.scoring)) return { params: {} };
  const off = { split: undefined, zeroSum: undefined, lives: undefined, tokens: undefined, swim: undefined, halves: undefined, phase2: undefined };
  if (cfg.mode === 'result') return { scoring: 'rounds', params: off };
  if (cfg.kind === 'rank') return { scoring: 'rank', params: off };
  if (cfg.kind === 'lives') return { scoring: 'lives', params: { ...off, lives: cfg.start > 0 ? cfg.start : TABLE_START.lives, swim: cfg.swim ? undefined : false } };
  if (cfg.kind === 'tokens') return { scoring: 'tokens', params: { ...off, tokens: cfg.start > 0 ? cfg.start : TABLE_START.tokens, halves: cfg.halves && cfg.halves !== 2 ? cfg.halves : undefined, phase2: cfg.phase2 === 'return' ? 'return' : undefined } };
  if (cfg.kind === 'split') {
    const old = prev?.params?.split;
    const names = cfg.splitNames.map((n, i) => n.trim() || (i ? tr('Zweiter Wert', 'Second value') : tr('Erster Wert', 'First value')));
    return { scoring: 'rounds', params: { ...off, split: names.map((n, i) => ({ key: old?.[i]?.key ?? (i ? 'b' : 'a'), label: n, phase: n, ...(old?.[i]?.quick ? { quick: old[i].quick } : {}) })) } };
  }
  return { scoring: 'rounds', params: { ...off, zeroSum: cfg.zeroSum || undefined } };
}

const PLACE_KEYS = Array.from({ length: 6 }, (_, k) => ({ label: `${k + 1}.`, op: 'set' as const, v: k + 1 }));
/** Regeln, die sich aus der Art (Runden oder Endwertung) ergeben */
function modeRules(cfg: FreeConfig): Pick<Template, 'win' | 'end'> & { params: Record<string, unknown> } {
  if (cfg.mode !== 'result') return { win: cfg.win, end: cfg.end, params: { resultOnly: undefined, unit: undefined, quick: undefined } };
  const place = cfg.unit === 'Platz';
  return { win: place ? 'low' : cfg.win, end: { type: 'rounds', value: 1 }, params: { resultOnly: true, unit: cfg.unit, quick: place ? PLACE_KEYS : undefined } };
}
/** Rang und Tisch-Modus legen fest, wer gewinnt */
const table = (s?: Scoring) => s === 'lives' || s === 'tokens';
const winOf = (s: Scoring | undefined, win: 'high' | 'low'): 'high' | 'low' => (s === 'rank' || s === 'lives' ? 'high' : s === 'tokens' ? 'low' : win);
const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export const defaultFreeConfig = (): FreeConfig => ({ name: '', win: 'high', end: { type: 'none' }, steps: [...DEFAULT_STEPS], save: false, notes: [], mode: 'rounds', unit: 'Punkte', kind: 'points', splitNames: ['', ''], zeroSum: false, keys: [], start: 0, swim: true, halves: 2, phase2: 'pass', family: null, cats: [], bonus: null });

export function fallbackName(date = new Date()): string {
  return tr('Schnelles Spiel vom ', 'Quick game on ') + date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric' });
}

/** Aus den Einstellungen des freien Spiels eine eigene Vorlage machen (eigener Schlüssel, eigene Statistik). */
/** Festes Spiel als eigenes Spiel kopieren (eigener Schlüssel, Regeln und Bild des Originals) */
/** Spielart eines festen Spiels (für Kopien) */
const familyOf = (key: string) => gameDef(key)?.family;

export function copyAsOwn(t: Template, clock: Clock): Template {
  const now = clock.now();
  return { ...structuredClone(t), key: clock.uid(), version: 1, name: tr(`${t.name} eigen`, `My ${t.name}`), custom: true,
    params: { ...structuredClone(t.params ?? {}), base: t.key, ...(familyOf(t.key) ? { family: familyOf(t.key) } : {}) }, createdAt: now, updatedAt: now, lastUsedAt: null };
}

export function makeFreeTemplate(cfg: FreeConfig, clock: Clock): Template {
  const t = clock.now();
  const steps = [...new Set(cfg.steps)].filter(n => n > 0).sort((a, b) => a - b).slice(0, MAX_STEPS);
  const m = modeRules(cfg), k = kindRules(cfg);
  return {
    key: clock.uid(), version: 1, name: cfg.name.trim() || fallbackName(new Date(t)), scoring: k.scoring ?? 'rounds', win: winOf(k.scoring, m.win),
    end: table(k.scoring) ? { type: 'none' } : m.end, players: { min: cfg.kind === 'rank' ? 3 : table(k.scoring) ? 2 : 1, max: table(k.scoring) ? 10 : 8 },
    params: clean({ steps: steps.length ? steps : [...DEFAULT_STEPS], family: cfg.family ?? undefined, ...(cfg.notes.length ? { notes: [...cfg.notes] } : {}), ...(cfg.look ? { look: cfg.look } : {}), ...m.params, ...k.params,
      keys: cfg.keys.length && cfg.mode !== 'result' && cfg.kind !== 'rank' && !isTableKind(cfg.kind) ? cfg.keys.slice(0, MAX_KEYS) : undefined }),
    custom: true, createdAt: t, updatedAt: t, lastUsedAt: null
  };
}

/** Freies Spiel bearbeiten: Einstellungen übernehmen, Schlüssel bleibt (Statistik bleibt zusammen), Version steigt bei Änderung */
export function updateFreeTemplate(t: Template, cfg: FreeConfig, clock: Clock): Template {
  const steps = [...new Set(cfg.steps)].filter(n => n > 0).sort((a, b) => a - b).slice(0, MAX_STEPS);
  // Art und Wertung nur neu setzen, wenn sie sich ändern; sonst bleiben Schnelltasten und Einheit
  // (z. B. bei Kopien fester Spiele wie Siedler oder Rommé) erhalten
  const cur = configOf(t);
  const m = cur.mode !== cfg.mode || cur.unit !== cfg.unit ? modeRules(cfg)
    : { win: cfg.mode === 'result' && cfg.unit === 'Platz' ? t.win : cfg.win, end: cfg.mode === 'result' ? t.end : cfg.end, params: {} };
  const k = kindRules(cfg, t);
  const params = t.scoring === 'categories' ? catParams(t, cfg) : clean({ ...t.params, steps: steps.length ? steps : [...DEFAULT_STEPS], family: cfg.family ?? undefined, notes: [...cfg.notes], ...(cfg.look ? { look: cfg.look } : {}), ...m.params, ...k.params,
    keys: cfg.keys.length && cfg.mode !== 'result' && cfg.kind !== 'rank' && !isTableKind(cfg.kind) ? cfg.keys.slice(0, MAX_KEYS) : undefined });
  const scoring = k.scoring ?? t.scoring;
  const next: Template = { ...t, name: cfg.name.trim() || t.name, scoring, win: winOf(scoring, m.win), end: table(scoring) ? { type: 'none' } : m.end, params,
    players: scoring === 'rank' ? { ...t.players, min: Math.max(3, t.players.min) } : table(scoring) ? { min: 2, max: 10 } : t.players };
  const same = JSON.stringify([next.name, next.scoring, next.win, next.end, next.params, next.players]) === JSON.stringify([t.name, t.scoring, t.win, t.end, t.params, t.players]);
  return same ? t : { ...next, version: t.version + 1, updatedAt: clock.now() };
}

/** Kategorien-Zettel: nur Kategorien, Bonus, Spielart und Aussehen ändern sich */
function catParams(t: Template, cfg: FreeConfig) {
  const { bonus: _b, ...rest } = t.params ?? {};
  const b = cfg.bonus && cfg.bonus.at > 0 && cfg.bonus.value > 0 ? { bonus: { ...cfg.bonus } } : {};
  return clean({ ...rest, family: cfg.family ?? undefined, ...(cfg.look ? { look: cfg.look } : {}), categories: cleanCats(cfg.cats), ...b });
}

/** Einstellungen eines eigenen Spiels zum Bearbeiten */
export const configOf = (t: Template): FreeConfig => ({ name: t.name, win: t.win, end: t.end, steps: [...stepsOf(t)], save: true, notes: [...(t.params?.notes ?? [])], look: t.params?.look,
  mode: t.params?.resultOnly ? 'result' : 'rounds', unit: t.params?.unit === 'Platz' ? 'Platz' : 'Punkte',
  kind: t.scoring === 'rank' || t.scoring === 'lives' || t.scoring === 'tokens' ? t.scoring : t.params?.split?.length === 2 ? 'split' : 'points',
  start: t.params?.lives ?? t.params?.tokens ?? 0, swim: t.params?.swim !== false, halves: t.params?.halves ?? 2, phase2: t.params?.phase2 === 'return' ? 'return' : 'pass', family: t.params?.family ?? null,
  splitNames: [t.params?.split?.[0]?.label ?? '', t.params?.split?.[1]?.label ?? ''], zeroSum: !!t.params?.zeroSum, keys: [...(t.params?.keys ?? [])],
  cats: structuredClone(t.params?.categories ?? []), bonus: t.params?.bonus ? { ...t.params.bonus } : null });

// ---------------------------------------------------------------- Kategorien (eigene Kniffel-Varianten)

/** Wie eine Kategorie gewertet wird: Vielfache (Einser bis Sechser), fester Wert, Spanne oder frei */
export type CatKind = 'mult' | 'fixed' | 'range' | 'free';
export const MAX_SPAN = 60;
export function catKind(c: Category): CatKind {
  if (c.quick?.length) return 'mult';
  if (c.fixed) return 'fixed';
  if (c.range) return 'range';
  return 'free';
}
/** Kategorie auf eine Wertungsart umstellen, mit passenden Startwerten */
export function withKind(c: Category, kind: CatKind): Category {
  const { quick: _q, fixed: _f, range: _r, ...base } = c;
  if (kind === 'mult') return { ...base, quick: multOf(c.quick?.[0] ?? 1) };
  if (kind === 'fixed') return { ...base, fixed: c.fixed ?? 25 };
  if (kind === 'range') return { ...base, range: c.range ?? [5, 30] };
  return base;
}
export const multOf = (n: number) => [1, 2, 3, 4, 5].map(k => k * n);
/** Leere Namen und ungültige Werte entfernen; Spanne begrenzt; oben vor unten */
export function cleanCats(cats: Category[]): Category[] {
  const ok = cats.filter(c => c.label.trim()).map(c => {
    const label = c.label.trim(), kind = catKind(c);
    if (kind === 'mult' && c.quick![0] > 0) return { label, section: c.section, quick: multOf(c.quick![0]) };
    if (kind === 'fixed' && c.fixed! > 0) return { label, section: c.section, fixed: c.fixed };
    if (kind === 'range') {
      const [a, b] = c.range!, lo = Math.min(a, b), hi = Math.max(a, b);
      if (hi > 0) return { label, section: c.section, range: [lo, Math.min(hi, lo + MAX_SPAN)] as [number, number] };
    }
    return { label, section: c.section };
  });
  return [...ok.filter(c => c.section === 'up'), ...ok.filter(c => c.section !== 'up')];
}

export function stepsOf(t: Template): number[] {
  const s = t.params?.steps;
  return Array.isArray(s) && s.length ? s : DEFAULT_STEPS;
}

/** Kurze Beschreibung in ganzen Worten, z. B. „Höchste Punktzahl gewinnt, Ziel 500“ */
export function describeTemplate(t: Template): string {
  if (t.scoring === 'lives') return tr(`${t.params?.lives ?? 3} Leben${t.params?.swim === false ? '' : ' und Schwimmen'}, der Letzte gewinnt`, `${plural(t.params?.lives ?? 3, '', '', 'life', 'lives').trim()}${t.params?.swim === false ? '' : ' and swimming'}, last one standing wins`);
  if (t.scoring === 'tokens') { const h = t.params?.halves ?? 2; return tr(`${t.params?.tokens ?? 13} Deckel${t.params?.phase2 === 'return' ? ', zurück in die Mitte' : ''}, verloren nach ${h === 1 ? 'einem Durchgang' : `${h} Durchgängen`}`, `${t.params?.tokens ?? 13} lids${t.params?.phase2 === 'return' ? ', back to the middle' : ''}, lost after ${h === 1 ? 'one half' : `${h} halves`}`); }
  if (t.scoring === 'rank') return tr('Rang je Runde', 'Rank each round');
  const w = t.win === 'high' ? tr('Höchste Punktzahl gewinnt', 'Highest score wins') : tr('Niedrigste Punktzahl gewinnt', 'Lowest score wins');
  if (t.end.type === 'target') return tr(`${w}, Ziel ${t.end.value}`, `${w}, target ${t.end.value}`);
  if (t.end.type === 'rounds') return tr(`${w}, ${t.end.value} Runden`, `${w}, ${t.end.value} rounds`);
  return w;
}
