// Animate-once visibility: flips to true the first time the element enters the viewport,
// then disconnects (never re-triggers on scroll-up, §6.1).
import { useEffect, useRef, useState } from 'react';

export interface InViewOnceOptions {
  /** Default '0px 0px -10% 0px'. */
  rootMargin?: string;
  threshold?: number;
}

export function useInViewOnce<T extends Element = HTMLDivElement>(opts: InViewOnceOptions = {}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  const { rootMargin = '0px 0px -10% 0px', threshold = 0.1 } = opts;
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, rootMargin, threshold]);
  return { ref, inView };
}

export default useInViewOnce;
