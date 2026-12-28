import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useAuth } from '@/app/auth/AuthContext';
import { supabaseConfigured } from '@/app/supabase';
import { APP_VERSION } from '@/app/version';
import { club } from '@/config/club.config';
import { getReducedMotion } from '@/hooks/useReducedMotion';
import { useAppStore } from '@/store/useAppStore';

const row = 'flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-white/12 bg-white/[0.06] px-5 py-3';

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-[linear-gradient(90deg,#7c3aed,#06b6d4)]' : 'bg-white/20'}`}>
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? 'left-7' : 'left-1'}`} />
    </button>
  );
}

export default function Settings() {
  const audioOn = useAppStore((s) => s.audioOn);
  const setAudioOn = useAppStore((s) => s.setAudioOn);
  const graphics = useAppStore((s) => s.graphics);
  const setGraphics = useAppStore((s) => s.setGraphics);
  const { profile, signOut } = useAuth();
  const reduce = getReducedMotion();
  const setReduce = (v: boolean) => {
    try { localStorage.setItem('aura.reduce', v ? '1' : '0'); } catch { /* storage unavailable */ }
    window.location.reload();
  };

  return (
    <main id="main" className="relative min-h-[100dvh] overflow-x-clip px-5 pb-28 pt-28 md:px-10 md:pt-36">
      <Helmet><title>{`Settings — ${club.name}`}</title></Helmet>
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--aura-2)]">App</p>
      <h1 className="mt-2 font-display text-4xl font-black uppercase leading-none text-text-hi md:text-6xl">Settings</h1>
      <div className="mt-8 flex max-w-xl flex-col gap-3">
        <div className={row}>
          <div><p className="text-base font-semibold text-white">Music</p><p className="text-sm text-text-mid">Plays while the app is open, pauses in the background.</p></div>
          <Switch on={audioOn} onChange={setAudioOn} label="Music" />
        </div>
        <div className={`${row} flex-col items-stretch`}>
          <div><p className="text-base font-semibold text-white">Graphics</p><p className="text-sm text-text-mid">Auto picks for your phone. Choose Low if it feels slow.</p></div>
          <div role="radiogroup" aria-label="Graphics" className="mt-2 grid grid-cols-3 gap-2">
            {(['auto', 'high', 'low'] as const).map((g) => (
              <button key={g} type="button" role="radio" aria-checked={graphics === g} onClick={() => setGraphics(g)}
                className={`min-h-12 rounded-xl border text-sm font-bold uppercase tracking-wider ${graphics === g ? 'border-[color:var(--aura-2)] bg-[linear-gradient(90deg,rgba(124,58,237,0.55),rgba(6,182,212,0.35))] text-white' : 'border-white/15 bg-white/5 text-white/70'}`}>{g}</button>
            ))}
          </div>
        </div>
        <div className={row}>
          <div><p className="text-base font-semibold text-white">Reduce motion</p><p className="text-sm text-text-mid">Calmer animations. The app restarts the page to apply it.</p></div>
          <Switch on={reduce} onChange={setReduce} label="Reduce motion" />
        </div>
        <div className={row}>
          <p className="text-base font-semibold text-white">Version</p><p className="font-mono text-sm text-text-mid">TST Hub {APP_VERSION}</p>
        </div>
        <p className="px-1 pt-2 text-xs leading-relaxed text-text-mid">The Scout of Titans is an independent community club. Not affiliated with, endorsed or sponsored by KONAMI.</p>
        {supabaseConfigured && profile && (
          <div className={`${row} flex-col items-stretch`}>
            <div><p className="text-base font-semibold text-white">Account</p><p className="break-all text-sm text-text-mid">{profile.email} · {profile.role}</p></div>
            <button type="button" onClick={() => void signOut()} className="min-h-11 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white">Log out</button>
          </div>
        )}
        <Link to="/privacy" className={row}><span className="text-base font-semibold text-white">Privacy policy</span><span aria-hidden>›</span></Link>
        {supabaseConfigured && <Link to="/delete-account" className={row}><span className="text-base font-semibold text-red-300">Delete account</span><span aria-hidden>›</span></Link>}
      </div>
    </main>
  );
}
