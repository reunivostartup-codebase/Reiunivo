import { useEffect, useState } from 'react';
import { LogoMarkPaths } from '../common/Logo';
import { QR_PARAM, ROUTES } from '../../constants/routes';

const SEEN_KEY = 'rv-intro-seen';
const DURATION_MS = 1300; // the whole intro, including the fade out (matches global.css "Intro")

// Pages a finder lands on from a scanned QR: they must open instantly, with nothing in the way.
const isFinderPage = ({ pathname, search }) =>
  pathname.startsWith(ROUTES.SCAN_FOUND) || pathname.startsWith(`${ROUTES.SHORT}/`) || new URLSearchParams(search).has(QR_PARAM);

// Show the intro only on a first visit in this tab, never to finders, and never to people who asked for less motion.
function shouldShow() {
  try {
    if (isFinderPage(window.location) || sessionStorage.getItem(SEEN_KEY)) return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    sessionStorage.setItem(SEEN_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

// The opening moment: the four pieces of the logo come together, then the screen fades into the app.
// It never blocks the page (pointer-events: none) and removes itself when done.
export default function IntroSplash() {
  const [show, setShow] = useState(shouldShow);
  useEffect(() => {
    if (!show) return undefined;
    const t = setTimeout(() => setShow(false), DURATION_MS);
    return () => clearTimeout(t);
  }, [show]);

  if (!show) return null;
  return (
    <div className="intro" aria-hidden="true">
      <svg className="intro-mark" viewBox="52 112 420 495"><LogoMarkPaths /></svg>
    </div>
  );
}
