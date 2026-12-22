import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ItemArt from './ItemArt';
import Brand from './Brand';

// How long the thank-you shows in total (spec: about 2.5 s, tune within 2–3 s after user testing), and how long
// of that is the fade/slide out. The chat underneath is already loading the whole time.
export const INTRO_MS = 2500;
const EXIT_MS = 400;

// The short item-specific "Thank you for scanning!" shown over the chat right after a scan. It leaves by itself,
// with no button to press; a tap or any key skips it. It never blocks loading: the chat page is already rendered
// underneath. With "reduce motion" on, it only fades (see .scan-intro in global.css).
export default function ScanIntro({ title, itemName, visual, onDone }) {
  const { t } = useTranslation();
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), INTRO_MS - EXIT_MS);
    const end = setTimeout(() => done.current(), INTRO_MS);
    const skip = () => { clearTimeout(out); clearTimeout(end); done.current(); };
    document.addEventListener('keydown', skip, { once: true });
    return () => { clearTimeout(out); clearTimeout(end); document.removeEventListener('keydown', skip); };
  }, []);

  return (
    <div className={`scan-intro${leaving ? ' scan-intro--out' : ''}`} role="status" onClick={() => done.current()}>
      <div className="scan-intro-card">
        <Brand />
        <ItemArt visual={visual} className="scan-intro-art" sparkle />
        <h1>{title}</h1>
        <p className="scan-intro-sub">{t('finder.scan.youFound')}</p>
        <div className="scan-intro-item">
          <ItemArt visual={visual} className="scan-intro-mini" />
          <span><strong>{itemName}</strong><small>{t('finder.found.registered')}</small></span>
        </div>
        <span className="scan-intro-dots" aria-hidden="true"><i /><i /><i /></span>
      </div>
    </div>
  );
}
