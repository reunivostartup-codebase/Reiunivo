import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

const round = (n, step) => {
  const decimals = String(step).split('.')[1]?.length ?? 0;
  return Number(n.toFixed(decimals));
};

// A typed number and a slider that share one value. Typing can pass through invalid text ("1.", "") without losing
// the last good value; it's applied as soon as it is a number in range, and tidied up when the box loses focus.
export default function NumberSlider({ label, value, onChange, min, max, step = 0.1, unit = 'mm', hint }) {
  const { t } = useTranslation(); // texts: app.numberSlider.*
  const id = useId();
  const [text, setText] = useState(String(value));
  const [error, setError] = useState('');
  useEffect(() => { setText(String(round(value, step))); setError(''); }, [value, step]);

  const fromText = (raw) => {
    setText(raw);
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(n)) return setError(t('app.numberSlider.enterNumber'));
    if (n < min || n > max) return setError(t('app.numberSlider.range', { min, max, unit }));
    setError('');
    onChange(n);
  };
  const nudge = (dir) => onChange(round(Math.min(max, Math.max(min, value + dir * step)), step));

  return (
    <div className="field num-slider">
      <label htmlFor={id}>{label}</label>
      <div className="num-slider-row">
        <button type="button" className="num-step" aria-label={t('app.numberSlider.decrease', { label })} onClick={() => nudge(-1)} disabled={value <= min}>−</button>
        <input type="range" min={min} max={max} step={step} value={value} aria-label={t('app.numberSlider.slider', { label })}
          onChange={(e) => onChange(Number(e.target.value))} />
        <button type="button" className="num-step" aria-label={t('app.numberSlider.increase', { label })} onClick={() => nudge(1)} disabled={value >= max}>+</button>
        <span className="num-box">
          <input id={id} type="text" inputMode="decimal" value={text} aria-invalid={!!error}
            onChange={(e) => fromText(e.target.value)} onBlur={() => { setText(String(round(value, step))); setError(''); }} />
          <span className="num-unit">{unit}</span>
        </span>
      </div>
      {(error || hint) && <small className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
