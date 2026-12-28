import { lazy, Suspense } from 'react';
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
const Home = lazy(() => import('./pages/Home'));
const Squad = lazy(() => import('./pages/Squad'));
const PlayerProfile = lazy(() => import('./pages/PlayerProfile'));
const Tactics = lazy(() => import('./pages/Tactics'));
const Trophies = lazy(() => import('./pages/Trophies'));
const ClubStats = lazy(() => import('./pages/ClubStats'));
const Memories = lazy(() => import('./pages/Memories'));
const Settings = lazy(() => import('./pages/Settings'));
const DeleteAccount = lazy(() => import('./pages/DeleteAccount'));
const Privacy = lazy(() => import('./pages/Privacy'));
const AddStats = lazy(() => import('./pages/AddStats'));
const Friendly = lazy(() => import('./pages/Friendly'));
const Admin = lazy(() => import('./pages/Admin'));
const Join = lazy(() => import('./pages/Join'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  return <div className="min-h-[100dvh] bg-void" aria-busy="true" />;
}

export default function App() {
  const location = useLocation();
  useLenis();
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
