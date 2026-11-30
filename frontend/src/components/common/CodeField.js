import { useId } from 'react';
import { CODE_DIGITS, CODE_PREFIX, onlyCodeDigits } from '../../utils/qr';

// Tag code input. "RV-" is part of the field itself, the user types only the 9 digits printed on the tag.
// `value` is the digits only. Use `normalize(value)` to get the full code.
export default function CodeField({ label = 'Tag code', hint, error, value, onChange, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="code-input" aria-invalid={!!error}>
        <span aria-hidden="true">{CODE_PREFIX}</span>
        <input id={id} inputMode="numeric" autoComplete="off" placeholder={'0'.repeat(CODE_DIGITS - 1) + '1'} value={value}
          aria-invalid={!!error} aria-describedby={hint || error ? `${id}-note` : undefined}
          onChange={(e) => onChange(onlyCodeDigits(e.target.value))} {...props} />
      </div>
      {(error || hint) && <small id={`${id}-note`} className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
