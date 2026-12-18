import { useEffect, useState } from 'react';
import { qrShape, type QrShape } from './qrShape';

/** QR-Code aus Punkten; das Paket wird erst geladen, wenn ein Code gezeigt wird. */
export function Qr({ text, label, id }: { text: string; label: string; id?: string }) {
  const [shape, setShape] = useState<QrShape | null>(null);
  useEffect(() => {
    let live = true;
    import('uqr').then(m => { if (live) setShape(qrShape(m.encode, text)); }).catch(() => {});
    return () => { live = false; };
  }, [text]);
  const pad = 2, n = (shape?.size ?? 25) + pad * 2;
  return (
    <div className="qr" id={id}>
      <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label}>
        {shape && <g transform={`translate(${pad} ${pad})`}>
          {shape.finders.map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <path fillRule="evenodd" d={`M${x + 1.6} ${y}h3.8a1.6 1.6 0 0 1 1.6 1.6v3.8a1.6 1.6 0 0 1-1.6 1.6h-3.8a1.6 1.6 0 0 1-1.6-1.6v-3.8a1.6 1.6 0 0 1 1.6-1.6z M${x + 1.9} ${y + 1}h3.2a.9 .9 0 0 1 .9 .9v3.2a.9 .9 0 0 1-.9 .9h-3.2a.9 .9 0 0 1-.9-.9v-3.2a.9 .9 0 0 1 .9-.9z`} />
              <rect x={x + 2} y={y + 2} width={3} height={3} rx={.9} />
            </g>
          ))}
          {shape.dots.map(([x, y]) => <circle key={`${x}-${y}`} cx={x + .5} cy={y + .5} r={.44} />)}
        </g>}
      </svg>
    </div>
  );
}
