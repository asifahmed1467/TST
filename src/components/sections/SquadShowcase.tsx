// Squad Showcase (§4.4). 3D ring (lazy, WebGL only) + accessible HTML overlay.
// - Drag / inertia / snap / arrows / come from useSquadRingController (animation-engineer); auto-rotate is owned by the scene (3D engineer);
//   the scene's own drag + autoRotate are turned off. The scene ref is passed straight to the controller.
// - No WebGL / scene error: snap-scroll row of PlayerCard2D (real links), same overlay + keyboard.
// - Screen readers get: aria-live announcement of the active player + a real list of every player.
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PlayerCard2D } from '@/components/ui/PlayerCard2D';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SplitText } from '@/components/ui/SplitText';
import { TierChip } from '@/components/ui/TierChip';
import { club } from '@/config/club.config';
import { getAllPlayers } from '@/data/selectors';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { tierColor, useBreathe, useCardFlip, useSquadRingController, useSquadRingEntrance } from '@/motion';
import { useAppStore } from '@/store/useAppStore';
import type { SquadRingHandle as SceneHandle } from '@/three/scenes/SquadRingScene';
import type { Player, PlayerStats } from '@/types/player';

const SquadRingScene = lazy(() => import('@/three/scenes/SquadRingScene'));

const STAT_LABEL: Record<keyof PlayerStats, string> = {
  pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending', physical: 'Physical',
};
const pad2 = (n: number) => String(n).padStart(2, '0');

function RingPlaceholder() {
  const orb = useRef<HTMLDivElement>(null);
  useBreathe(orb);
  return (
    <div aria-hidden className="absolute inset-0 grid place-items-center">
      <div ref={orb} className="h-[46%] w-[46%] rounded-full blur-3xl" style={{ background: 'var(--grad-nebula)', opacity: 0.35 }} />
    </div>
  );
}

/** 2D fallback: snap-scroll row of real card links; the active one is lifted. */
function CardRow({ players, active }: { players: Player[]; active: number }) {
  const row = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const ul = row.current;
    const li = ul?.children[active] as HTMLElement | undefined;
    if (!ul || !li) return;
    ul.scrollTo({ left: li.offsetLeft - (ul.clientWidth - li.clientWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
  }, [active, reduced]);
  return (
    <ul ref={row} className="snap-row absolute inset-0 flex snap-x snap-mandatory items-center gap-4 overflow-x-auto px-[calc(50%-5.5rem)] md:px-[calc(50%-7rem)]" aria-label="Squad cards">
      {players.map((p, i) => (
        <li key={p.id} className="w-44 shrink-0 snap-center transition-transform duration-500 md:w-56" style={{ transform: i === active ? 'scale(1.05)' : 'scale(0.86)', opacity: i === active ? 1 : 0.6 }}>
          <PlayerCard2D player={p} priority={i < 3} />
        </li>
      ))}
    </ul>
  );
}

function QuickStats({ player, id, onOpen }: { player: Player; id: string; onOpen: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  return (
    <div id={id} role="region" aria-label={`Quick stats for ${player.name}`} data-tier={player.tier} className="glass mx-auto mt-6 w-full max-w-xl p-5 text-left" style={{ boxShadow: 'var(--glow-soft)' }}>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {(Object.keys(STAT_LABEL) as (keyof PlayerStats)[]).map((k) => (
          <li key={k}>
            <div className="flex items-baseline justify-between font-mono text-xs uppercase tracking-[0.14em] text-text-mid">
              <span>{STAT_LABEL[k]}</span>
              <span className="text-sm font-bold text-text-hi">{player.stats[k]}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full origin-left rounded-full" style={{ background: 'var(--c)', boxShadow: '0 0 10px var(--c)', transform: `scaleX(${player.stats[k] / 100})` }} />
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div><dt className="inline text-text-mid">Formation </dt><dd className="inline font-mono text-text-hi">{club.defaultFormation}</dd></div>
        {player.signatureSkill ? <div><dt className="inline text-text-mid">Signature </dt><dd className="inline text-text-hi">{player.signatureSkill}</dd></div> : null}
      </dl>
      <Link to={`/player/${player.slug}`} onClick={onOpen} className="btn-primary mt-5 !min-h-11 w-full sm:w-auto">Full profile</Link>
    </div>
  );
}

export function SquadShowcase() {
  const pv = usePlayersVersion();
  const players = useMemo(() => getAllPlayers(), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = players.length;
  const webglOk = useAppStore((s) => s.webglOk);
  const [active, setActive] = useState(0);
  const [statsOpen, setStatsOpen] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const { ref: stageRef, inView } = useInViewOnce<HTMLDivElement>({ rootMargin: '200px 0px 200px 0px', threshold: 0 });
  const sectionRef = useRef<HTMLElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle>(null);
  const { openProfile } = useCardFlip();
  const panelId = useId();
  const use3D = webglOk && !sceneFailed && n > 0;
  const current: Player | undefined = players[Math.min(active, Math.max(n - 1, 0))];

  const onChange = useCallback((i: number) => {
    setActive(i);
    setStatsOpen(false);
  }, []);
  const ring = useSquadRingController(carouselRef, sceneRef, { count: n, autoRotate: false, onChange });
  useSquadRingEntrance(sectionRef, sceneRef, overlayRef);

  const setFlipped = useCallback((flipped: boolean) => setStatsOpen(flipped), []);
  const toggleStats = () => {
    setStatsOpen((o) => !o);
    if (use3D) ring.flip();
  };
  const closeStats = () => {
    if (!statsOpen) return;
    setStatsOpen(false);
    sceneRef.current?.flip(false);
  };
  // Hold auto-rotation while the quick stats are open.
  useEffect(() => {
    ring.setHold(statsOpen);
  }, [statsOpen, ring]);

  // Arrow keys / Home / End are handled by the controller; Enter + Esc live here.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      toggleStats();
    } else if (e.key === 'Escape') {
      closeStats();
    }
  };
  const openFull = (e: MouseEvent<HTMLAnchorElement>, p: Player) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const stage = stageRef.current?.getBoundingClientRect() ?? null;
    openProfile(p.slug, { color: tierColor[p.tier], rect: stage && stage.width > 0 ? stage : null });
  };

  return (
    <section ref={sectionRef} id="squad" aria-labelledby="squad-title" className="section-pad relative overflow-hidden">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="squad-title" eyebrow="The squad" title="Meet the legends" lead="Swipe, drag or use the arrow keys. Tap the active card for the quick stats." />

        {n === 0 || !current ? (
          <div className="glass mx-auto mt-12 flex max-w-xl flex-col items-center gap-4 px-6 py-14 text-center" role="status">
            <img src="/players/_silhouette.svg" alt="" width={96} height={144} className="h-36 w-auto opacity-60" />
            <p className="font-display text-xl font-bold uppercase">Squad being assembled</p>
            <p className="text-text-mid">No players on the roster yet. Be the first to wear the number.</p>
            <Link to="/join" className="btn-primary">Join the club</Link>
          </div>
        ) : (
          <div
            ref={carouselRef}
            data-testid="squad-carousel"
            data-cursor="DRAG"
            role="group"
            aria-roledescription="carousel"
            aria-label="Squad carousel. Use left and right arrow keys to change player, Enter for quick stats."
            tabIndex={0}
            onKeyDown={onKey}
            className="mt-8 rounded-[28px] outline-offset-4 md:mt-12"
          >
            <div
              ref={stageRef}
              className="relative mx-auto h-[min(60dvh,32rem)] w-full md:h-[min(68dvh,44rem)]"
            >
              {use3D ? (
                inView ? (
                  <div aria-hidden="true" className="absolute inset-0">
                    <SceneBoundary fallback={null} onError={() => setSceneFailed(true)}>
                      <Suspense fallback={<RingPlaceholder />}>
                        <SquadRingScene
                          ref={sceneRef}
                          className="absolute inset-0"
                          players={players}
                          drag={false}
                          autoRotate
                          formation={club.defaultFormation}
                          onFlipChange={setFlipped}
                        />
                      </Suspense>
                    </SceneBoundary>
                  </div>
                ) : (
                  <RingPlaceholder />
                )
              ) : (
                <CardRow players={players} active={active} />
              )}
            </div>

            {/* HTML overlay under the ring */}
            <div ref={overlayRef} className="relative z-10 mx-auto -mt-2 flex max-w-2xl flex-col items-center gap-4 text-center" data-tier={current.tier}>
              <p className="sr-only" aria-live="polite" aria-atomic="true">
                {`${current.name}, ${current.position}, ${current.tier} tier, overall ${current.overall}. Player ${active + 1} of ${n}.`}
              </p>
              <p className="min-h-[1.2em] font-display text-3xl font-extrabold uppercase leading-none text-text-hi md:text-5xl" style={{ textShadow: 'var(--glow-text)' }}>
                <SplitText key={current.id} as="span" text={current.name} trigger="mount" />
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span className="font-mono text-sm uppercase tracking-[0.18em] text-text-mid">{current.position}</span>
                <TierChip tier={current.tier} />
                <span className="font-mono text-sm text-text-mid">OVR <b className="text-text-hi">{current.overall}</b></span>
              </div>

              <div className="mt-1 flex items-center gap-4">
                <button type="button" onClick={ring.prev} disabled={n < 2} aria-label="Previous player" className="btn-ghost !min-h-12 !w-12 !p-0 disabled:opacity-40">
                  <ChevronLeft aria-hidden size={22} />
                </button>
                <p className="min-w-[6.5rem] font-mono text-lg font-semibold tabular-nums text-text-hi" aria-hidden="true">
                  {pad2(active + 1)} <span className="text-text-low">/</span> {pad2(n)}
                </p>
                <button type="button" onClick={ring.next} disabled={n < 2} aria-label="Next player" className="btn-ghost !min-h-12 !w-12 !p-0 disabled:opacity-40">
                  <ChevronRight aria-hidden size={22} />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button type="button" onClick={toggleStats} aria-expanded={statsOpen} aria-controls={panelId} className="btn-ghost !min-h-11 !text-xs">
                  {statsOpen ? 'Hide quick stats' : 'Quick stats'}
                </button>
                <Link to={`/player/${current.slug}`} onClick={(e) => openFull(e, current)} className="btn-primary !min-h-11 !text-xs">Full profile</Link>
                <Link to="/squad" className="inline-flex min-h-11 items-center px-2 text-sm text-text-mid hover:text-text-hi">All players &rarr;</Link>
              </div>
              {statsOpen ? <QuickStats id={panelId} player={current} onOpen={(e) => openFull(e, current)} /> : null}
            </div>
          </div>
        )}

        {/* Real DOM for assistive tech: every player, never only drawn in WebGL. */}
        {n > 0 && (
          <ul className="sr-only" aria-label="All squad players">
            {players.map((p) => (
              <li key={p.id}>
                <Link to={`/player/${p.slug}`}>{`${p.name}, ${p.position}, number ${p.jerseyNumber}, ${p.tier} tier, overall ${p.overall}`}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default SquadShowcase;
