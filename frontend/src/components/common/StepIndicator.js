import { useTranslation } from 'react-i18next';

// Numbered progress steps ("1 · 2 · 3"); `current` is the index of the active step.
export default function StepIndicator({ steps, current }) {
  const { t } = useTranslation();
  return (
    <ol className="steps" aria-label={t('app.stepIndicator.label')}>
      {steps.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>
          <span>{i < current ? '✓' : i + 1}</span>{s}
        </li>
      ))}
    </ol>
  );
}
