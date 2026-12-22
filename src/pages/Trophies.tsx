// /trophies — cabinet + achievements timeline (§5.4). Data via selectors only.
// 3D glass cabinet (lazy TrophyScene) with the CSS tiles below it as the accessible list; tiles alone without WebGL.
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AuraButton } from '@/components/ui/AuraButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { club } from '@/config/club.config';
import { getTrophies } from '@/data/selectors';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { dur, easeBezier, useBreathe, useIgnite, useTimelineDraw, useTrophyMotion } from '@/motion';
import { useAppStore, useEffectiveQuality } from '@/store/useAppStore';
import type { TrophyHandle } from '@/three/scenes/TrophyScene';
import type { Trophy, TrophyType } from '@/types/trophy';

const TrophyScene = lazy(() => import('@/three/scenes/TrophyScene'));

const TYPE_LABEL: Record<TrophyType, string> = { cup: 'Cup', medal: 'Medal', star: 'Star' };
const fmt = (iso: string, long = true) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { month: 'short', year: 'numeric' });
};

/** Procedural SVG trophy per type, ember gradient + glow. */
function TrophyIcon({ type }: { type: TrophyType }) {
  const g = useId();
  return (
    <svg viewBox="0 0 120 140" className="h-full w-full overflow-visible" aria-hidden style={{ filter: 'drop-shadow(0 0 10px color-mix(in srgb, var(--legend) 60%, transparent)) drop-shadow(0 0 32px color-mix(in srgb, var(--aura-3) 35%, transparent))' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--aura-3)" />
          <stop offset="0.55" stopColor="var(--legend)" />
          <stop offset="1" stopColor="#fff4cf" />
        </linearGradient>
      </defs>
      {type === 'cup' && (
        <g fill={`url(#${g})`}>
          <path d="M30 14h60v38c0 20-14 34-30 34S30 72 30 52z" />
          <path d="M30 22H12c0 22 8 34 22 38v-8c-8-4-12-12-12-22h8zM90 22h18c0 22-8 34-22 38v-8c8-4 12-12 12-22h-8z" opacity="0.75" />
          <rect x="54" y="84" width="12" height="22" />
          <rect x="36" y="106" width="48" height="12" rx="3" />
        </g>
      )}
      {type === 'medal' && (
        <g>
          <path d="M38 6l22 40 22-40" fill="none" stroke={`url(#${g})`} strokeWidth="9" strokeLinejoin="round" opacity="0.8" />
          <circle cx="60" cy="88" r="32" fill={`url(#${g})`} />
          <circle cx="60" cy="88" r="23" fill="none" stroke="var(--void)" strokeWidth="2.5" opacity="0.55" />
          <path d="M60 72l5 11 12 1.5-9 8 2.5 12L60 98l-10.5 6.5 2.5-12-9-8 12-1.5z" fill="var(--void)" opacity="0.5" />
        </g>
      )}
      {type === 'star' && (
        <g fill={`url(#${g})`}>
          <path d="M60 8l16 36 39 4-29 26 8 38-34-20-34 20 8-38L5 48l39-4z" />
          <rect x="44" y="116" width="32" height="12" rx="3" />
        </g>
      )}
    </svg>
  );
}

function TrophyTile({ t, active, compact, onActive, onSelect }: { t: Trophy; active: boolean; compact: boolean; onActive: () => void; onSelect: () => void }) {
  const cone = useRef<HTMLSpanElement>(null);
  useBreathe(cone, { enabled: active });
  return (
    <AuraButton
      idle
      aria-pressed={active}
      data-testid="trophy-tile"
      onClick={onSelect}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onActive()}
      onFocus={onActive}
      className={`group relative flex h-full w-full flex-col items-center justify-end overflow-hidden rounded-[20px] px-3 pb-5 pt-6 ${compact ? 'min-h-[6rem]' : 'min-h-[14rem]'}`}
      style={{
        background: 'linear-gradient(to bottom, color-mix(in srgb, var(--void-2) 90%, transparent), var(--void-2))',
        ['--c' as string]: 'var(--legend)',
        boxShadow: active ? 'var(--glow-charged)' : '0 0 0 1px color-mix(in srgb, var(--legend) 28%, transparent)',
      }}
    >
      <span
        ref={cone}
        aria-hidden
        className="pointer-events-none absolute inset-x-[10%] top-0 h-[75%]"
        style={{
          background: 'conic-gradient(from 180deg at 50% 0%, transparent 150deg, color-mix(in srgb, var(--legend) 38%, transparent) 180deg, transparent 210deg)',
          opacity: active ? 0.9 : 0.25,
          transition: `opacity ${dur.ui}s var(--ease-aura)`,
        }}
      />
      {compact ? null : (
        <>
          <span aria-hidden className="relative block h-28 w-24 sm:h-32 sm:w-28">
            <TrophyIcon type={t.type} />
          </span>
          <span aria-hidden className="mt-3 h-2 w-24 rounded-[50%] sm:w-28" style={{ background: 'radial-gradient(ellipse, color-mix(in srgb, var(--legend) 55%, transparent), transparent 70%)' }} />
        </>
      )}
      <span className="mt-3 line-clamp-2 text-center font-display text-sm font-bold uppercase leading-tight text-text-hi">{t.name}</span>
      <span className="mt-1 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-text-mid">{fmt(t.date, false)}</span>
    </AuraButton>
  );
}

function Cabinet({ trophies }: { trophies: Trophy[] }) {
  const [selected, setSelected] = useState(trophies[0]?.id ?? '');
  const [hover, setHover] = useState<string | null>(null);
  const activeId = hover ?? selected;
  const active = trophies.find((t) => t.id === activeId) ?? trophies[0];
  const panel = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const sceneRef = useRef<TrophyHandle>(null);
  // CSS cards lift / tilt / glow; the 3D scene owns its own trophy lift + spotlight (selection is mirrored below).
  const tm = useTrophyMotion({ cards });
  const webglOk = useAppStore((st) => st.webglOk);
  const quality = useEffectiveQuality();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const use3D = webglOk && quality !== 'low' && !failed;
  const selectedIndex = Math.max(0, trophies.findIndex((t) => t.id === selected));
  const activeIndex = Math.max(0, trophies.findIndex((t) => t.id === activeId));
  useIgnite(panel, { y: 24 });
  useEffect(() => {
    tm.select(selectedIndex);
  }, [tm, selectedIndex]);
  useEffect(() => {
    sceneRef.current?.hover(hover ? activeIndex : null);
  }, [hover, activeIndex, ready]);
  const pick = (i: number) => {
    setSelected(trophies[i]?.id ?? '');
    setHover(null);
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10" onPointerLeave={() => setHover(null)}>
      <div className="min-w-0">
        {use3D ? (
          <div aria-hidden="true" className="relative mb-6 h-[min(62dvh,34rem)] w-full overflow-hidden rounded-[24px] md:h-[min(56dvh,38rem)]" data-testid="trophy-stage" style={{ boxShadow: 'var(--glow-soft)' }}>
            <SceneBoundary fallback={null} onError={() => setFailed(true)}>
              <Suspense fallback={null}>
                <TrophyScene
                  ref={sceneRef}
                  className="absolute inset-0"
                  trophies={trophies}
                  selectedIndex={selectedIndex}
                  onHover={(i) => setHover(i === null ? null : (trophies[i]?.id ?? null))}
                  onSelect={(i) => pick(i ?? selectedIndex)}
                  onReady={() => setReady(true)}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        ) : null}
        <ul ref={grid} aria-label="Trophy shelf" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {trophies.map((t, i) => (
            <li
              key={t.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              className="min-w-0"
              {...tm.cardProps(i)}
            >
              <TrophyTile t={t} active={t.id === activeId} compact={use3D} onActive={() => setHover(t.id)} onSelect={() => pick(i)} />
            </li>
          ))}
        </ul>
      </div>
      <div ref={panel} className="glass p-6 lg:sticky lg:top-28" aria-live="polite" data-testid="trophy-info">
        {active && (
          <motion.div key={active.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: dur.ui, ease: easeBezier.aura as unknown as number[] }}>
            <p className="eyebrow">{TYPE_LABEL[active.type]}</p>
            <h3 className="mt-3 font-display text-2xl font-bold uppercase leading-tight text-text-hi" style={{ textShadow: '0 0 12px color-mix(in srgb, var(--legend) 55%, transparent)' }}>{active.name}</h3>
            <dl className="mt-5 grid gap-3">
              <div>
                <dt className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-text-mid">Competition</dt>
                <dd className="m-0 text-text-hi">{active.competition}</dd>
              </div>
              <div>
                <dt className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-text-mid">Won</dt>
                <dd className="m-0 text-text-hi"><time dateTime={active.date}>{fmt(active.date)}</time></dd>
              </div>
            </dl>
            {active.description ? <p className="mt-5 text-text-mid">{active.description}</p> : null}
          </motion.div>
        )}
      </div>
    </div>
  );
}

interface Node { id: string; date: string; title: string; text?: string; kind: 'start' | 'trophy' }

/** Markup contract of useTimelineDraw: [data-tl="dot"] is the light, [data-tl="card"][data-side] slides in. */
function TimelineItem({ node, side, nodeRef }: { node: Node; side: 'l' | 'r'; nodeRef: (el: HTMLLIElement | null) => void }) {
  return (
    <li ref={nodeRef} className="relative pl-12 md:grid md:grid-cols-2 md:gap-16 md:pl-0">
      <span
        data-tl="dot"
        aria-hidden
        className="absolute left-4 top-6 z-10 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 md:left-1/2"
        style={{ borderColor: 'var(--legend)', background: 'var(--legend)', boxShadow: '0 0 12px var(--legend), 0 0 32px color-mix(in srgb, var(--legend) 50%, transparent)' }}
      />
      <div data-tl="card" data-side={side} className={`glass p-5 md:max-w-md ${side === 'l' ? 'md:col-start-1 md:justify-self-end' : 'md:col-start-2'}`}>
        <time dateTime={node.date} className="font-mono text-xs uppercase tracking-[0.18em] text-aura-2">{fmt(node.date)}</time>
        <p className="mt-2 font-display text-lg font-bold uppercase leading-tight text-text-hi">{node.title}</p>
        {node.text ? <p className="mt-2 text-sm text-text-mid">{node.text}</p> : null}
      </div>
    </li>
  );
}

function Timeline({ trophies }: { trophies: Trophy[] }) {
  const nodes: Node[] = useMemo(
    () => [
      { id: 'founded', date: `${club.foundedYear}-01-01`, title: `${club.name} is founded`, text: 'The aura begins.', kind: 'start' as const },
      ...[...trophies].reverse().map((t) => ({ id: t.id, date: t.date, title: t.name, text: t.competition, kind: 'trophy' as const })),
    ],
    [trophies],
  );
  const wrap = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLElement | null)[]>([]);
  useTimelineDraw(line, els, { count: nodes.length, container: wrap });
  return (
    <div ref={wrap} className="relative">
      <div aria-hidden className="absolute bottom-0 left-4 top-0 w-px -translate-x-1/2 bg-white/10 md:left-1/2" />
      <div
        ref={line}
        aria-hidden
        className="absolute bottom-0 left-4 top-0 w-[2px] -translate-x-1/2 md:left-1/2"
        style={{ background: 'var(--grad-ember)', boxShadow: '0 0 14px var(--aura-3)' }}
      />
      <ol aria-label="Club achievements" className="relative flex flex-col gap-8 md:gap-10">
        {nodes.map((n, i) => (
          <TimelineItem
            key={n.id}
            node={n}
            side={i % 2 === 0 ? 'l' : 'r'}
            nodeRef={(el) => {
              els.current[i] = el;
            }}
          />
        ))}
      </ol>
    </div>
  );
}

export default function Trophies() {
  const trophies = useMemo(() => getTrophies(), []);
  const head = useRef<HTMLDivElement>(null);
  useIgnite(head, { y: 24 });
  return (
    <main id="main" className="page-shell" aria-labelledby="page-title">
      <PageMeta
        title={`Trophies — the cabinet & achievements | ${club.name}`}
        description={`Every trophy ${club.name} has won, and the milestones along the way.`}
        path="/trophies"
      />
      <div aria-hidden className="page-glow" />
      <div className="relative mx-auto max-w-6xl">
        <div ref={head}>
          <PageHeader eyebrow="Hall of fame" title="Trophies" lead="Silverware, medals and stars won under the aura.">
            <p className="mt-5 font-mono text-sm text-text-mid" role="status">
              <span className="text-lg font-bold text-text-hi tabular-nums" style={{ textShadow: 'var(--glow-text)' }}>{trophies.length}</span>
              {trophies.length === 1 ? ' trophy in the cabinet' : ' trophies in the cabinet'}
            </p>
          </PageHeader>
        </div>

        <section aria-labelledby="cabinet-title" className="mt-10 md:mt-14">
          <h2 id="cabinet-title" className="sr-only">Trophy cabinet</h2>
          {trophies.length === 0 ? (
            <EmptyState title="The cabinet is empty" text="No trophies yet. The first piece of silverware will shine right here." />
          ) : (
            <Cabinet trophies={trophies} />
          )}
        </section>

        {trophies.length > 0 && (
          <Reveal as="section" aria-labelledby="timeline-title" className="mt-20 md:mt-32">
            <SectionHeading id="timeline-title" eyebrow="The journey" title="Achievements" />
            <div className="mt-10 md:mt-14">
              <Timeline trophies={trophies} />
            </div>
          </Reveal>
        )}
      </div>
    </main>
  );
}
