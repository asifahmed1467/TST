// Captain / Spotlight (§4.6): featured player, split layout.
// TODO(three): swap the CSS ellipse aura for <SpotlightAura/> (src/three) when it exists.
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TierChip } from '@/components/ui/TierChip';
import { getFeaturedPlayer } from '@/data/selectors';
import { useBreathe, useDrift, useSpotlightReveal } from '@/motion';
import { MagneticButton } from '@/components/ui/MagneticButton';
import type { Player } from '@/types/player';

function headlineStats(p: Player): { label: string; value: number }[] {
  const out: { label: string; value: number }[] = [{ label: 'Overall', value: p.overall }];
  if (p.record) {
    out.push({ label: 'Played', value: p.record.played }, { label: 'Win %', value: Math.round(p.record.winRate) });
  } else {
    const top = Object.entries(p.stats).sort((a, b) => b[1] - a[1]).slice(0, 2);
    top.forEach(([k, v]) => out.push({ label: k.charAt(0).toUpperCase() + k.slice(1), value: v }));
  }
  return out;
}

export function Spotlight() {
  const player = getFeaturedPlayer();
  const root = useRef<HTMLElement>(null);
  const aura = useRef<HTMLDivElement>(null);
  const embers = useRef<HTMLDivElement>(null);
  useSpotlightReveal(root);
  useBreathe(aura, { enabled: Boolean(player) });
  useDrift(embers, { rise: 90, sway: 24, opacity: 0.7, enabled: Boolean(player) });

  if (!player) {
    return (
      <section id="spotlight" aria-labelledby="spotlight-title" className="section-pad">
        <div className="mx-auto max-w-3xl">
          <SectionHeading id="spotlight-title" eyebrow="Spotlight" title="The captain's armband awaits" lead="No players on the roster yet. The first legend will be featured here." />
        </div>
      </section>
    );
  }

  const legend = player.tier === 'legend';
  const stats = headlineStats(player);

  return (
    <section ref={root} id="spotlight" aria-labelledby="spotlight-title" data-tier={player.tier} className="section-pad relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Photo + aura */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[28px]" style={{ boxShadow: 'var(--glow-soft)' }}>
            <div
              data-spot="burst"
              aria-hidden
              className="absolute inset-0"
              style={{ background: 'radial-gradient(ellipse at 50% 55%, color-mix(in srgb, var(--c) 70%, transparent), transparent 62%)' }}
            />
            <div
              ref={aura}
              aria-hidden
              className="absolute inset-x-[8%] bottom-[2%] top-[10%] rounded-[50%] blur-3xl"
              style={{ background: legend ? 'var(--grad-ember)' : 'var(--c)', opacity: 0.55 }}
            />
            <div ref={embers} aria-hidden className="absolute inset-x-[20%] bottom-0 h-1/2 rounded-full blur-2xl" style={{ background: 'color-mix(in srgb, var(--c) 40%, transparent)' }} />
            <div data-spot="photo" className="absolute inset-0">
              <PlayerPhoto
                player={player}
                className={`h-full w-full ${player.photoCutout && player.photo ? 'object-contain object-bottom' : 'object-cover object-top'}`}
              />
            </div>
          </div>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 top-4 select-none font-mono text-[clamp(4rem,12vw,8rem)] font-bold leading-none"
            style={{ color: 'transparent', WebkitTextStroke: '1.5px color-mix(in srgb, var(--c) 60%, transparent)' }}
          >
            {player.jerseyNumber}
          </span>
        </div>

        {/* Copy */}
        <div data-spot="text" className="flex flex-col items-start gap-5">
          <p className="eyebrow">{player.role ?? 'Spotlight'}</p>
          <h2 id="spotlight-title" className="section-h2 text-text-hi" style={{ textShadow: 'var(--glow-text)' }}>
            {player.name}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <TierChip tier={player.tier} />
            <span className="font-mono text-sm uppercase tracking-[0.16em] text-text-mid">
              {player.position} &middot; #{player.jerseyNumber}
            </span>
          </div>
          {player.quote ? (
            <blockquote className="max-w-md border-l-2 pl-4 text-lg italic text-text-hi md:text-xl" style={{ borderColor: 'var(--c)' }}>
              &ldquo;{player.quote}&rdquo;
            </blockquote>
          ) : null}
          <dl className="mt-2 grid w-full max-w-md grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} data-spot="stat" className="glass px-3 py-4 text-center">
                <dd className="m-0 font-mono text-3xl font-bold tabular-nums text-text-hi md:text-4xl" style={{ textShadow: 'var(--glow-text)' }}>{s.value}</dd>
                <dt className="mt-1 text-[0.7rem] uppercase tracking-[0.16em] text-text-mid">{s.label}</dt>
              </div>
            ))}
          </dl>
          <div className="mt-2">
            <MagneticButton to={`/player/${player.slug}`} variant="primary">Full profile</MagneticButton>
          </div>
          <Link to="/squad" className="inline-flex min-h-11 items-center text-sm text-text-mid hover:text-text-hi">See the whole squad &rarr;</Link>
        </div>
      </div>
    </section>
  );
}

export default Spotlight;
