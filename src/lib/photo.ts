/**
 * Bild aus einer Datei laden. In der iPhone-App (WKWebView) scheitert `img.decode()` mit einer blob:-Adresse
 * bei großen Kamerafotos oft; darum zuerst createImageBitmap, dann ein klassisches onload, zuletzt über eine data:-URL.
 */
type Drawable = { el: CanvasImageSource; w: number; h: number; done: () => void };
async function loadImage(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try { const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); if (bm.width && bm.height) return { el: bm, w: bm.width, h: bm.height, done: () => bm.close() }; } catch { /* nächster Weg */ }
  }
  const viaSrc = (src: string, done: () => void) => new Promise<Drawable>((ok, fail) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth && img.naturalHeight ? ok({ el: img, w: img.naturalWidth, h: img.naturalHeight, done }) : fail(new Error('Kein Bild')));
    img.onerror = () => fail(new Error('Kein Bild'));
    img.src = src;
  });
  const url = URL.createObjectURL(file);
  try { return await viaSrc(url, () => URL.revokeObjectURL(url)); } catch { URL.revokeObjectURL(url); }
  const data = await new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(file); });
  return viaSrc(data, () => undefined);
}

/** Ausschnitt eines Fotos: Mitte (0 bis 1 in Breite und Höhe des Originals) und Zoom (1 = füllt den Rahmen gerade aus) */
export interface Crop { x: number; y: number; z: number }
export const CROP_CENTER: Crop = { x: 0.5, y: 0.5, z: 1 };
export const MAX_ZOOM = 4;

/** Sichtbarer Bereich im Original für ein Seitenverhältnis (Breite durch Höhe); Mitte so begrenzt, dass kein Rand frei bleibt */
export function cropRect(c: Crop, w: number, h: number, aspect: number) {
  const z = Math.min(MAX_ZOOM, Math.max(1, c.z || 1));
  // Bei Zoom 1 der größte Ausschnitt mit diesem Seitenverhältnis
  const bw = Math.min(w, h * aspect), bh = bw / aspect;
  const sw = bw / z, sh = bh / z;
  const cx = Math.min(w - sw / 2, Math.max(sw / 2, c.x * w)), cy = Math.min(h - sh / 2, Math.max(sh / 2, c.y * h));
  return { sx: cx - sw / 2, sy: cy - sh / 2, sw, sh, crop: { x: cx / w, y: cy / h, z } };
}

/** Original zum späteren Zuschneiden: längste Seite höchstens 1600 Pixel, als JPEG (data:-URL) */
export async function sourceFromFile(file: File, max = 1600): Promise<string> {
  const img = await loadImage(file);
  try {
    const k = Math.min(1, max / Math.max(img.w, img.h));
    const c = document.createElement('canvas');
    c.width = Math.round(img.w * k); c.height = Math.round(img.h * k);
    c.getContext('2d')!.drawImage(img.el, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { img.done(); }
}

/** Bild aus einer data:-URL laden (für das Zuschneiden) */
export function imageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth ? ok(img) : fail(new Error('Kein Bild')));
    img.onerror = () => fail(new Error('Kein Bild'));
    img.src = src;
  });
}

/** Ausschnitt als JPEG in Zielgröße */
export async function cropPhoto(src: string, c: Crop, ow: number, oh: number, quality = 0.85): Promise<string> {
  const img = await imageFromUrl(src);
  const r = cropRect(c, img.naturalWidth, img.naturalHeight, ow / oh);
  const cv = document.createElement('canvas');
  cv.width = ow; cv.height = oh;
  cv.getContext('2d')!.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, ow, oh);
  return cv.toDataURL('image/jpeg', quality);
}

/** Kleines Profilbild für Freunde (auf dem Server), wenige Kilobyte */
export const smallPhoto = (src: string, size = 96) => cropPhoto(src, CROP_CENTER, size, size, 0.8);

/** Formate in der App: Profilbild rund, Banner wie die Kopfbilder von Serie und Spiel */
export const PHOTO_FORMATS = {
  avatar: { w: 320, h: 320, round: true },
  banner: { w: 1170, h: 840, round: false },
  /** Bild eines eigenen Spiels: wie das Banner, kleiner, weil es in jeder Partie mitgespeichert wird */
  scene: { w: 780, h: 560, round: false }
} as const;
export type PhotoFormat = keyof typeof PHOTO_FORMATS;

/** Verkleinert ein Foto (z. B. Serien-Titelbild für Freunde): höchstens maxW breit, JPEG.
 *  Ohne Browser (Tests): kleine Bilder unverändert, große gar nicht. */
export async function shrinkPhoto(src: string, maxW = 780, quality = 0.72, limit = 200000): Promise<string | null> {
  if (typeof document === 'undefined') return src.length <= limit ? src : null;
  const img = await imageFromUrl(src);
  // Zu groß: schmaler und stärker komprimiert, bis es passt
  for (const [w, q] of [[maxW, quality], [640, 0.62], [520, 0.55]] as const) {
    const k = Math.min(1, w / img.naturalWidth);
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
    const out = cv.toDataURL('image/jpeg', q);
    if (out.length <= limit) return out;
  }
  return null;
}
