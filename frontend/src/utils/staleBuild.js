// After a deploy, a tab opened before it still runs the old app. Opening a page that loads on demand (Scan QR,
// Studio) then asks for a file the deploy removed, the server answers with the HTML page instead, and the import
// fails ("Failed to fetch dynamically imported module"). Reloading picks up the new version.
// At most one reload every 30 seconds, so a real outage can't cause a reload loop.
const KEY = 'rv.reloadedForUpdateAt';
const GAP_MS = 30_000;

const STALE = /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to load module script|Unable to preload CSS/i;

// Whether an error means "this tab runs an old version of the app".
export const isStaleBuildError = (error) => STALE.test(String(error?.message ?? error ?? ''));

// Reloads the page unless that was just tried. Returns true when it reloads.
export function reloadForNewVersion(win = window) {
  let last = 0;
  try { last = Number(win.sessionStorage.getItem(KEY)) || 0; } catch { /* storage blocked: still reload once */ }
  if (Date.now() - last < GAP_MS) return false;
  try { win.sessionStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
  win.location.reload();
  return true;
}

// Vite fires "vite:preloadError" when an on-demand file fails to load: reload instead of crashing.
export function reloadOnStaleBuild(win = window) {
  win.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewVersion(win)) event.preventDefault();
  });
}
