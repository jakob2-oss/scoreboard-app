import { useState } from 'react';
import { createPortal } from 'react-dom';
import { IconClose, IconExpand } from './icons';
import { hasPhases, isCats, isResultOnly, isTable, liveRounds, phaseIn, ranking, roundFull, runningTotals, seated, type GameState } from '../game/engine';
import { fmt } from '../lib/color';
import { tr } from '../i18n';

/** Verlauf aller Spieler in einem Bild, je Spiel passend:
 *  Punkte als laufende Summe, bei Phase 10 die geschafften Phasen. Kniffel, Ergebnis- und Tischspiele haben keinen Verlauf. */
export function raceSeries(g: GameState): { kind: 'points' | 'phases'; lines: Record<string, number[]> } | null {
  if (isCats(g) || isResultOnly(g) || isTable(g)) return null;
  const full = liveRounds(g).filter(r => roundFull(g, r.id));
  if (full.length < 2) return null;
  if (hasPhases(g)) {
    return { kind: 'phases', lines: Object.fromEntries(seated(g).map(p => {
      let n = 0; return [p.id, [0, ...full.map(r => (n += phaseIn(g, r.id, p.id) ? 1 : 0))]];
    })) };
  }
  return { kind: 'points', lines: runningTotals(g) };
}

type Pl = { id: string; name: string; color: string };

export function RaceChart({ g }: { g: GameState }) {
  const data = raceSeries(g);
  if (!data) return null;
  const winners = new Set(ranking(g).filter(x => x.place === 1).map(x => x.player.id));
  return <RaceLines lines={data.lines} kind={data.kind} players={seated(g)} winners={winners}
    title={data.kind === 'phases' ? tr('Phasen', 'Phases') : tr('Punkteverlauf', 'Score history')}
    first={tr('Runde 1', 'Round 1')} step={k => tr(`Runde ${k}`, `Round ${k}`)} />;
}

type Props = {
  lines: Record<string, number[]>; kind: 'points' | 'phases'; players: Pl[]; winners: Set<string>;
  title: string; first: string; last?: string; step: (k: number) => string; id?: string;
  /** eigene Zahlendarstellung; free: Achse ohne Null (Leistung, Schnitt); NaN = noch nicht dabei */
  fmtV?: (v: number) => string; free?: boolean; tipFrom?: number;
  /** leicht vorgezeichnete Leistungswerte zum Einordnen (0×, 1×, 2×) */
  guides?: number[];
};

/**
 * Linienbild für beliebige laufende Summen: Spielrunden oder Partien einer Serie.
 * Ab drei Leuten lassen sich Personen aus- und einblenden; das Bild lässt sich groß öffnen.
 */
export function RaceLines(props: Props) {
  const { players, title, id = 'race-chart' } = props;
  const [hidden, setHidden] = useState<string[]>([]);
  const [big, setBig] = useState(false);
  const shown = players.filter(p => !hidden.includes(p.id));
  const toggle = (pid: string) => setHidden(h => h.includes(pid) ? h.filter(x => x !== pid) : shown.length > 1 ? [...h, pid] : h);
  const chips = players.length >= 3 && (
    <div className="race-who">
      {players.map(p => (
        <button key={p.id} className="race-p" aria-pressed={!hidden.includes(p.id)} onClick={() => toggle(p.id)}>
          <i style={{ background: p.color }} />{p.name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="race" id={id}>
      <div className="race-head">
        <div className="eyebrow">{title}</div>
        <button className="race-open" id={id + '-open'} aria-label={tr('Groß anzeigen', 'Show large')} onClick={() => setBig(true)}><IconExpand /></button>
      </div>
      <Plot {...props} players={shown} H={176} names={7} />
      {chips}
      {big && createPortal(
        <div className={'race-big' + (turned() ? ' turned' : '')} id={id + '-big'} role="dialog" aria-label={title}>
          <div className="race-head">
            <h3>{title}</h3>
            <button className="race-open" aria-label={tr('Schließen', 'Close')} onClick={() => setBig(false)}><IconClose /></button>
          </div>
          <Plot {...props} id={id + '-big-plot'} players={shown} {...bigSize()} names={12} rot={turned()} />
          {chips}
        </div>, document.body)}
    </div>
  );
}

/** Groß im Hochformat: quer gedreht, damit die Linien die lange Seite bekommen */
const turned = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
function bigSize(): { W: number; H: number } {
  const long = turned() ? window.innerHeight : window.innerWidth, short = turned() ? window.innerWidth : window.innerHeight;
  // Platz für Kopf und Namen-Chips abziehen; Bild so breit wie die lange Seite
  const W = 640, H = Math.max(200, Math.round(W * Math.max(.3, (short - 150) / Math.max(1, long - 40))));
  return { W, H };
}

function Plot({ lines, kind, players, winners, title, first, last, step, id = 'race-chart', fmtV, free, tipFrom = 1, guides, H, names, W = 340, rot }: Props & { H: number; names: number; W?: number; rot?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = Math.max(...Object.values(lines).map(a => a.length)) - 1;
  // Achse nur aus den sichtbaren Personen: Ausblenden zieht das Bild auseinander
  const vals = players.flatMap(p => lines[p.id]).filter(Number.isFinite);
  const vMin = Math.min(...vals), vMax = Math.max(...vals), pad = (vMax - vMin) * 0.08 || 0.1;
  const lo = guides ? Math.min(...guides, vMin) : kind === 'phases' ? 0 : free ? vMin - pad : Math.min(0, ...vals);
  const hi = guides ? Math.max(...guides, vMax) : kind === 'phases' ? Math.max(1, ...vals) : free ? vMax + pad : Math.max(1, ...vals);
  const padL = guides ? 24 : 8, padR = names > 7 ? 104 : 74, padT = 24, padB = 22;
  const x = (k: number) => padL + (k / n) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  // Phasen als Treppe, Punkte als Linie
  const path = (a: number[]) => {
    const k1 = a.findIndex(Number.isFinite);
    if (kind === 'phases') return a.map((v, k) => !Number.isFinite(v) ? '' : k > k1 ? `H${x(k).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    return smoothPath(a.map((v, k) => (Number.isFinite(v) ? [x(k), y(v)] as const : null)));
  };
  const lab = (v: number) => (fmtV ? fmtV(v) : kind === 'phases' ? `${v}` : fmt(v));
  // Namen am Linienende, ohne Überlappung
  const ends = players.filter(p => Number.isFinite(lines[p.id][n])).map(p => ({ p, v: lines[p.id][n], ly: y(lines[p.id][n]) })).sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + 14);
  const over = ends.length ? ends[ends.length - 1].ly - (H - padB + 4) : 0;
  if (over > 0) for (const e of ends) e.ly -= over;
  const zero = lo < 0 ? y(0) : null;
  const k0 = hover ?? n;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), px = (rot ? (e.clientY - b.top) / b.height : (e.clientX - b.left) / b.width) * W;
    setHover(Math.max(0, Math.min(n, Math.round(((px - padL) / (W - padL - padR)) * n))));
  };
  const summary = players.map(p => `${p.name} ${lines[p.id].slice(tipFrom).filter(Number.isFinite).map(lab).join(', ')}`).join('; ');
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${summary}`}
        onPointerDown={pick} onPointerMove={e => e.buttons || e.pointerType === 'mouse' ? pick(e) : undefined} onPointerLeave={() => setHover(null)}>
        <line className="base" x1={padL} x2={W - padR} y1={y(lo)} y2={y(lo)} />
        {guides ? guides.map(v => <g key={v} className="guide"><line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} /><text className="ax" x={0} y={y(v) + 3.5}>{v}×</text></g>) : <>
        <line className="grid" x1={padL} x2={W - padR} y1={y(hi)} y2={y(hi)} />
        <text className="ax" x={padL} y={y(hi) - 4}>{kind === 'phases' ? tr(`Phase ${hi}`, `Phase ${hi}`) : free ? lab(vMax) : fmt(hi)}</text>
        {zero !== null && <line className="grid" x1={padL} x2={W - padR} y1={zero} y2={zero} />}</>}
        <text className="ax" x={padL} y={H - 6}>{first}</text>
        <text className="ax" x={W - padR} y={H - 6} textAnchor="end">{last ?? n}</text>
        {hover !== null && <line className="cross" x1={x(hover)} x2={x(hover)} y1={padT - 4} y2={H - padB} />}
        {[...players].sort((a, b) => Number(winners.has(a.id)) - Number(winners.has(b.id))).map(p => (
          <path key={p.id} className={'ln' + (winners.has(p.id) ? ' win' : '')} d={path(lines[p.id])} style={{ stroke: p.color }} />
        ))}
        {players.filter(p => Number.isFinite(lines[p.id][k0])).map(p => <circle key={p.id} className="end" cx={x(k0)} cy={y(lines[p.id][k0])} r="4" style={{ fill: p.color }} />)}
        {hover === null && ends.map(({ p, v, ly }) => (
          <text key={p.id} className={'nm' + (winners.has(p.id) ? ' win' : '')} x={x(n) + 9} y={ly + 4.5}>{p.name.length > names ? p.name.slice(0, names - 1) + '…' : p.name} <tspan className="v">{lab(v)}</tspan></text>
        ))}
      </svg>
      {hover !== null && hover >= tipFrom && (
        <div className="race-tip" id={id === 'race-chart' ? 'race-tip' : id + '-tip'}>
          <b>{step(hover)}</b>
          {players.filter(p => Number.isFinite(lines[p.id][hover])).sort((a, b) => lines[b.id][hover] - lines[a.id][hover]).map(p => (
            <span key={p.id}><i style={{ background: p.color }} />{p.name} {lab(lines[p.id][hover])}</span>
          ))}
        </div>
      )}
    </>
  );
}

/** Weiche Linie durch die Punkte (monoton kubisch nach Fritsch und Carlson): ohne Überschwingen,
 *  Spitzen bleiben, wo sie sind. Lücken (null) beginnen eine neue Linie. */
export function smoothPath(pts: (readonly [number, number] | null)[]): string {
  let out = '';
  const run: (readonly [number, number])[] = [];
  const flush = () => {
    const n = run.length; if (!n) return;
    const f = (v: number) => v.toFixed(1);
    out += `M${f(run[0][0])} ${f(run[0][1])}`;
    if (n === 2) out += `L${f(run[1][0])} ${f(run[1][1])}`;
    if (n > 2) {
      const d = run.slice(1).map((p, i) => (p[1] - run[i][1]) / (p[0] - run[i][0] || 1));
      const m = run.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
      for (let i = 0; i < n - 1; i++) {
        if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
        const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
        if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
      }
      for (let i = 0; i < n - 1; i++) {
        const [x0, y0] = run[i], [x1, y1] = run[i + 1], dx = (x1 - x0) / 3;
        out += `C${f(x0 + dx)} ${f(y0 + m[i] * dx)} ${f(x1 - dx)} ${f(y1 - m[i + 1] * dx)} ${f(x1)} ${f(y1)}`;
      }
    }
    run.length = 0;
  };
  for (const p of pts) { if (p) run.push(p); else flush(); }
  flush();
  return out;
}
