import { useId } from 'react';
import { CODE_PREFIX, cleanCodeInput } from '../../utils/qr';

// Tag code input. "RV-" is part of the field; the user types the 7 characters printed after it
// (older tags have 9 digits, which also work). `value` is what was typed, without RV-.
export default function CodeField({ label = 'Tag code', hint, error, value, onChange, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="code-input" aria-invalid={!!error}>
        <span aria-hidden="true">{CODE_PREFIX}</span>
        <input id={id} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="K7M2QXP" value={value}
          aria-invalid={!!error} aria-describedby={hint || error ? `${id}-note` : undefined}
          onChange={(e) => onChange(cleanCodeInput(e.target.value))} {...props} />
      </div>
      {(error || hint) && <small id={`${id}-note`} className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
