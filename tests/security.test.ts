import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const tracked = () => execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);

describe('secrets and release safety', () => {
  it('.env files, keystores and signing config are not tracked by git', () => {
    const bad = tracked().filter((f) => /(^|\/)\.env(\.|$)(?!example)/.test(f) || /\.(jks|keystore|p12)$/.test(f) || /keystore\.properties$/.test(f));
    expect(bad).toEqual([]);
  });
  it('no service_role key or JWT secret appears in app source, SQL clients or tracked files', () => {
    const files = tracked().filter((f) => /\.(ts|tsx|js|json|md|sql|xml|gradle|java|html)$/.test(f) && !f.startsWith('tests/') && f !== 'package-lock.json' && !f.startsWith('node_modules'));
    const hits = files.filter((f) => /service_role\s*[:=]\s*['"`]?eyJ|SUPABASE_SERVICE_ROLE_KEY\s*=\s*\S|sb_secret_[A-Za-z0-9]/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
  it('the only Supabase env vars the client reads are the URL and anon key', () => {
    const used = new Set<string>();
    for (const f of walk('src')) for (const m of readFileSync(f, 'utf8').matchAll(/import\.meta\.env\.(VITE_[A-Z_]+)/g)) used.add(m[1]);
    expect([...used].sort()).toEqual(['VITE_MOCK_BACKEND', 'VITE_SUPABASE_ANON_KEY', 'VITE_SUPABASE_URL']);
  });
  it('the Android manifest disables backup and cleartext traffic and is not debuggable', () => {
    const m = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    expect(m).toContain('android:allowBackup="false"');
    expect(m).not.toMatch(/usesCleartextTraffic="true"/);
    expect(m).not.toMatch(/android:debuggable="true"/);
  });
  it('capacitor config forbids mixed content', () => {
    expect(readFileSync('capacitor.config.ts', 'utf8')).toContain('allowMixedContent: false');
  });
  it('the FPS dev overlay is switched off inside the app', () => {
    expect(readFileSync('src/three/utils/fpsMeter.ts', 'utf8')).toMatch(/isNativePlatform\(\)/);
  });
  it('the ?players=N dummy roster only works in dev builds', () => {
    expect(readFileSync('src/data/selectors.ts', 'utf8')).toMatch(/import\.meta\.env\.DEV/);
  });
  it('the built bundle (when present) contains no real secret key or service_role token', () => {
    if (!existsSync('dist/assets')) return;
    const bad = walk('dist/assets').filter((f) => {
      if (!f.endsWith('.js')) return false;
      const t = readFileSync(f, 'utf8');
      if (/sb_secret_[A-Za-z0-9_-]{20,}/.test(t)) return true; // the library only mentions the bare prefix
      return [...t.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)].some((m) => {
        try { return JSON.parse(Buffer.from(m[1], 'base64url').toString()).role === 'service_role'; } catch { return false; }
      });
    });
    expect(bad).toEqual([]);
  });
});

describe('the test-only fake backend', () => {
  it('is never switched on by a committed env file', () => {
    const bad = tracked().filter((f) => /^\.env/.test(f)).filter((f) => /VITE_MOCK_BACKEND\s*=\s*1/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('is absent from the built bundle (a release build must not contain it)', () => {
    if (!existsSync('dist/assets')) return;
    const has = walk('dist/assets').filter((f) => f.endsWith('.js') && readFileSync(f, 'utf8').includes('MOCK_BACKEND_MARKER'));
    expect(has).toEqual([]);
  });
});

describe('every table has row level security and no anonymous grants', () => {
  const sql = readdirSync('supabase/migrations').map((f) => readFileSync(join('supabase/migrations', f), 'utf8')).join('\n');
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
  it('finds the tables', () => expect(tables.length).toBeGreaterThanOrEqual(2));
  for (const t of tables) {
    it(`public.${t}: RLS enabled and anon revoked`, () => {
      expect(sql).toMatch(new RegExp(`alter table public\\.${t} enable row level security`));
      expect(sql).toMatch(new RegExp(`revoke all on public\\.${t} from anon`));
    });
  }
  it('every security definer function pins its search_path', () => {
    const defs = sql.split(/create or replace function/).slice(1).filter((d) => /security definer/.test(d));
    expect(defs.length).toBeGreaterThan(0);
    for (const d of defs) expect(d).toMatch(/set search_path/);
  });
});
