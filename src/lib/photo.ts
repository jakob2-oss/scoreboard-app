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

/** Foto aus einer Datei: quadratisch zugeschnitten, verkleinert, als JPEG (data:-URL) */
export async function photoFromFile(file: File, size = 256): Promise<string> {
  const img = await loadImage(file);
  try {
    const s = Math.min(img.w, img.h);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d')!.drawImage(img.el, (img.w - s) / 2, (img.h - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { img.done(); }
}

/** Banner aus einem Foto: mittig auf das Seitenverhältnis 390 : 150 zugeschnitten, als JPEG (data:-URL) */
export async function bannerFromFile(file: File, w = 1170, h = 450): Promise<string> {
  const img = await loadImage(file);
  try {
    const iw = img.w, ih = img.h;
    const sc = Math.max(w / iw, h / ih), sw = w / sc, sh = h / sc;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img.el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { img.done(); }
}
