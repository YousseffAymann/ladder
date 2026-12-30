// Screens load as separate files. Quiet loads may fail on a weak signal without
// anyone noticing; a screen someone asked for gets one fresh start instead.
let quiet = false;
export async function later(loads) {
  await new Promise((r) => { setTimeout(r, 1500); });
  for (const load of loads) {
    quiet = true;
    try { await load(); } catch { /* it loads when it's opened */ }
    quiet = false;
  }
}

window.addEventListener('vite:preloadError', (e) => {
  if (quiet) return;
  // The file may be gone after an update: start again on the new version.
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem('ladder.reloaded') || 0) < 10000) return;
    sessionStorage.setItem('ladder.reloaded', String(Date.now()));
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});
