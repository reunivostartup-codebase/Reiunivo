import { getChatApi, sendChatApi } from '../services/apiCalls';

// Our own chat transport: plain API calls, no sockets.
// It asks the server for the conversation, but only as often as needed:
//  - starts at every 3 s, and backs off (x1.5) up to 30 s while nothing new arrives
//  - drops back to 3 s when a message arrives, when you send one, or when you return to the tab
//  - stops completely while the tab is hidden
// Emits the same events the UI already understands: history | message | status.
const MIN_MS = 3000;
const MAX_MS = 30000;
const BACKOFF = 1.5;

export function createApiTransport({ code, role, finderId, userId }, emit) {
  let timer, lastKey = '', closed = false, busy = false, delay = MIN_MS;
  const ids = role === 'owner' ? { userId } : { finderId };

  const schedule = () => {
    clearTimeout(timer);
    if (!closed && !document.hidden) timer = setTimeout(poll, delay);
  };

  async function poll() {
    if (closed || busy) return;
    busy = true;
    try {
      const { messages } = await getChatApi(code, ids);
      if (closed) return;
      const key = `${messages.length}:${messages.at(-1)?.id ?? ''}`;
      if (key !== lastKey) { lastKey = key; delay = MIN_MS; emit({ type: 'history', messages }); } // something new
      else delay = Math.min(delay * BACKOFF, MAX_MS); // nothing new: wait longer next time
      emit({ type: 'status', mode: 'live' });
    } catch {
      if (!closed) { delay = Math.min(delay * 2, MAX_MS); emit({ type: 'status', mode: 'reconnecting' }); }
    } finally {
      busy = false;
      schedule();
    }
  }

  const onVisible = () => {
    if (document.hidden || closed) return;
    delay = MIN_MS;
    clearTimeout(timer);
    poll(); // catch up right away when the user comes back to the tab
  };
  document.addEventListener('visibilitychange', onVisible);
  poll();

  return {
    async send({ text, name, to }) {
      try {
        const { message } = await sendChatApi(code, { from: role, finderId, to, name, text }, role === 'owner' ? userId : undefined);
        emit({ type: 'message', message });
        delay = MIN_MS; // a reply is likely soon, so check again at the fast rate
        schedule();
      } catch (error) {
        emit({ type: 'error', error }); // the hook shows the popup (polling failures only change the status bar)
      }
    },
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}
