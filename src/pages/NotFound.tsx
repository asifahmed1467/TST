// Themed 404. `NotFoundView` is also used by /player/:slug for unknown slugs.
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { PageMeta } from '@/components/ui/PageMeta';
import { club } from '@/config/club.config';
import { useBreathe, useDrift, useIgnite, useOrbit } from '@/motion';

export function NotFoundView({ kind = 'page' }: { kind?: 'page' | 'player' }) {
  const ring = useRef<HTMLDivElement>(null);
  const ringB = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const embers = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useOrbit(ring, { period: 24 });
  useOrbit(ringB, { period: 36, direction: -1 });
  useBreathe(halo);
  useDrift(embers, { rise: 100, sway: 20, opacity: 0.7 });
  useIgnite(body, { y: 28 });
  const player = kind === 'player';
  const title = player ? 'Player not found' : 'Page not found';

  return (
    <main id="main" className="page-shell grid place-items-center" aria-labelledby="page-title">
      <PageMeta
        title={`${title} | ${club.name}`}
        description={player ? 'That player is not on the roster.' : 'This page drifted out of the void.'}
        noindex
      />
      <div aria-hidden className="page-glow" />
      <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <div aria-hidden className="relative grid h-64 w-64 place-items-center sm:h-80 sm:w-80">
          <div ref={halo} className="absolute inset-6 rounded-full blur-3xl" style={{ background: 'var(--grad-nebula)', opacity: 0.5 }} />
          <div ref={embers} className="absolute inset-x-12 bottom-6 h-1/3 rounded-full blur-2xl" style={{ background: 'color-mix(in srgb, var(--aura-2) 40%, transparent)' }} />
          <div ref={ring} className="portal-ring absolute inset-0" />
          <div ref={ringB} className="portal-ring portal-ring--b absolute inset-8" />
          {player ? (
            <img src="/players/_silhouette.svg" alt="" width={96} height={144} className="relative h-32 w-auto opacity-70 sm:h-40" />
          ) : (
            <span
              className="relative font-mono text-7xl font-bold leading-none sm:text-8xl"
              style={{ color: 'transparent', WebkitTextStroke: '2px var(--aura-2)', filter: 'drop-shadow(0 0 14px var(--aura-2))' }}
            >
              404
            </span>
          )}
        </div>
        <div ref={body} className="mt-6 flex flex-col items-center gap-5">
          <p className="eyebrow">{player ? 'Roster error' : 'Lost in the void'}</p>
          <h1 id="page-title" className="page-h1 !text-[clamp(2rem,7vw,4.5rem)]">
            <span className="aura-headline" data-text={title}>{title}</span>
          </h1>
          <p className="max-w-md text-text-mid">
            {player
              ? 'There is no player with that name on the squad list. They may have moved on, or the link is mistyped.'
              : 'The page you were looking for does not exist. Head back to the stadium.'}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <MagneticButton to="/" variant="primary">Back to home</MagneticButton>
            <MagneticButton to="/squad" variant="ghost">See the squad</MagneticButton>
          </div>
          <Link to="/join" className="inline-flex min-h-11 items-center text-sm text-text-mid hover:text-text-hi">Want to join the club? &rarr;</Link>
        </div>
      </div>
    </main>
  );
}

export default function NotFound() {
  return <NotFoundView />;
}
