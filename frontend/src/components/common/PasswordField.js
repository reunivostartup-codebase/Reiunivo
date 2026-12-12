import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

const Eye = ({ off }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

// Password input with an eye button that shows or hides what you typed.
export default function PasswordField({ label, hint, error, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const { t } = useTranslation();
  const toggleLabel = t(shown ? 'app.passwordField.hide' : 'app.passwordField.show');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="pw-input">
        <input id={id} type={shown ? 'text' : 'password'} aria-invalid={!!error} aria-describedby={hint || error ? `${id}-note` : undefined} {...props} />
        <button type="button" className="pw-toggle" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={toggleLabel} title={toggleLabel}>
          {/* The icon shows the current state: an open eye while the password is visible, a crossed-out eye while it is hidden. */}
          <Eye off={!shown} />
        </button>
      </div>
      {(error || hint) && <small id={`${id}-note`} className={error ? 'field-error' : ''}>{error || hint}</small>}
    </div>
  );
}
