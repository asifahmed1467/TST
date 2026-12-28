// Neon Postgres (HTTP driver, fits serverless). Tables are created on first use.
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? '';
export const sql = neon(url);

let ready: Promise<void> | undefined;
export function ensureSchema(): Promise<void> {
  ready ??= (async () => {
    await sql`create table if not exists users (
      id serial primary key, email text unique not null, name text not null, pass_hash text not null,
      role text not null default 'user', player_slug text, created_at timestamptz not null default now())`;
    await sql`create table if not exists news (
      id text primary key, user_id int references users(id) on delete set null, name text not null, player text not null,
      coins bigint not null, message text, headline text not null, image text, created_at timestamptz not null default now())`;
    await sql`create table if not exists matches (
      id text primary key, user_id int references users(id) on delete set null, slug text not null, player text not null, opponent text not null,
      own int not null, opp int not null, result text not null, kind text not null, counted boolean not null, date text not null,
      goals int, assists int, image text, created_at timestamptz not null default now())`;
    await sql`create table if not exists player_edits (
      slug text primary key, data jsonb not null default '{}'::jsonb, hidden boolean not null default false,
      is_new boolean not null default false, updated_at timestamptz not null default now())`;
    await sql`alter table users add column if not exists email_verified boolean not null default false`;
    await sql`alter table users add column if not exists pw_changed_at timestamptz not null default now()`;
    await sql`create table if not exists auth_tokens (
      id serial primary key, user_id int not null references users(id) on delete cascade, kind text not null,
      token_hash text not null unique, expires_at timestamptz not null, used boolean not null default false, created_at timestamptz not null default now())`;
    await sql`create table if not exists cobeg_clubs (
      id text primary key, name text not null, players jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now())`;
    await sql`alter table matches add column if not exists opponent_club text`;
    await sql`create index if not exists news_created on news (created_at desc)`;
    await sql`create index if not exists matches_created on matches (created_at desc)`;
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
