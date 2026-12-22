// Home teaser: compact all-time club record linking to /club.
import { Link } from 'react-router-dom';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { clubRankings, clubRounds } from '@/data/clubStats';

export function ClubRecord() {
  const r = clubRounds;
  const rank = clubRankings[0];
  return (
    <section id="club-record" aria-labelledby="club-record-title" className="px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto max-w-6xl">
        <SectionHeading id="club-record-title" eyebrow="Club record" title="The numbers behind the aura" lead="Official league and cup rounds, all time." />
        <GlassPanel className="mt-8 p-4 md:p-6">
          <CountTiles
            items={[
              { label: 'Rounds played', value: r.played },
              { label: 'Wins', value: r.wins, tone: 'var(--aura-2)' },
              { label: 'Win rate', value: Math.round(r.winRate), suffix: '%', tone: 'var(--legend)' },
              { label: `All-time rank`, value: rank.rank, tone: 'var(--aura-3)' },
            ]}
          />
          <WdlBar w={r.wins} d={r.draws} l={r.losses} className="mt-5" />
          <p className="mt-2 font-mono text-xs text-text-mid">{r.wins}W {r.draws}D {r.losses}L · {r.gf} goals scored</p>
          <Link to="/club" className="mt-5 inline-flex min-h-11 items-center font-display text-sm font-bold uppercase tracking-wider text-text-hi underline decoration-aura-1 underline-offset-4">
            Full club stats
          </Link>
        </GlassPanel>
      </Reveal>
    </section>
  );
}

export default ClubRecord;
