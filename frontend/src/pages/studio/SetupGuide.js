import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';

// Set in localStorage once the admin finishes or skips the guide, so the studio opens on Inventory next time.
export const GUIDE_SEEN_KEY = 'rv-studio-guide-seen';

// One slide per step, after the welcome slide. Texts are studio.guide.steps.<id>.title / .text; `tab` is the
// section the slide's "Open this section" button goes to.
const STEPS = [
  { id: 'welcome', icon: '👋', tab: null },
  { id: 'products', icon: '🏷️', tab: 'products' },
  { id: 'generate', icon: '✨', tab: 'products' },
  { id: 'lostfound', icon: '💬', tab: 'lostfound' },
  { id: 'design', icon: '🎨', tab: 'design' },
  { id: 'print', icon: '🖨️', tab: 'print' },
  { id: 'inventory', icon: '📋', tab: 'inventory' },
];

// The production journey as a slideshow. Each slide is readable text first; the motion only decorates it.
export default function SetupGuide({ go }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const title = (i) => t(`studio.guide.steps.${STEPS[i].id}.title`);
  const last = step === STEPS.length - 1;
  const finish = (tab) => {
    try { localStorage.setItem(GUIDE_SEEN_KEY, '1'); } catch { /* the guide just shows again next time */ }
    go(tab);
  };

  return (
    <div className="stack">
      <StudioHeader icon="guide" tone="turquoise" title={t('studio.guide.title')} accent={t('studio.guide.accent')}
        sub={t('studio.guide.sub')} />

      <ol className="guide-map" aria-label={t('studio.guide.journey')}>
        {STEPS.slice(1).map((st, i) => (
          <li key={st.id} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>
            <button type="button" onClick={() => setStep(i + 1)} aria-current={step === i + 1 ? 'step' : undefined}>
              <span className="guide-map-icon" aria-hidden="true">{st.icon}</span>
              <span>{title(i + 1)}</span>
            </button>
          </li>
        ))}
      </ol>

      <Card className="guide-card">
        <div className="guide-slide" key={step} aria-live="polite">
          <span className="guide-icon" aria-hidden="true">{s.icon}</span>
          <h2>{step ? t('studio.guide.numbered', { n: step, title: title(step) }) : title(step)}</h2>
          <p className="lede">{t(`studio.guide.steps.${s.id}.text`)}</p>
          {s.tab && <Button variant="ghost" onClick={() => finish(s.tab)}>{t('studio.guide.openSection')}</Button>}
        </div>
        <p className="muted small center">{t('studio.guide.stepOf', { step: step + 1, total: STEPS.length })}</p>
        <div className="guide-dots" aria-hidden="true">
          {STEPS.map((st, i) => <span key={st.id} className={i === step ? 'on' : ''} />)}
        </div>
        <div className="row-btns guide-controls">
          <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 0}>{t('studio.guide.back')}</Button>
          {step > 0 && <Button variant="ghost" onClick={() => setStep(0)}>{t('studio.guide.replay')}</Button>}
          <Button variant="ghost" onClick={() => finish('products')}>{t('studio.guide.skip')}</Button>
          {last
            ? <Button onClick={() => finish('products')}>{t('studio.guide.start')}</Button>
            : <Button onClick={() => setStep(step + 1)}>{t('studio.guide.next')}</Button>}
        </div>
      </Card>
    </div>
  );
}
