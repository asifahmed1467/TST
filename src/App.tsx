import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { GrainOverlay } from './components/layout/GrainOverlay';
import { getReducedMotion } from './hooks/useReducedMotion';
import { NativeBridge } from './app/NativeBridge';
import { AuthProvider } from './app/auth/AuthContext';
import { OfflineSync } from './app/OfflineSync';
import { AuthGate } from './app/auth/AuthGate';
import { BottomNav } from './components/layout/BottomNav';
import { PageTransition } from './components/layout/PageTransition';
import { CustomCursor } from './components/ui/CustomCursor';
import { Loader } from './components/sections/Loader';
import { MusicPrompt } from './components/ui/MusicPrompt';
import { useLenis } from './hooks/useLenis';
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
const loadJoin = () => import('./pages/Join');
const Join = lazy(loadJoin);
const loadNotFound = () => import('./pages/NotFound');
const NotFound = lazy(loadNotFound);

// Transparent on purpose: a solid fallback flashed a blank screen while a page's code loaded.
function RouteFallback() {
  return <div className="min-h-[100dvh]" aria-busy="true" />;
}

// Warm every page's code shortly after the first paint so tapping a link never waits for it.
const PAGE_LOADERS = [loadHome,loadSquad,loadPlayerProfile,loadTactics,loadTrophies,loadClubStats,loadMemories,loadSettings,loadDeleteAccount,loadPrivacy,loadAddStats,loadFriendly,loadAdmin,loadJoin,loadNotFound];
function prefetchPages() {
  const run = () => PAGE_LOADERS.forEach((l, i) => window.setTimeout(() => { void l(); }, i * 250));
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(run, { timeout: 4000 }); else window.setTimeout(run, 2500);
}

export default function App() {
  const location = useLocation();
  useLenis();
  useEffect(() => { prefetchPages(); }, []);
  useQualityTier();
  useWebGLCheck();

  return (
    <AuthProvider>
    <MotionConfig reducedMotion={getReducedMotion() ? 'always' : 'user'}>
      <Suspense fallback={null}><ScrollWorld /></Suspense>
      <GrainOverlay />
      <CustomCursor />
      <Loader />
      <MusicPrompt />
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
            <Route path="/admin" element={<Admin />} />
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
