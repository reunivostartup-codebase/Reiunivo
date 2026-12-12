import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useError } from '../components/common/ErrorDialog';
import { enablePush, pushState, relinkPush } from './pushClient';

// This browser's scan-alert state for the logged-in person, and enable() to turn alerts on (from a tap).
// state: checking | on | ask | denied | install | unsupported
export default function usePushAlerts() {
  const { user } = useApp();
  const showError = useError();
  const [state, setState] = useState('checking');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    pushState().then((s) => { if (live) setState(s); }).catch(() => live && setState('unsupported'));
    if (user) relinkPush(user.id);
    return () => { live = false; };
  }, [user]);

  const enable = useCallback(async () => {
    setBusy(true);
    try {
      setState(await enablePush(user.id));
    } catch (err) {
      // Our API errors carry a text code. A browser error (e.g. DOMException "push service error") has a number code: show PUSH_FAILED.
      showError(typeof err?.code === 'string' ? err : 'PUSH_FAILED');
    } finally {
      setBusy(false);
    }
  }, [user, showError]);

  return { state, busy, enable };
}
