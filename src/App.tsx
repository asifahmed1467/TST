import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuraSky } from './motion/cinema/AuraSky';
import { AuraField } from './motion/cinema/AuraField';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { GrainOverlay } from './components/layout/GrainOverlay';
import { PageTransition } from './components/layout/PageTransition';
import { CustomCursor } from './components/ui/CustomCursor';
import { Loader } from './components/sections/Loader';
import { MusicPrompt } from './components/ui/MusicPrompt';
import { useLenis } from './hooks/useLenis';
import { useAuthStore } from './store/useAuthStore';
import { usePlayerEditsStore } from './store/usePlayerEditsStore';
import { useQualityTier, useWebGLCheck } from './hooks/useQualityTier';

const ScrollWorld = lazy(() => import('./three/scenes/ScrollWorld'));
const Home = lazy(() => import('./pages/Home'));
const Squad = lazy(() => import('./pages/Squad'));
const PlayerProfile = lazy(() => import('./pages/PlayerProfile'));
const Tactics = lazy(() => import('./pages/Tactics'));
const Trophies = lazy(() => import('./pages/Trophies'));
const ClubStats = lazy(() => import('./pages/ClubStats'));
const Community = lazy(() => import('./pages/Community'));
const News = lazy(() => import('./pages/News'));
const SubmitStats = lazy(() => import('./pages/SubmitStats'));
const Login = lazy(() => import('./pages/Login'));
const AuthLink = lazy(() => import('./pages/AuthLink'));
const Account = lazy(() => import('./pages/Account'));
const Admin = lazy(() => import('./pages/Admin'));
const Join = lazy(() => import('./pages/Join'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  return <div className="min-h-[100dvh] bg-void" aria-busy="true" />;
}

const isTouch = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

export default function App() {
  const location = useLocation();
  useLenis();
  useQualityTier();
  useWebGLCheck();
  usePlayerEditsStore((s) => s.version); // re-render (not remount) when admin edits arrive
  useEffect(() => { void useAuthStore.getState().refresh(); void usePlayerEditsStore.getState().load(); }, []);

  return (
    <MotionConfig reducedMotion="user">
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
            <Route path="/community" element={<Community />} />
            <Route path="/news" element={<News />} />
            <Route path="/submit-stats" element={<SubmitStats />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<Admin />} />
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
    </MotionConfig>
  );
}
