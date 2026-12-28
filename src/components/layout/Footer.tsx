import { useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { club } from '@/config/club.config';
import { getLenis } from '@/hooks/useLenis';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { dur, ease, gsap, useAuraInteraction } from '@/motion';
import { useAppStore, type GraphicsSetting } from '@/store/useAppStore';
import { Credit } from '@/components/ui/Credit';
import { NAV_LINKS } from './navLinks';

const SOCIAL_LABEL: Record<string, string> = {
  discord: 'Discord', youtube: 'YouTube', facebook: 'Facebook', tiktok: 'TikTok', whatsapp: 'WhatsApp',
};
const GRAPHICS: GraphicsSetting[] = ['auto', 'high', 'low'];

function GraphicsMenu() {
  const [open, setOpen] = useState(false);
  const graphics = useAppStore((s) => s.graphics);
  const setGraphics = useAppStore((s) => s.setGraphics);
  return (
    <div className="relative">
      <button
        type="button"
        className="btn-ghost !min-h-11 !px-4 !text-xs"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Graphics: {graphics}
      </button>
      {open && (
        <div role="group" aria-label="Graphics quality" className="glass absolute bottom-full right-0 z-10 mb-2 flex w-40 flex-col p-1.5 !bg-void-2">
          {GRAPHICS.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={graphics === g}
              onClick={() => { setGraphics(g); setOpen(false); }}
              className={`min-h-11 rounded-xl px-3 text-left text-sm uppercase tracking-wider ${graphics === g ? 'text-text-hi' : 'text-text-mid hover:text-text-hi'}`}
              style={graphics === g ? { background: 'color-mix(in srgb, var(--aura-1) 25%, transparent)' } : undefined}
            >
              {g}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Footer() {
  const socials = Object.entries(club.socials).filter(([, url]) => Boolean(url));
  const reduced = useReducedMotion();
  const topBtn = useRef<HTMLButtonElement>(null);
  const [rocket, setRocket] = useState<{ x: number; y: number } | null>(null);
  useAuraInteraction(topBtn);

  // Lenis glide to the top while the rocket flies up (rocket is a CSS flight, skipped on reduced motion).
  const toTop = () => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { duration: dur.cinematic, easing: gsap.parseEase(ease.glide) });
    else window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    const r = topBtn.current?.getBoundingClientRect();
    if (r && !reduced) setRocket({ x: r.left + r.width / 2 - 12, y: r.top + r.height / 2 - 12 });
  };

  return (
    <footer className="relative mt-24 border-t border-white/10 bg-void px-6 pb-10 pt-16" aria-labelledby="footer-title">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: 'var(--grad-plasma)', opacity: 0.6 }} />
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="flex items-start gap-4">
          <img src={club.crest} alt={`${club.name} crest`} width={56} height={64} loading="lazy" decoding="async" className="h-16 w-auto" />
          <div>
            <h2 id="footer-title" className="wm-host !text-xl font-display font-bold uppercase !tracking-wide">
              <span className="wm !text-2xl" data-text={club.shortName} aria-hidden="true">{club.shortName}</span>
              <span className="mt-1 block text-xs font-semibold tracking-[0.16em] text-text-mid">{club.name}</span>
            </h2>
            <p className="mt-2 max-w-xs text-sm text-text-mid">{club.tagline}</p>
          </div>
        </div>

        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="inline-flex min-h-11 min-w-11 items-center text-sm uppercase tracking-[0.14em] text-text-mid hover:text-text-hi">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {socials.length > 0 && (
          <ul aria-label="Social links" className="flex flex-wrap content-start gap-2">
            {socials.map(([key, url]) => (
              <li key={key}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost !min-h-11 !px-4 !text-xs"
                >
                  {SOCIAL_LABEL[key] ?? key}
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mx-auto mt-14 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/5 pt-6 text-xs text-text-mid">
        <p>
          &copy; {new Date().getFullYear()} {club.name}. Not affiliated with KONAMI. eFootball is a trademark of its owner.
        </p>
        <div className="flex items-center gap-3">
          <GraphicsMenu />
          <button ref={topBtn} type="button" onClick={toTop} className="btn-primary !min-h-11 !px-5 !text-xs" aria-label="Back to top">
            <Rocket aria-hidden size={16} /> Top
          </button>
          {rocket ? (
            <span aria-hidden className="rocket" style={{ left: rocket.x, top: rocket.y }} onAnimationEnd={() => setRocket(null)}>
              <Rocket size={24} />
            </span>
          ) : null}
        </div>
      </div>
      <div className="mx-auto max-w-7xl"><Credit /></div>
    </footer>
  );
}

export default Footer;
