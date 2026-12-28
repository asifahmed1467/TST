import { Helmet } from 'react-helmet-async';
import { club } from '@/config/club.config';

export default function Privacy() {
  const h = 'mt-8 font-display text-xl font-bold uppercase text-text-hi';
  return (
    <main id="main" className="relative min-h-[100dvh] px-5 pb-28 pt-28 md:px-10 md:pt-36">
      <Helmet><title>{`Privacy policy — ${club.name}`}</title></Helmet>
      <h1 className="font-display text-4xl font-black uppercase text-text-hi md:text-6xl">Privacy policy</h1>
      <div className="mt-4 max-w-2xl space-y-3 text-text-mid">
        <p>TST Hub is the club app for The Scout of Titans. Last updated 28 December 2026.</p>
        <h2 className={h}>What we keep</h2>
        <p>Your email, a password (stored only as a hash by Supabase, our login provider), your name, the roster player you chose, your role, and friendly match stats you add. On your phone, the login session is encrypted with a key in the Android Keystore.</p>
        <h2 className={h}>What the app contains</h2>
        <p>Club information that is already public on the club website: player names, photos, shirt numbers, in-game IDs, phone models, Facebook links and COBEG match statistics.</p>
        <h2 className={h}>What we do not do</h2>
        <p>No ads, no analytics, no tracking, and we never sell or share your data.</p>
        <h2 className={h}>Your choices</h2>
        <p>You can delete your account in the app (Settings) or at <a className="underline" href="/delete-account">/delete-account</a>. This removes your login, profile, player link and the stats you added. To ask for a copy or a correction, contact the club admin.</p>
        <h2 className={h}>Not affiliated</h2>
        <p>Fan-made. Not affiliated with, endorsed by, or sponsored by KONAMI. eFootball is a trademark of KONAMI.</p>
      </div>
    </main>
  );
}
