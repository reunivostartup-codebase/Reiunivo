import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { isSessionError, toError } from '../../services/errors';
import Button from './Button';
import { useTranslation } from 'react-i18next';

const ErrorContext = createContext(() => {});

// One popup for every error in the app. Anything can call  showError(err, { onRetry })  from a catch block.
// The text comes from the translations ("errors" in src/i18n/reunivo.json: code -> message).
// err can be a caught error, an error object with a code, or just a code like 'INVALID_PASSWORD'.
// With onRetry the popup shows a "Try again" button.
// A login error (UNAUTHORIZED / SESSION_EXPIRED) has no "Try again": however the popup is closed (OK, Escape,
// clicking outside) onSessionEnded runs, which logs the user out and opens /login (see App.js).
// On a finder's public scan page there is no popup at all: the stale login is just forgotten and the page stays.
export function ErrorProvider({ children, onSessionEnded }) {
  const [shown, setShown] = useState(null); // { info, onRetry }
  const showError = useCallback((err, { onRetry } = {}) => {
    const info = toError(err);
    // A finder's scan page needs no login: an expired login there is forgotten quietly, without a popup or /login.
    if (isSessionError(info.code) && onSessionEnded?.onPublicPage?.()) return onSessionEnded();
    setShown({ info, onRetry });
  }, [onSessionEnded]);
  const sessionError = !!shown && isSessionError(shown.info.code);
  const close = useCallback(() => {
    setShown(null);
    if (sessionError) onSessionEnded?.();
  }, [sessionError, onSessionEnded]);

  return (
    <ErrorContext.Provider value={showError}>
      {children}
      {shown && <ErrorDialog info={shown.info} onClose={close} onRetry={!sessionError && shown.onRetry ? () => { close(); shown.onRetry(); } : undefined} />}
    </ErrorContext.Provider>
  );
}

// The popup itself: the error text, its reference for unexpected errors, Close and (optionally) Try again.
function ErrorDialog({ info, onClose, onRetry }) {
  const ref = useRef(null);
  const titleId = useId();
  const textId = useId();
  const { t } = useTranslation(); // texts: app.errorDialog.*

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="err-modal" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={textId} tabIndex={-1} ref={ref}>
        <div className="err-hero">
          <span className="err-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="12" cy="12" r="9.5" />
              <path d="M12 7.5v5.5" />
              <path d="M12 16.6v.1" />
            </svg>
          </span>
        </div>
        <div className="err-body">
          <h2 id={titleId}>{t('app.errorDialog.title')}</h2>
          <p id={textId}>{info.message}</p>
          {info.detail && <p className="err-detail">{info.detail}</p>}
          <div className="err-actions">
            <Button variant={onRetry ? 'ghost' : 'primary'} onClick={onClose}>{t('app.errorDialog.close')}</Button>
            {onRetry && <Button onClick={onRetry}>{t('app.errorDialog.retry')}</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}

// showError(err, { onRetry }) from any component under ErrorProvider.
export const useError = () => useContext(ErrorContext);
