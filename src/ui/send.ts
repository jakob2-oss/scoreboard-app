import { act } from '../store';
import { packetName } from '../game/share';
import { shareFile } from '../lib/native';

/** Partie oder Serie als Datei verschicken (Teilen-Menü; im Browser ohne Menü: herunterladen) */
export async function sendPacket(pick: { gameId?: string; eventId?: string }) {
  const p = await act().packet(pick);
  if (!p) return;
  try { await shareFile(new Blob([JSON.stringify(p)], { type: 'application/json' }), packetName(p.title), p.title); } catch { /* abgebrochen */ }
}
