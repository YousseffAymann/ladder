import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { registerSW } from 'virtual:pwa-register';
import { AuthProvider } from './data/AuthContext.jsx';
import { LeagueProvider } from './data/LeagueContext.jsx';
import Root from './App.jsx';
import { paintLastCourt } from './lib/useCourt.js';
import './index.css';

paintLastCourt();

// Check for a new version whenever the app comes back to the front.
registerSW({
  immediate: true,
  onRegisteredSW(_, reg) {
    document.addEventListener('visibilitychange', () => { if (reg && navigator.onLine && document.visibilityState === 'visible') reg.update().catch(() => {}); });
  },
});
// A page chunk from an older version may be gone after an update.
window.addEventListener('vite:preloadError', (e) => {
  if (Date.now() - Number(sessionStorage.getItem('ladder.reloaded') || 0) < 10000) return;
  e.preventDefault();
  sessionStorage.setItem('ladder.reloaded', String(Date.now()));
  window.location.reload();
});

const router = createBrowserRouter([{ path: '*', element: <Root /> }]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AuthProvider><LeagueProvider><RouterProvider router={router} /></LeagueProvider></AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
