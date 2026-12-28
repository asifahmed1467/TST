import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { appMode } from '@/app/mode';
import { useAuth } from '@/app/auth/AuthContext';
import type { Role } from '@/app/supabase';

export const card = 'rounded-3xl border border-white/12 bg-white/[0.06] p-5';
export const page = 'relative min-h-[100dvh] overflow-x-clip px-5 pb-32 pt-24 md:px-10 md:pt-36';

/** Pages that only approved members (or admins) of the Android app may open. */
export function Guard({ need = 'member', children }: { need?: Role; children: ReactNode }) {
  const { profile } = useAuth();
  const ok = appMode && profile && (need === 'admin' ? profile.role === 'admin' : profile.role !== 'pending');
  if (ok) return <>{children}</>;
  return (
    <main id="main" className={page}>
      <div className={`${card} mx-auto max-w-md text-center text-text-mid`}>
        <p className="text-white">{appMode ? 'You do not have access to this page.' : 'This page is part of the TST Hub Android app.'}</p>
        <Link to="/" className="mt-4 inline-block min-h-11 text-[color:var(--aura-2)] underline">Back to Home</Link>
      </div>
    </main>
  );
}
