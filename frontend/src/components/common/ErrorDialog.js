import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { toError } from '../../services/errors';
import Button from './Button';

const TITLE = 'Oops!';

const ErrorContext = createContext(() => {});

// One popup for every error in the app. Anything can call  showError(err, { onRetry })  from a catch block.
// The text comes from src/constants/error.json (code -> message).
// err can be a caught error, an error object with a code, or just a code like 'INVALID_PASSWORD'.
// With onRetry the popup shows a "Try again" button.
export function ErrorProvider({ children }) {
  const [shown, setShown] = useState(null); // { info, onRetry }
  const showError = useCallback((err, { onRetry } = {}) => setShown({ info: toError(err), onRetry }), []);
  const close = useCallback(() => setShown(null), []);

  return (
    <ErrorContext.Provider value={showError}>
      {children}
      {shown && <ErrorDialog info={shown.info} onClose={close} onRetry={shown.onRetry && (() => { close(); shown.onRetry(); })} />}
    </ErrorContext.Provider>
  );
}

function ErrorDialog({ info, onClose, onRetry }) {
  const ref = useRef(null);
  const titleId = useId();
  const textId = useId();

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
          <h2 id={titleId}>{TITLE}</h2>
          <p id={textId}>{info.message}</p>
          {info.detail && <p className="err-detail">{info.detail}</p>}
          <div className="err-actions">
            <Button variant={onRetry ? 'ghost' : 'primary'} onClick={onClose}>Close</Button>
            {onRetry && <Button onClick={onRetry}>Try again</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}

export const useError = () => useContext(ErrorContext);
