import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogoMark } from '../common/Logo';

const SHOW_TEXT_MS = 800; // a quick start shows only the logo, no flash of text
const SLOW_MS = 5000; // after this, explain that the server is waking up

// Shown while the app checks a remembered login and loads the first data, instead of a blank page.
// An idle backend can take about a minute to wake, so after a few seconds it says so.
export default function StartupScreen() {
  const { t } = useTranslation();
  const [stage, setStage] = useState(0); // 0 logo only, 1 connecting, 2 waking up
  useEffect(() => {
    const a = setTimeout(() => setStage(1), SHOW_TEXT_MS);
    const b = setTimeout(() => setStage(2), SLOW_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <div className="startup" role="status" aria-live="polite" aria-label={t('app.startup.label')}>
      <LogoMark className="startup-mark" />
      {stage >= 1 && <span className="startup-dots" aria-hidden="true"><i /><i /><i /></span>}
      {stage >= 1 && <p className="startup-text">{t('app.startup.connecting')}</p>}
      {stage >= 2 && <p className="startup-text muted small">{t('app.startup.waking')}</p>}
    </div>
  );
}
