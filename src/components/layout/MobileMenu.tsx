import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { ClubWordmark } from '@/components/ui/ClubWordmark';
import { NAV_LINKS } from './navLinks';

interface Props { open: boolean; onClose: () => void }

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal dialog behaviour: focus moves to the first link on open, Tab cycles over the links plus the
 * opener (the burger stays visible above the sheet and is the close control), Esc closes, and focus
 * returns to the opener on close (unless a link was followed: the route change owns focus then).
 */
export function MobileMenu({ open, onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const followed = useRef(false);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    followed.current = false;
    const raf = requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const trigger = opener.current;
      if (trigger && trigger.isConnected) items.push(trigger);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const cur = document.activeElement;
      if (e.shiftKey && (cur === first || !items.includes(cur as HTMLElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (cur === last || !items.includes(cur as HTMLElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.documentElement.classList.add('overlay-open');
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('overlay-open');
      document.body.style.overflow = prev;
      const el = opener.current;
      if (!followed.current && el && el.isConnected) el.focus();
    };
  }, [open, onClose]);

  return (
    <>
    {open && (
        <div
          ref={dialog}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          className="fixed inset-0 z-[80] flex min-h-[100dvh] flex-col justify-center bg-[#07040f] bg-[radial-gradient(120%_80%_at_80%_0%,#1b0e3d_0%,#07040f_60%)] px-6 sm:px-8"
        >
                    <div aria-hidden className="mb-8"><ClubWordmark text="short" crestSize={44} wordClassName="text-4xl" /></div>
          <nav aria-label="Mobile">
            <ul className="flex flex-col gap-3">
              {NAV_LINKS.map((l, i) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    onClick={() => {
                      followed.current = true;
                      onClose();
                    }}
                    className={({ isActive }) =>
                      `group relative flex min-h-14 items-center gap-4 overflow-hidden rounded-2xl border px-5 py-3 font-display text-xl font-extrabold uppercase tracking-[0.14em] text-white ${
                        isActive
                          ? 'border-[color:var(--aura-2)] bg-[linear-gradient(90deg,rgba(124,58,237,0.55),rgba(6,182,212,0.35))] shadow-[0_0_24px_rgba(124,58,237,0.5)]'
                          : 'border-white/15 bg-white/[0.07]'
                      }`
                    }
                  >
                    <span aria-hidden className="font-mono text-xs font-bold tracking-widest text-[color:var(--aura-2)]">0{i + 1}</span>
                    <span className="flex-1 [text-shadow:0_0_14px_rgba(167,139,250,0.7)]">{l.label}</span>
                    <span aria-hidden className="text-lg text-[color:var(--aura-2)]">→</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}

export default MobileMenu;
