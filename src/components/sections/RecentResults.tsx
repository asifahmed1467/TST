// Recent Results (§4.9): W cyan / D violet / L muted magenta. 3-col grid >= md, snap-scroll row on mobile.
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { matches } from '@/data/matches';
import { fx, stagger, useBreathe, useIgnite, useOrbit } from '@/motion';
import type { Match, MatchResult } from '@/types/match';

const resultOf = (m: Match): MatchResult => (m.scoreFor > m.scoreAgainst ? 'W' : m.scoreFor < m.scoreAgainst ? 'L' : 'D');
const RESULT_WORD: Record<MatchResult, string> = { W: 'Win', D: 'Draw', L: 'Loss' };
const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

function EmptyResults() {
  const ring = useRef<HTMLSpanElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  useOrbit(ring, { period: 20 });
  useBreathe(ball);
  return (
    <div className="glass mx-auto flex max-w-xl flex-col items-center gap-6 px-6 py-14 text-center" role="status">
      <span className="relative grid h-24 w-24 place-items-center">
        <span ref={ring} aria-hidden className="portal-ring absolute inset-0" />
        <span ref={ball} aria-hidden className="loader-ball" />
      </span>
      <p className="font-display text-2xl font-bold uppercase text-text-hi">Season starting soon</p>
      <p className="text-text-mid">No matches have been played yet. The first results will land here.</p>
    </div>
  );
}

export function RecentResults() {
  const list = [...matches].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const { ref, inView } = useInViewOnce<HTMLUListElement>();
  const cards = useRef<HTMLElement[]>([]);
  useIgnite(cards, { when: inView && list.length > 0, stagger: stagger.cards, y: fx.ignite.y });

  return (
    <section id="results" aria-labelledby="results-title" className="section-pad relative">
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="results-title" eyebrow="Match centre" title="Recent results" />
        <div className="mt-10 md:mt-14">
          {list.length === 0 ? (
            <EmptyResults />
          ) : (
            <ul
              ref={ref}
              className="snap-row -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0"
              aria-label="Latest matches"
              tabIndex={0}
            >
              {list.map((m, i) => {
                const r = resultOf(m);
                return (
                  <li
                    key={m.id}
                    ref={(el) => {
                      if (el) cards.current[i] = el;
                    }}
                    data-result={r}
                    className="result-card min-w-[78%] shrink-0 snap-center sm:min-w-[46%] md:min-w-0"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-text-mid">{m.competition}</span>
                      <span
                        className="inline-flex min-w-[2.25rem] items-center justify-center rounded-full border px-2.5 py-1 font-mono text-xs font-bold"
                        style={{
                          color: 'color-mix(in srgb, var(--c) 65%, white)',
                          borderColor: 'color-mix(in srgb, var(--c) 60%, transparent)',
                          background: 'color-mix(in srgb, var(--c) 14%, transparent)',
                          boxShadow: 'var(--glow-soft)',
                        }}
                      >
                        <span aria-hidden>{r}</span>
                        <span className="sr-only">{RESULT_WORD[r]}</span>
                      </span>
                    </div>
                    <p className="mt-5 font-display text-lg font-bold uppercase leading-tight text-text-hi">
                      <span className="text-text-mid">vs </span>
                      {m.opponent}
                    </p>
                    <p className="mt-4 font-mono text-5xl font-bold tabular-nums text-text-hi" style={{ textShadow: 'var(--glow-text)' }}>
                      {m.scoreFor}
                      <span className="mx-2 text-text-low">:</span>
                      {m.scoreAgainst}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-text-mid">
                      <time dateTime={m.date}>{fmtDate(m.date)}</time>
                      {m.highlightsUrl ? (
                        <a href={m.highlightsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-aura-2 hover:underline">
                          Highlights<span className="sr-only"> (opens in new tab)</span>
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {list.length > 0 && (
          <p className="mt-2 text-sm text-text-mid md:mt-6">
            <Link to="/squad" className="inline-flex min-h-11 items-center text-aura-2 hover:underline">Meet the squad behind the results &rarr;</Link>
          </p>
        )}
      </div>
    </section>
  );
}

export default RecentResults;
