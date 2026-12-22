import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { club } from '@/config/club.config';
import { useAuraInteraction } from '@/motion';
import { dur, easeBezier } from '@/motion/tokens';
import { ClubWordmark } from '@/components/ui/ClubWordmark';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { MobileMenu } from './MobileMenu';
import { AccountButton } from './AccountButton';
import { NAV_LINKS } from './navLinks';

export function Navbar() {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const lastY = useRef(0);
  const touch = useMemo(() => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768, []);
  const { pathname } = useLocation();
  const close = useCallback(() => setOpen(false), []);
  const joinRef = useRef<HTMLAnchorElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  useAuraInteraction(joinRef);
  useAuraInteraction(burgerRef, { idle: false });

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      // Phones keep the bar visible always: momentum scroll and the address bar made it vanish at random.
      if (touch) { setHidden(false); return; }
      if (y < 120) { setHidden(false); lastY.current = Math.max(0, y); return; }
      if (Math.abs(y - lastY.current) > 24) {
        setHidden(y > lastY.current);
        lastY.current = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [touch]);

  const hide = hidden && !open;

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-[100] transition-transform"
        style={{ transform: hide ? 'translateY(-110%)' : 'translateY(0)', transitionDuration: 'var(--dur-ui)', transitionTimingFunction: 'var(--ease-aura)' }}
      >
        <div
          className={`mx-auto mt-3 flex h-14 max-w-7xl items-center justify-between gap-3 rounded-full border px-3 pl-4 transition-colors md:mt-4 md:px-4 ${
            scrolled || open ? 'glass glass--blur border-white/10' : 'border-transparent'
          }`}
          style={{ width: "calc(100% - 1.5rem)" }}
        >
          <Link to="/" className="wm-host flex min-h-11 min-w-11 items-center justify-center" aria-label={`${club.name} home`}>
            <ClubWordmark text="short" crestSize={32} wordClassName="text-lg sm:text-xl" />
          </Link>

          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV_LINKS.filter((l) => l.to !== '/join').map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    className={({ isActive }) =>
                      `relative inline-flex min-h-11 items-center px-4 text-sm font-medium uppercase tracking-[0.12em] transition-colors ${
                        isActive ? 'text-text-hi' : 'text-text-mid hover:text-text-hi'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {l.label}
                        {isActive && (
                          <motion.span
                            layoutId="nav-underline"
                            aria-hidden
                            className="absolute inset-x-4 bottom-1.5 h-[2px] rounded-full"
                            style={{ background: 'var(--grad-plasma)', boxShadow: '0 0 12px var(--aura-2)' }}
                            transition={{ duration: dur.ui, ease: easeBezier.aura as unknown as number[] }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <SoundToggle />
            <AccountButton />
            <Link ref={joinRef} to="/join" className="btn-primary hidden !min-h-11 !min-w-11 !px-5 lg:inline-flex">
              Join
            </Link>
            <button
              ref={burgerRef}
              type="button"
              className="relative grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-glass lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              <span aria-hidden className="relative block h-3 w-5">
                <span className="absolute inset-x-0 top-0 h-[2px] rounded bg-text-hi transition-transform" style={{ transform: open ? 'translateY(5px) rotate(45deg)' : undefined, transitionDuration: 'var(--dur-micro)', transitionTimingFunction: 'var(--ease-aura)' }} />
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded bg-text-hi transition-transform" style={{ transform: open ? 'translateY(-5px) rotate(-45deg)' : undefined, transitionDuration: 'var(--dur-micro)', transitionTimingFunction: 'var(--ease-aura)' }} />
              </span>
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={open} onClose={close} />
    </>
  );
}

export default Navbar;
