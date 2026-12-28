import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guards the club's real data. Any edit, rename or deletion in these places fails the test.
 * Regenerate on purpose only with:  UPDATE_CHECKSUMS=1 npx vitest run tests/dataIntegrity.test.ts
 */
const ROOT = resolve(__dirname, '..');
const MANIFEST = join(ROOT, 'tests', 'data-checksums.json');
const TRACKED_DIRS = ['src/data', 'public/players', 'raw-photos'];
const TRACKED_FILES = ['src/config/club.config.ts', 'public/club/crest.png'];
// raw-photos is not committed (see .gitignore), so it is checked only where it exists.
const OPTIONAL_PREFIX = 'raw-photos/';

function sha(path: string): string {
  // Normalise line endings so Windows/Linux checkouts of text files agree.
  const buf = readFileSync(path);
  const isText = /\.(ts|tsx|json|svg|md)$/i.test(path);
  const data = isText ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n')) : buf;
  return createHash('sha256').update(data).digest('hex');
}

function walk(dir: string): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(ROOT, rel)).isDirectory() ? walk(rel) : name === '.gitkeep' ? [] : [rel];
  });
}

function current(): Record<string, string> {
  const files = [...TRACKED_DIRS.flatMap(walk), ...TRACKED_FILES].sort();
  return Object.fromEntries(files.map((f) => [f, sha(join(ROOT, f))]));
}

describe('club data is untouched', () => {
  if (process.env.UPDATE_CHECKSUMS === '1') {
    it('writes the manifest', () => {
      writeFileSync(MANIFEST, JSON.stringify(current(), null, 2) + '\n');
    });
    return;
  }
  const expected = JSON.parse(readFileSync(MANIFEST, 'utf8')) as Record<string, string>;
  const now = current();

  it('has every protected file with identical content', () => {
    for (const [file, hash] of Object.entries(expected)) {
      if (file.startsWith(OPTIONAL_PREFIX) && !existsSync(join(ROOT, file))) continue;
      expect(now[file], `${file} changed or is missing`).toBe(hash);
    }
  });

  it('has no new files inside the protected data folders', () => {
    const extra = Object.keys(now).filter((f) => !(f in expected));
    expect(extra, `unexpected new files: ${extra.join(', ')}`).toEqual([]);
  });
});
