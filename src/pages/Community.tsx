// /community — Overall (both communities combined) + COBEG + eFOB sections + per-player breakdown.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { usePlayerEditsStore } from '@/store/usePlayerEditsStore';
import { useSubmitted } from '@/store/useSubmittedStore';
import { addLines } from '@/lib/stats';
import { cobegClub, cobegSource, efobClub, efobSource, getPlayerCommunity, overallClub, updatedAt, winRate, type Line } from '@/data/community';

const fmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });

function Block({ id, eyebrow, title, line, note, tone }: { id: string; eyebrow: string; title: string; line: Line; note: string; tone: string }) {
  return (
    <Reveal as="section" aria-labelledby={id} className="mt-14">
      <SectionHeading id={id} eyebrow={eyebrow} title={title} lead={note} />
      <GlassPanel className="mt-6 p-4 md:p-6" style={{ boxShadow: `0 0 60px -20px ${tone}` }}>
        <CountTiles items={[
          { label: 'Matches', value: line.played },
          { label: 'Wins', value: line.wins, tone: 'var(--aura-2)' },
          { label: 'Losses', value: line.losses, tone: 'var(--aura-3)' },
          { label: 'Win rate', value: Math.round(winRate(line)), suffix: '%', tone: 'var(--legend)' },
        ]} />
        <WdlBar w={line.wins} d={line.draws} l={line.losses} className="mt-5" />
        <p className="mt-2 font-mono text-xs text-text-mid">{line.wins}W {line.draws}D {line.losses}L{line.gf ? ` · ${line.gf} goals for · ${line.ga} against` : ''}</p>
      </GlassPanel>
    </Reveal>
  );
}

const cell = (l: Line | null) => (l ? <>{l.played} <span className="text-text-mid">· {l.wins}W {l.draws}D {l.losses}L</span></> : <span className="text-text-mid">—</span>);

export default function Community() {
  const editsVersion = usePlayerEditsStore((s) => s.version);
  const base = useMemo(getPlayerCommunity, [editsVersion]);
  const sub = useSubmitted(overallClub);
  const rows = useMemo(() => base.map((r) => ({ ...r, total: sub.bySlug[r.player.slug] ? addLines(r.total, sub.bySlug[r.player.slug]) : r.total })), [base, sub.bySlug]);
  const [q, setQ] = useState('');
  const shown = rows.filter((r) => r.player.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <main id="main" className="px-5 pb-24 pt-32 md:px-10">
      <PageMeta title="Community stats" description="Combined COBEG and eFOB stats for The Scout of Titans." path="/community" />
      <div className="mx-auto max-w-6xl">
        <PageHeader eyebrow="Two communities · one club" title="Community stats" lead="Every match across COBEG and eFOB — separate per community, plus the combined overall." />
        <Block id="overall" eyebrow="Overall" title="Both communities combined" line={sub.club} tone="var(--legend)" note={sub.extra.played ? `COBEG + eFOB totals, plus ${sub.extra.played} match${sub.extra.played === 1 ? '' : 'es'} added from screenshots.` : 'COBEG + eFOB totals added together.'} />
        <Link to="/submit-stats" className="btn-primary mt-4 inline-flex min-h-11 items-center px-6 font-display text-sm font-bold uppercase tracking-wider">Add your match screenshot</Link>
        <Block id="cobeg" eyebrow="Community 1" title="COBEG" line={cobegClub} tone="var(--aura-1)" note={`Live from ${cobegSource.replace('https://', '')}; refreshed twice a day.`} />
        <Block id="efob" eyebrow="Community 2" title="eFOB" line={efobClub} tone="var(--aura-2)" note={`Live from ${efobSource.replace('https://www.', '')}; refreshed twice a day.`} />

        <Reveal as="section" aria-labelledby="by-player" className="mt-14">
          <SectionHeading id="by-player" eyebrow="Players" title="Stats per player" lead="Matches played with W/D/L in each community, and the combined total." />
          <label className="mt-5 block"><span className="sr-only">Search players</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player…" className="glass min-h-11 w-full max-w-xs px-4 text-text-hi placeholder:text-text-mid" />
          </label>
          <div className="mt-4 overflow-x-auto">
            <table className="glass w-full min-w-[720px] text-left text-sm">
              <thead className="font-display text-xs uppercase tracking-wider text-text-mid">
                <tr><th className="p-3">Player</th><th className="p-3" style={{ color: 'var(--aura-1)' }}>COBEG</th><th className="p-3" style={{ color: 'var(--aura-2)' }}>eFOB</th><th className="p-3" style={{ color: 'var(--legend)' }}>Total</th><th className="p-3">Win %</th></tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {shown.map((r) => (
                  <tr key={r.player.id} className="border-t border-white/10">
                    <td className="p-3 font-sans font-semibold"><Link className="underline decoration-aura-1 underline-offset-4" to={`/player/${r.player.slug}`}>{r.player.name}</Link></td>
                    <td className="p-3">{cell(r.cobeg)}</td>
                    <td className="p-3">{cell(r.efob)}</td>
                    <td className="p-3 text-text-hi">{cell(r.total)}</td>
                    <td className="p-3">{winRate(r.total)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-mono text-xs text-text-mid">Last refresh (COBEG + eFOB): {fmt.format(new Date(updatedAt))} (Dhaka). Players not found in a community show “—”.</p>
        </Reveal>
      </div>
    </main>
  );
}
