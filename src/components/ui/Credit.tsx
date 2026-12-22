import { useInViewOnce } from '@/hooks/useInViewOnce';
import '@/styles/credit.css';

const NAME = 'ASIF AHMED';

/** Animated "Developed by" signature + copyright. Letters ignite in once on view, then shimmer idles. */
export function Credit() {
  const { ref, inView } = useInViewOnce<HTMLDivElement>({ rootMargin: '0px 0px -5% 0px' });
  return (
    <div ref={ref} className={`credit ${inView ? 'is-in' : ''}`}>
      <span className="credit__line" aria-hidden />
      <p className="credit__by" aria-hidden>Developed by</p>
      <p className="credit__name" aria-hidden>
        {NAME.split('').map((ch, i) => (
          <span key={i} className="credit__ch" style={{ ['--i' as string]: i }}>
            {ch === ' ' ? ' ' : ch}
          </span>
        ))}
      </p>
      <span className="sr-only">Developed by Asif Ahmed.</span>
      <p className="credit__rights">
        &copy; {new Date().getFullYear()} Asif Ahmed &middot; All rights reserved
      </p>
    </div>
  );
}

export default Credit;
