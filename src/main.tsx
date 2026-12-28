import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import '@fontsource/unbounded/latin-700.css';
import '@fontsource/unbounded/latin-900.css';
import '@fontsource/inter-tight/latin-400.css';
import '@fontsource/inter-tight/latin-500.css';
import '@fontsource/inter-tight/latin-600.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './styles/theme.css';
import './styles/globals.css';
import App from './App';
import { players } from './data/players';
import { assertPlayersDev } from './data/schema';
import { applyClubTheme } from './config/applyTheme';
import { initMusic } from './lib/music';
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) document.documentElement.classList.add('native'); // lets CSS keep clear of the Android status bar
applyClubTheme();
initMusic();
if (import.meta.env.DEV) assertPlayersDev(players);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
);
