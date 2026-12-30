import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { registerSW } from 'virtual:pwa-register';
import { AuthProvider } from './data/AuthContext.jsx';
import { LeagueProvider } from './data/LeagueContext.jsx';
import Root from './App.jsx';
import { whenOpened } from './lib/opening.js';
import './index.css';

// Saving the app to the phone waits until it's open, so on a weak signal the two
// don't fight over it. A new version never restarts the app in someone's hands:
// it swaps in once they put the phone away, unless they left something half done.
let outdated = false;
const settled = () => !/^\/(live|record|recap)/.test(window.location.pathname) && !document.querySelector('[role="dialog"]')
  && ![...document.querySelectorAll('input:not([type="checkbox"]), textarea')].some((el) => el.value && el.value !== el.defaultValue);
whenOpened(() => registerSW({
  immediate: true,
  onNeedReload() { outdated = true; },
  onRegisteredSW(_, reg) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (outdated && settled()) window.location.reload(); return; }
      if (reg && navigator.onLine) reg.update().catch(() => {});
    });
  },
}));

const router = createBrowserRouter([{ path: '*', element: <Root /> }]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AuthProvider><LeagueProvider><RouterProvider router={router} /></LeagueProvider></AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
