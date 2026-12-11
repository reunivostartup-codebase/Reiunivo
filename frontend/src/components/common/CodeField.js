import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { CODE_PREFIX, cleanCodeInput } from '../../utils/qr';

// Tag code input. "RV-" is part of the field; the user types the 7 characters printed after it
// (older tags have 9 digits, which also work). `value` is what was typed, without RV-.
// The default label is app.codeField.label.
export default function CodeField({ label, hint, error, value, onChange, ...props }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label ?? t('app.codeField.label')}</label>
      <div className="code-input" aria-invalid={!!error}>
        <span aria-hidden="true">{CODE_PREFIX}</span>
        <input id={id} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={t('app.codeField.placeholder')} value={value}
          aria-invalid={!!error} aria-describedby={hint || error ? `${id}-note` : undefined}
          onChange={(e) => onChange(cleanCodeInput(e.target.value))} {...props} />
      </div>
      {(error || hint) && <small id={`${id}-note`} className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
