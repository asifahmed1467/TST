// Type-ahead for the opponent field: proxies COBEG's public search (all registered players + clubs).
// Done server-side so the browser has no cross-origin problem, and results are cached for a day.
const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } });

interface Raw { id?: string; type?: string; title?: string; subtitle?: string }

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').replace(/[^\p{L}\p{N} .'_-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (q.length < 2) return json({ results: [] }, 200, 'public, s-maxage=3600');
  try {
    const r = await fetch(`https://cobegbd.com/api/search?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000), headers: { accept: 'application/json' } });
    if (!r.ok) return json({ results: [] }, 200);
    const raw = ((await r.json()) as { results?: Raw[] }).results ?? [];
    const seen = new Set<string>();
    const results = raw
      .filter((x) => (x.type === 'players' || x.type === 'clubs') && x.title)
      .map((x) => ({ id: String(x.id ?? ''), type: x.type === 'clubs' ? 'club' : 'player', name: String(x.title), club: x.type === 'players' ? String(x.subtitle ?? '') : '' }))
      .filter((x) => { const k = `${x.type}|${x.name.toLowerCase()}|${x.club.toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => (a.type === b.type ? 0 : a.type === 'club' ? -1 : 1))
      .slice(0, 25);
    return json({ results }, 200, 'public, s-maxage=86400, stale-while-revalidate=604800');
  } catch (e) {
    console.error('cobeg search failed', e);
    return json({ results: [] }, 200);
  }
}
