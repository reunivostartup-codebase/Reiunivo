// Asks the server for fresh data, but only as often as needed:
//  - every 3 s at first, backing off (x1.5) to 30 s while nothing changes
//  - back to 3 s when something changes, when you call bump() (e.g. after sending), or when you return to the tab
//  - not at all while the tab is hidden
// load() returns the data. onData(data) runs only when key(data) changed since the last time.
// onStatus('live' | 'reconnecting') reports whether the last request worked.
const MIN_MS = 3000;
const MAX_MS = 30000;
const BACKOFF = 1.5;

// Starts polling straight away. Returns { bump, close }.
export function createPoller({ load, key, onData, onStatus }) {
  let timer, lastKey, closed = false, busy = false, delay = MIN_MS;

  const schedule = () => {
    clearTimeout(timer);
    if (!closed && !document.hidden) timer = setTimeout(poll, delay);
  };

  async function poll() {
    if (closed || busy) return;
    busy = true;
    try {
      const data = await load();
      if (closed) return;
      const k = key(data);
      if (k !== lastKey) { lastKey = k; delay = MIN_MS; onData(data); } // something new
      else delay = Math.min(delay * BACKOFF, MAX_MS); // nothing new: wait longer next time
      onStatus?.('live');
    } catch {
      if (!closed) { delay = Math.min(delay * 2, MAX_MS); onStatus?.('reconnecting'); }
    } finally {
      busy = false;
      schedule();
    }
  }

  // Back on the tab: check straight away at the fast rate.
  const onVisible = () => { if (closed || document.hidden) return; delay = MIN_MS; clearTimeout(timer); poll(); };
  document.addEventListener('visibilitychange', onVisible);
  poll();

  return {
    // Check again soon at the fast rate (e.g. after sending).
    bump() { delay = MIN_MS; schedule(); },
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}

// A cheap "did anything change" key for a list of chat messages.
export const messagesKey = ({ messages }) => `${messages.length}:${messages.at(-1)?.id ?? ''}`;
