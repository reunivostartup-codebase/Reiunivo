import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// One-tap replies (finder.quick.*): a tap sends straight away through the normal chat, like a typed message.
// While one is sending the others wait, so a double tap can't send twice. onSend(text) resolves true when saved.
export const QUICK = [['found', '📍'], ['meet', '📅'], ['safe', '🛡️']];

export default function QuickMessages({ onSend }) {
  const { t } = useTranslation();
  const [pending, setPending] = useState(null);
  const [sent, setSent] = useState(null);

  const tap = async (id) => {
    if (pending) return;
    setPending(id);
    setSent(null);
    const ok = await onSend(t(`finder.quick.${id}`));
    setPending(null);
    if (ok) setSent(id); // a failure already showed the error popup
  };

  return (
    <section className="quick" aria-label={t('finder.quick.title')}>
      <p className="quick-head"><strong>⚡ {t('finder.quick.title')}</strong><span>{t('finder.quick.hint')}</span></p>
      <div className="quick-list">
        {QUICK.map(([id, icon]) => (
          <button key={id} type="button" className="quick-btn" onClick={() => tap(id)} disabled={pending !== null} aria-busy={pending === id}>
            <span aria-hidden="true">{icon}</span>{t(`finder.quick.${id}`)}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{sent ? t('finder.quick.sent') : ''}</p>
    </section>
  );
}
