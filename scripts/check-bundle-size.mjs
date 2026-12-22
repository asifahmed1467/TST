// Fails if the entry JS (referenced by dist/index.html) exceeds 250KB gzipped.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const files = [...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
let total = 0;
for (const f of files) {
  const gz = gzipSync(readFileSync(join(dist, f))).length;
  total += gz;
  console.log(`${f}: ${(gz / 1024).toFixed(1)} KB gz`);
}
console.log(`initial JS total: ${(total / 1024).toFixed(1)} KB gz (budget 250)`);
if (total > 250 * 1024) { console.error('Initial JS budget exceeded'); process.exit(1); }
