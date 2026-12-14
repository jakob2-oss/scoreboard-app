import { tr } from '../i18n';
import { PLAYER_COLORS, onColor } from '../lib/color';
import type { Kind } from '../game/templates';

/** Drei Spieler für die Vorschau, in den ersten Farben der Palette */
const WHO = [{ k: 'A', c: PLAYER_COLORS[0] }, { k: 'B', c: PLAYER_COLORS[1] }, { k: 'C', c: PLAYER_COLORS[2] }];
const css = (v: Record<string, string>) => v as React.CSSProperties;
const Head = () => <div className="sp-row sp-head"><span />{WHO.map(p => <span key={p.k}><i className="sp-av" style={css({ '--c': p.c, '--on': onColor(p.c) })}>{p.k}</i></span>)}</div>;
const sign = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');

/**
 * Kleine Vorschau der gewählten Wertung im Spiel-Editor: drei Spieler, zwei Runden, Summe.
 * Macht greifbar, wie gezählt wird, ohne es zu erklären.
 */
export function ScoringPreview({ kind, result, unit, win, split, start }: { kind: Kind; result: boolean; unit: string; win: 'high' | 'low'; split: [string, string]; start: number }) {
  const best = (xs: number[], hi: boolean) => xs.indexOf(hi ? Math.max(...xs) : Math.min(...xs));
  let body: React.ReactNode;
  if (result && unit === 'Platz') {
    body = <div className="sp-podium">{[1, 0, 2].map(i => <span key={i} className={'sp-step s' + i} style={css({ '--c': WHO[i].c, '--on': onColor(WHO[i].c) })}><i className="sp-av">{WHO[i].k}</i><b>{i + 1}</b></span>)}</div>;
  } else if (result) {
    const v = [120, 95, 140], w = best(v, win === 'high');
    body = <><Head /><div className="sp-row sp-sum"><span />{v.map((x, i) => <span key={i} className={i === w ? 'win' : ''}>{x}</span>)}</div></>;
  } else if (kind === 'points') {
    const r = [[12, 8, 15], [20, 5, 9]], s = [0, 1, 2].map(i => r[0][i] + r[1][i]), w = best(s, win === 'high');
    body = <><Head />{r.map((x, k) => <div key={k} className="sp-row"><small>{k + 1}</small>{x.map((v, i) => <span key={i}>{v}</span>)}</div>)}
      <div className="sp-row sp-sum"><span />{s.map((v, i) => <span key={i} className={i === w ? 'win' : ''}>{v}</span>)}</div></>;
  } else if (kind === 'split') {
    // Beide Werte zählen: der Rundenwert ist ihre Summe
    const a = [[20, 10, 30], [10, 30, 20]], b = [[40, 30, 10], [20, 50, 30]];
    const s = [0, 1, 2].map(i => a[0][i] + b[0][i] + a[1][i] + b[1][i]), w = best(s, win === 'high');
    body = <><div className="sp-legend"><span><i className="sp-dim" />{split[0] || tr('Erster Wert', 'First value')}</span><span><i />{split[1] || tr('Zweiter Wert', 'Second value')}</span></div><Head />
      {a.map((x, k) => <div key={k} className="sp-row"><small>{k + 1}</small>{x.map((v, i) => <span key={i} className="sp-pair"><em>{v} +</em>{b[k][i]}</span>)}</div>)}
      <div className="sp-row sp-sum"><span />{s.map((v, i) => <span key={i} className={i === w ? 'win' : ''}>{v}</span>)}</div></>;
  } else if (kind === 'rank') {
    const r = [[2, 0, -2], [-2, 2, 0]], s = [0, 1, 2].map(i => r[0][i] + r[1][i]), w = best(s, true);
    const role = (v: number) => (v > 0 ? tr('P', 'P') : v < 0 ? tr('A', 'S') : '');
    body = <><Head />{r.map((x, k) => <div key={k} className="sp-row"><small>{k + 1}</small>{x.map((v, i) => <span key={i} className="sp-rank"><em>{role(v)}</em>{sign(v)}</span>)}</div>)}
      <div className="sp-row sp-sum"><span />{s.map((v, i) => <span key={i} className={i === w ? 'win' : ''}>{sign(v)}</span>)}</div></>;
  } else if (kind === 'lives') {
    const n = Math.min(5, Math.max(2, start || 3)), left = [n - 1, Math.max(0, n - 2), n];
    body = <div className="sp-table">{WHO.map((p, i) => <div key={p.k} className={'sp-line' + (left[i] === 0 ? ' out' : '')}><i className="sp-av" style={css({ '--c': p.c, '--on': onColor(p.c) })}>{p.k}</i>
      <span className="sp-dots">{Array.from({ length: n }, (_, k) => <i key={k} className={k < left[i] ? 'on' : ''} style={css({ '--c': p.c })} />)}</span></div>)}</div>;
  } else {
    const have = [2, 4, 0], pot = 3;
    body = <div className="sp-table"><div className="sp-line sp-pot"><span className="sp-dots">{Array.from({ length: pot }, (_, k) => <i key={k} className="on lid" />)}</span></div>
      {WHO.map((p, i) => <div key={p.k} className="sp-line"><i className="sp-av" style={css({ '--c': p.c, '--on': onColor(p.c) })}>{p.k}</i>
        <span className="sp-dots">{Array.from({ length: have[i] }, (_, k) => <i key={k} className="on lid" />)}</span></div>)}</div>;
  }
  return <div className="sp-preview" id="scoring-preview" aria-hidden="true" data-kind={result ? 'result-' + unit : kind}>{body}</div>;
}
