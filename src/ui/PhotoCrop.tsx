import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tr } from '../i18n';
import { CROP_CENTER, MAX_ZOOM, PHOTO_FORMATS, cropPhoto, cropRect, imageFromUrl, type Crop, type PhotoFormat } from '../lib/photo';

/** Ausschnitt wählen: Foto im Format der App verschieben und vergrößern (Profilbild rund, Banner breit) */
export function PhotoCrop({ src, format, crop, onDone, onClose }: {
  src: string; format: PhotoFormat; crop?: Crop | null;
  onDone: (photo: string, crop: Crop) => void; onClose: () => void;
}) {
  const fmt = PHOTO_FORMATS[format], aspect = fmt.w / fmt.h;
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [c, setC] = useState<Crop>(crop ?? CROP_CENTER);
  const [box, setBox] = useState(0);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => { let on = true; imageFromUrl(src).then(i => on && setSize({ w: i.naturalWidth, h: i.naturalHeight })).catch(onClose); return () => { on = false; }; }, [src]);
  useEffect(() => {
    const el = frame.current; if (!el) return;
    const ro = new ResizeObserver(() => setBox(el.clientWidth)); ro.observe(el); setBox(el.clientWidth);
    return () => ro.disconnect();
  }, [size]);

  const fw = box, fh = box / aspect;
  const r = size ? cropRect(c, size.w, size.h, aspect) : null;
  const k = r ? fw / r.sw : 1; // Bildpunkte im Rahmen je Pixel des Originals
  const set = (n: Crop) => size && setC(cropRect(n, size.w, size.h, aspect).crop);
  // Zoom um einen Punkt im Rahmen (px, py), der dabei an seiner Stelle bleibt
  const zoomAt = (z: number, px = fw / 2, py = fh / 2) => {
    if (!size || !r) return;
    const nz = Math.min(MAX_ZOOM, Math.max(1, z)), f = r.crop.z / nz;
    const ax = r.sx + px / k, ay = r.sy + py / k; // Punkt im Original
    const nsw = r.sw * f, nsh = r.sh * f;
    set({ x: (ax - (px / fw) * nsw + nsw / 2) / size.w, y: (ay - (py / fh) * nsh + nsh / 2) / size.h, z: nz });
  };
  const local = (e: React.PointerEvent) => { const b = frame.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const down = (e: React.PointerEvent) => { frame.current?.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, local(e)); };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    const m = pts.current, prev = m.get(e.pointerId); if (!prev || !size || !r) return;
    const now = local(e);
    if (m.size === 1) {
      set({ x: r.crop.x - (now.x - prev.x) / k / size.w, y: r.crop.y - (now.y - prev.y) / k / size.h, z: r.crop.z });
    } else if (m.size === 2) {
      const other = [...m.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(now.x - other.x, now.y - other.y);
      if (d0 > 4) zoomAt(r.crop.z * (d1 / d0), (now.x + other.x) / 2, (now.y + other.y) / 2);
    }
    m.set(e.pointerId, now);
  };
  const wheel = (e: React.WheelEvent) => { const p = { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY }; zoomAt((r?.crop.z ?? 1) * Math.exp(-e.deltaY / 400), p.x, p.y); };
  const take = async () => {
    if (!r) return; setBusy(true);
    try { onDone(await cropPhoto(src, r.crop, fmt.w, fmt.h), r.crop); } catch { onClose(); }
  };

  return createPortal(<>
    <div className="scrim" onClick={onClose} />
    <div className="bsheet" id="photo-crop" role="dialog" aria-label={tr('Ausschnitt', 'Crop')}>
      <div className="grab" />
      <div className="sheet-body">
        <h3>{tr('Ausschnitt', 'Crop')}</h3>
        <div ref={frame} className={'crop-frame' + (fmt.round ? ' round' : '')} style={{ aspectRatio: `${fmt.w} / ${fmt.h}` }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
          {size && r && fw > 0 && <img src={src} alt="" draggable={false}
            style={{ width: size.w * k, height: size.h * k, transform: `translate(${-r.sx * k}px, ${-r.sy * k}px)` }} />}
          {fmt.round && <i className="crop-ring" />}
        </div>
        <input className="crop-zoom" id="crop-zoom" type="range" min={1} max={MAX_ZOOM} step={0.01} value={r?.crop.z ?? 1}
          aria-label={tr('Vergrößern', 'Zoom')} onChange={e => zoomAt(Number(e.target.value))} />
        <div className="pad-actions">
          <button className="secondary" onClick={onClose}>{tr('Abbrechen', 'Cancel')}</button>
          <button className="primary" id="crop-take" disabled={!r || busy} onClick={take}>{tr('Übernehmen', 'Apply')}</button>
        </div>
      </div>
    </div>
  </>, document.body);
}
