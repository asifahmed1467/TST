import { Helmet } from 'react-helmet-async';
import { AuraMarquee } from '@/motion/cinema/AuraMarquee';
import { AuraSky } from '@/motion/cinema/AuraSky';
import { club } from '@/config/club.config';
import { Memories } from '@/components/sections/Memories';
import { AuraCharge } from '@/components/sections/AuraCharge';
import { BreakingNews } from '@/components/sections/BreakingNews';
import { CommunityHub } from '@/components/sections/CommunityHub';
import { ClubRecord } from '@/components/sections/ClubRecord';
import { Hero } from '@/components/sections/Hero';
import { JoinCTA } from '@/components/sections/JoinCTA';
import { Manifesto } from '@/components/sections/Manifesto';
import { RecentResults } from '@/components/sections/RecentResults';
import { Spotlight } from '@/components/sections/Spotlight';
import { SquadShowcase } from '@/components/sections/SquadShowcase';
import { StatsStrip } from '@/components/sections/StatsStrip';
import { TacticsTeaser } from '@/components/sections/TacticsTeaser';
import { TrophyTeaser } from '@/components/sections/TrophyTeaser';

/** §3.1 order. Loader (1) is mounted globally; Footer (11) is mounted by App. */
export default function Home() {
  return (
    <>
      <AuraSky />
    <main id="main">
      <Helmet>
        <title>{`${club.name} — ${club.tagline}`}</title>
        <meta name="description" content={club.manifesto} />
        <meta property="og:title" content={club.name} />
        <meta property="og:description" content={club.tagline} />
        <meta property="og:image" content={`${club.siteUrl}/og.jpg`} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>
      <BreakingNews />
      <Hero />
      <Manifesto />
      <AuraCharge />
      <SquadShowcase />
      <StatsStrip />
      <CommunityHub />
      <AuraMarquee />
      <Spotlight />
      <TacticsTeaser />
      <TrophyTeaser />
      <ClubRecord />
      <Memories />
      <RecentResults />
      <JoinCTA />
    </main>
    </>
  );
}
