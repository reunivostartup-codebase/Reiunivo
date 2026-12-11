import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

// The owner's scripted opening messages, revealed one at a time (first after 0.6 s, then every delaySec seconds).
// Leaving the page stops the sequence.
export default function OwnerStarters({ starters, delaySec }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= starters.length) return undefined;
    const timer = setTimeout(() => setShown((n) => n + 1), (shown === 0 ? 0.6 : delaySec) * 1000);
    return () => clearTimeout(timer);
  }, [shown, starters.length, delaySec]);

  return (
    <ul className="chat-log chat-log--starters" aria-live="polite" aria-label={t('finder.report.startersLabel')}>
      {starters.slice(0, shown).map((s, i) => (
        <li key={i} className="chat-msg chat-msg--them"><span className="chat-who">{t('finder.report.starterWho')}</span><p>{s}</p></li>
      ))}
      {shown < starters.length && <li className="chat-typing muted small" aria-hidden="true">{t('finder.report.typing')}</li>}
    </ul>
  );
}
