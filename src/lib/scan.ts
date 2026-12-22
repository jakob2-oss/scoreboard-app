import { isNative } from './native';

/** QR-Code mit der Kamera lesen (nur iPhone-App). Liefert den Text oder null bei Abbruch. */
export const canScan = () => isNative();
export async function scanQr(cancelLabel: string): Promise<string | null> {
  if (!isNative()) return null;
  const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } = await import('@capacitor/barcode-scanner');
  try {
    const r = await CapacitorBarcodeScanner.scanBarcode({ hint: CapacitorBarcodeScannerTypeHint.QR_CODE, cancelButtonAccessibilityLabel: cancelLabel });
    return r.ScanResult || null;
  } catch { return null; } // abgebrochen oder keine Kamera erlaubt
}
