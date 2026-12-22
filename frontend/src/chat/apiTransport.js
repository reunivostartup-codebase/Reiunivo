import { getChatApi, sendChatApi } from '../services/apiCalls';
import { createPoller, messagesKey } from './poller';

// Our own chat transport for one tag: plain API calls, no sockets. Polling and back-off live in ./poller.js.
// Emits the events the UI understands: history | message | status | error.
export function createApiTransport({ code, role, finderId, userId }, emit) {
  const ids = role === 'owner' ? { userId } : { finderId };
  const poller = createPoller({
    load: () => getChatApi(code, ids),
    key: messagesKey,
    onData: ({ messages }) => emit({ type: 'history', messages }),
    onStatus: (mode) => emit({ type: 'status', mode }),
  });

  return {
    async send({ text, name, to }) {
      try {
        const { message } = await sendChatApi(code, { from: role, finderId, to, name, text }, role === 'owner' ? userId : undefined);
        emit({ type: 'message', message });
        poller.bump(); // a reply is likely soon, so check again at the fast rate
        return true;
      } catch (error) {
        emit({ type: 'error', error }); // the hook shows the popup (polling failures only change the status bar)
        return false;
      }
    },
    // Check for new messages now (e.g. after Report Found added one through another endpoint).
    refresh: () => poller.bump(),
    close: () => poller.close(),
  };
}
