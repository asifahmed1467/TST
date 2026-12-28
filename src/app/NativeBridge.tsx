import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Android glue (does nothing in a normal browser).
 * Back button: close an open dialog or sheet, else go back a page, else on Home ask to press again to exit.
 */
export function NativeBridge() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [toast, setToast] = useState(false);
  const last = useRef(0);
  const path = useRef(pathname);
  path.current = pathname;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    const sub = CapApp.addListener('backButton', () => {
      if (document.querySelector('[role="dialog"]')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }
      if (path.current !== '/') {
        const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
        if (idx > 0) navigate(-1);
        else navigate('/', { replace: true });
        return;
      }
      const now = Date.now();
      if (now - last.current < 2000) { void CapApp.exitApp(); return; }
      last.current = now;
      setToast(true);
      window.setTimeout(() => setToast(false), 2000);
    });
    return () => { void sub.then((h) => h.remove()); };
  }, [navigate]);

  if (!toast) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[300] flex justify-center px-4">
      <span className="rounded-full border border-white/20 bg-black/90 px-5 py-3 text-sm font-semibold text-white">Press back again to exit</span>
    </div>
  );
}
