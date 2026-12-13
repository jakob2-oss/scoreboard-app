import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** macOS (GitHub-Runner für die iPhone-App) unterscheidet Groß- und Kleinschreibung nicht: table.ts und Table.tsx gelten dort als dieselbe Datei */
function names(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? names(p) : [p.replace(/\.(test\.)?tsx?$/, m => (m.startsWith('.test') ? '.test' : ''))];
  });
}

describe('Dateinamen', () => {
  it('unterscheiden sich nicht nur in der Groß- und Kleinschreibung', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const n of names('src')) {
      const k = n.toLowerCase();
      if (seen.has(k) && seen.get(k) !== n) clashes.push(`${seen.get(k)} und ${n}`);
      seen.set(k, n);
    }
    expect(clashes).toEqual([]);
  });
});
