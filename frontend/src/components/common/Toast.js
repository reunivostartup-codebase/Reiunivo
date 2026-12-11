import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(() => {});

// Shows short messages ("Copied") at the bottom of the screen for 2.6 s. Wrap the app in it once.
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  const show = useCallback((text) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-on={!!msg}>{msg}</div>
    </ToastContext.Provider>
  );
}

// toast(text) from any component under ToastProvider.
export const useToast = () => useContext(ToastContext);
