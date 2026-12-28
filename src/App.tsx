import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuraSky } from './motion/cinema/AuraSky';
import { AuraField } from './motion/cinema/AuraField';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { GrainOverlay } from './components/layout/GrainOverlay';
import { getReducedMotion } from './hooks/useReducedMotion';
import { NativeBridge } from './app/NativeBridge';
import { AuthProvider } from './app/auth/AuthContext';
import { appMode } from './app/mode';
import { OfflineSync } from './app/OfflineSync';
import { AuthGate } from './app/auth/AuthGate';
import { BottomNav } from './components/layout/BottomNav';
import { PageTransition } from './components/layout/PageTransition';
import { CustomCursor } from './components/ui/CustomCursor';
import { Loader } from './components/sections/Loader';
import { MusicPrompt } from './components/ui/MusicPrompt';
import { useLenis } from './hooks/useLenis';
import { useAuthStore } from './store/useAuthStore';
import { usePlayerEditsStore } from './store/usePlayerEditsStore';
import { useQualityTier, useWebGLCheck } from './hooks/useQualityTier';

const ScrollWorld = lazy(() => import('./three/scenes/ScrollWorld'));
const loadHome = () => import('./pages/Home');
const Home = lazy(loadHome);
const loadSquad = () => import('./pages/Squad');
const Squad = lazy(loadSquad);
const loadPlayerProfile = () => import('./pages/PlayerProfile');
const PlayerProfile = lazy(loadPlayerProfile);
const loadTactics = () => import('./pages/Tactics');
const Tactics = lazy(loadTactics);
const loadTrophies = () => import('./pages/Trophies');
const Trophies = lazy(loadTrophies);
const loadClubStats = () => import('./pages/ClubStats');
const ClubStats = lazy(loadClubStats);
const loadMemories = () => import('./pages/Memories');
const Memories = lazy(loadMemories);
const loadSettings = () => import('./pages/Settings');
const Settings = lazy(loadSettings);
const loadDeleteAccount = () => import('./pages/DeleteAccount');
const DeleteAccount = lazy(loadDeleteAccount);
const loadPrivacy = () => import('./pages/Privacy');
const Privacy = lazy(loadPrivacy);
const loadAddStats = () => import('./pages/AddStats');
const AddStats = lazy(loadAddStats);
const loadFriendly = () => import('./pages/Friendly');
const Friendly = lazy(loadFriendly);
const loadAdmin = () => import('./pages/Admin');
const Admin = lazy(loadAdmin);
const loadAppAdmin = () => import('./pages/AppAdmin');
const AppAdmin = lazy(loadAppAdmin);
const loadJoin = () => import('./pages/Join');
const Join = lazy(loadJoin);
const loadNotFound = () => import('./pages/NotFound');
const NotFound = lazy(loadNotFound);
const Community = lazy(() => import('./pages/Community'));
const News = lazy(() => import('./pages/News'));
const SubmitStats = lazy(() => import('./pages/SubmitStats'));
const Login = lazy(() => import('./pages/Login'));
const AuthLink = lazy(() => import('./pages/AuthLink'));
const Account = lazy(() => import('./pages/Account'));

// Transparent on purpose: a solid fallback flashed a blank screen while a page's code loaded.
function RouteFallback() {
  return <div className="min-h-[100dvh]" aria-busy="true" />;
}

// Warm every page's code shortly after the first paint so tapping a link never waits for it.
const PAGE_LOADERS = [loadHome,loadSquad,loadPlayerProfile,loadTactics,loadTrophies,loadClubStats,loadMemories,loadSettings,loadDeleteAccount,loadPrivacy,loadAddStats,loadFriendly,loadAdmin,loadAppAdmin,loadJoin,loadNotFound];
function prefetchPages() {
  const run = () => PAGE_LOADERS.forEach((l, i) => window.setTimeout(() => { void l(); }, i * 250));
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(run, { timeout: 4000 }); else window.setTimeout(run, 2500);
}

const isTouch = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

export default function App() {
  const location = useLocation();
  useLenis();
  useEffect(() => { prefetchPages(); }, []);
  useQualityTier();
  useWebGLCheck();
  usePlayerEditsStore((s) => s.version); // re-render (not remount) when admin edits arrive
  // The website's own login and edits live on the Vercel API; the app uses Supabase instead.
  useEffect(() => { if (!appMode) { void useAuthStore.getState().refresh(); void usePlayerEditsStore.getState().load(); } }, []);

  return (
    <AuthProvider>
    <MotionConfig reducedMotion={getReducedMotion() ? 'always' : 'user'}>
      {isTouch ? (/^\/($|squad|player)/.test(location.pathname) ? null : <AuraSky />) : !/^\/(squad|player)(\/|$)/.test(location.pathname) ? <Suspense fallback={null}><ScrollWorld /></Suspense> : null}
      <AuraField />
      <GrainOverlay />
      <CustomCursor />
      <Loader />
      <MusicPrompt />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-full focus:bg-void focus:px-4 focus:py-2 focus:text-sm focus:text-text-hi">Skip to content</a>
      <Navbar />
      <PageTransition />
      <Suspense fallback={<RouteFallback />}>
        <div key={location.pathname} className="route-in">
        <AnimatePresence mode="wait" initial={false}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Home />} />
            <Route path="/squad" element={<Squad />} />
            <Route path="/player/:slug" element={<PlayerProfile />} />
            <Route path="/tactics" element={<Tactics />} />
            <Route path="/trophies" element={<Trophies />} />
            <Route path="/club" element={<ClubStats />} />
            <Route path="/memories" element={<Memories />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/delete-account" element={<DeleteAccount />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/add-stats" element={<AddStats />} />
            <Route path="/friendly" element={<Friendly />} />
            <Route path="/community" element={<Community />} />
            <Route path="/news" element={<News />} />
            <Route path="/submit-stats" element={<SubmitStats />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={appMode ? <AppAdmin /> : <Admin />} />
            <Route path="/verify" element={<AuthLink />} />
            <Route path="/reset" element={<AuthLink />} />
            <Route path="/account" element={<Account />} />
            <Route path="/join" element={<Join />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
        </div>
      </Suspense>
      <Footer />
      <BottomNav />
      <NativeBridge />
      <OfflineSync />
      <AuthGate>{null}</AuthGate>
    </MotionConfig>
    </AuthProvider>
  );
}
