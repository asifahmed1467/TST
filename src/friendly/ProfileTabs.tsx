import { useState, type ReactNode } from 'react';
import { appMode } from '@/app/mode';
import { useAuth } from '@/app/auth/AuthContext';
import { getRecent, getTotals } from './api';
import { card } from './Guard';
import { MatchRow } from '@/pages/Friendly';
import { useAsync } from './useAsync';
import type { Player } from '@/types/player';

function FriendlyPanel({ slug }: { slug: string }) {
  const { profile } = useAuth();
  const t = useAsync(async () => (await getTotals()).find((x) => x.player_slug === slug) ?? null, [slug]);
  const r = useAsync(() => getRecent(10, slug), [slug]);
  if (t.error) return <p className="mt-6 text-red-300">{t.error}</p>;
  if (t.loading) return <p className="mt-6 text-text-mid">Loading…</p>;
  const x = t.data;
  return (
    <div className="mt-6">
      {x ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[['Played', x.played], ['Won', x.wins], ['Drawn', x.draws], ['Lost', x.losses], ['Win rate', `${x.win_rate}%`], ['Goals', x.goals], ['Assists', x.assists], ['Team goals', `${x.goals_for}–${x.goals_against}`]].map(([l, v]) => (
            <div key={l} className={card}><p className="font-mono text-2xl font-bold tabular-nums text-white">{v}</p><p className="text-xs uppercase tracking-[0.16em] text-text-mid">{l}</p></div>
          ))}
        </div>
      ) : <p className="text-text-mid">No friendly matches for this player yet.</p>}
      {r.data && r.data.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">{r.data.map((m) => <MatchRow key={m.id} m={m} canDelete={!m.mirror_of && (m.submitted_by === profile?.id || profile?.role === 'admin')} onDeleted={r.reload} />)}</ul>
      )}
      <p className="mt-3 font-mono text-xs text-text-mid">Friendly matches added by club members. Not part of the COBEG record.</p>
    </div>
  );
}

/** Community (COBEG, original data) / Friendly (member entries) switch. On the public site it renders the children untouched. */
export function RecordTabs({ player, children }: { player: Player; children: ReactNode }) {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'community' | 'friendly'>('community');
  if (!appMode || !profile || profile.role === 'pending') return <>{children}</>;
  const b = (on: boolean) => `min-h-11 flex-1 rounded-2xl text-sm font-bold uppercase tracking-wider ${on ? 'bg-[linear-gradient(90deg,#7c3aed,#06b6d4)] text-white' : 'bg-white/10 text-white/70'}`;
  return (
    <div>
      <div className="mb-4 flex gap-2" role="tablist">
        <button role="tab" aria-selected={tab === 'community'} className={b(tab === 'community')} onClick={() => setTab('community')}>Community</button>
        <button role="tab" aria-selected={tab === 'friendly'} className={b(tab === 'friendly')} onClick={() => setTab('friendly')}>Friendly</button>
      </div>
      {tab === 'community' ? children : <FriendlyPanel slug={player.slug} />}
    </div>
  );
}
