import fs from 'fs';
import path from 'path';

process.env.NETLIFY = 'true';
process.env.FORCE_PGLITE_SNAPSHOT = '1';

const { pglite } = await import('../src/db/index.ts');
const { ensureSeeded } = await import('../src/db/seed.ts');

if (!pglite) {
  console.log('Skipping PGlite snapshot generation.');
  process.exit(0);
}

await ensureSeeded();
const dump = await pglite.dumpDataDir('gzip');
const buf = Buffer.from(await dump.arrayBuffer());
const outPath = path.resolve(process.cwd(), 'netlify/functions/pglite-seed.tar.gz');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, buf);
console.log(`Generated ${outPath} (${buf.length} bytes)`);
process.exit(0);
