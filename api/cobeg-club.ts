// Two-step opponent picker: ?q= finds COBEG clubs, ?id= lists that club's players.
// Squads are cached in Postgres (refreshed weekly) so the picker stays fast and works if COBEG is slow.
import { sql, ensureSchema } from './_db.js';

const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } });
const WEEK = 7 * 24 * 3600_000;

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const id = (sp.get('id') ?? '').replace(/\D/g, '').slice(0, 20);
  try {
    if (id) {
      await ensureSchema();
      const hit = await sql`select name, players, extract(epoch from updated_at) * 1000 as ts from cobeg_clubs where id = ${id}`;
      const fresh = hit.length && Date.now() - Number(hit[0].ts) < WEEK;
      if (fresh) return json({ id, name: hit[0].name, players: hit[0].players }, 200, 'public, s-maxage=3600');
      try {
        const r = await fetch(`https://cobegbd.com/api/club/mirror?id=${id}`, { signal: AbortSignal.timeout(9000), headers: { accept: 'application/json' } });
        if (r.status === 404 || r.status === 400) return json({ error: 'Club not found' }, 404);
        if (!r.ok) throw new Error(`cobeg ${r.status}`);
        const d = (await r.json()) as { clubInfo?: { name?: string }; squad?: { name?: string }[] };
        const name = String(d.clubInfo?.name ?? '').slice(0, 80);
        const players = [...new Set((d.squad ?? []).map((p) => String(p.name ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)).slice(0, 200);
        if (!name) return json({ error: 'Club not found' }, 404);
        await sql`insert into cobeg_clubs (id, name, players, updated_at) values (${id}, ${name}, ${JSON.stringify(players)}::jsonb, now())
          on conflict (id) do update set name = excluded.name, players = excluded.players, updated_at = now()`;
        return json({ id, name, players }, 200, 'public, s-maxage=3600');
      } catch (e) {
        if (hit.length) return json({ id, name: hit[0].name, players: hit[0].players }, 200); // stale beats nothing
        console.error('club fetch failed', e);
        return json({ error: 'COBEG is not reachable right now.' }, 502);
      }
    }
    const q = (sp.get('q') ?? '').replace(/[^\p{L}\p{N} .'_-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (q.length < 2) return json({ clubs: [] }, 200, 'public, s-maxage=3600');
    const r = await fetch(`https://cobegbd.com/api/search?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000), headers: { accept: 'application/json' } });
    if (!r.ok) return json({ clubs: [] });
    const raw = ((await r.json()) as { results?: { id?: string; type?: string; title?: string }[] }).results ?? [];
    const clubs = raw.filter((x) => x.type === 'clubs' && x.title && x.id).map((x) => ({ id: String(x.id), name: String(x.title) })).slice(0, 20);
    return json({ clubs }, 200, 'public, s-maxage=86400, stale-while-revalidate=604800');
  } catch (e) {
    console.error('cobeg-club failed', e);
    return json({ clubs: [] });
  }
}
