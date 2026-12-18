// Klicktest und Spiele-Durchlauf gleichzeitig (eigene Browser, dieselbe Vorschau). Start: npm run e2e:all
// Zeigt nur Fehlschläge und die Schlusszeilen; Rückgabe 1, wenn einer der beiden scheitert.
const { spawn } = require('child_process');
const run = file => new Promise(done => {
  const out = [];
  const c = spawn(process.execPath, [file], { env: process.env });
  c.stdout.on('data', d => out.push(d)); c.stderr.on('data', d => out.push(d));
  c.on('close', code => done({ file, code, text: Buffer.concat(out).toString() }));
});
(async () => {
  const t = Date.now();
  const res = await Promise.all(['e2e/core.e2e.cjs', 'e2e/games.e2e.cjs'].map(run));
  for (const r of res) {
    const lines = r.text.trim().split('\n');
    console.log(`== ${r.file}`);
    for (const l of lines.filter(l => l.startsWith('✗') || /^\s+at |Error/.test(l))) console.log(l);
    console.log(lines[lines.length - 1]);
  }
  console.log(`Dauer ${Math.round((Date.now() - t) / 1000)} s`);
  process.exit(res.some(r => r.code) ? 1 : 0);
})();
