// Creates (or resets) the admin account:  npx tsx --env-file=.env.local scripts/create-admin.ts <email> [password]
// With no password a strong random one is generated and printed once. Nothing is stored in the repo.
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../api/_auth.js';
import { ensureSchema, sql } from '../api/_db.js';

const email = (process.argv[2] ?? '').toLowerCase();
if (!email.includes('@')) { console.error('Usage: create-admin.ts <email> [password]'); process.exit(1); }
const password = process.argv[3] ?? randomBytes(12).toString('base64url');

await ensureSchema();
const hash = await hashPassword(password);
await sql`insert into users (email, name, pass_hash, role) values (${email}, 'Admin', ${hash}, 'admin')
  on conflict (email) do update set pass_hash = ${hash}, role = 'admin'`;
console.log(`Admin ready.\nEmail:    ${email}\nPassword: ${password}`);
