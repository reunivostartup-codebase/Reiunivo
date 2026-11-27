import { createDemoTransport } from './demoTransport';
import { createSocketTransport } from './socketTransport';

// One chat API for the UI. Tries the Socket.IO server first and drops to demo mode if it isn't running.
// Force demo with VITE_CHAT_MODE=demo (tests always use demo).
const FORCE_DEMO = import.meta.env.MODE === 'test' || import.meta.env.VITE_CHAT_MODE === 'demo';

/** @param {{code: string, role: 'finder'|'owner', finderId?: string}} opts */
export function openChat(opts) {
  const subs = new Set();
  let transport = null, started = false, closed = false, fellBack = false;
  const emit = (event) => { if (!closed) subs.forEach((fn) => fn(event)); };
  const useDemo = () => { transport = createDemoTransport(opts, emit); };

  const start = () => {
    if (FORCE_DEMO) return useDemo();
    transport = createSocketTransport(opts, emit, () => {
      if (fellBack || closed) return;
      fellBack = true;
      transport?.close();
      useDemo();
    });
  };

  return {
    subscribe(fn) {
      subs.add(fn);
      if (!started) { started = true; start(); }
      return () => subs.delete(fn);
    },
    send: (msg) => transport?.send(msg),
    close() { closed = true; transport?.close(); },
  };
}

// Anonymous, stable id for a finder's browser. Never shown to the owner.
export function getFinderId() {
  try {
    let id = localStorage.getItem('rv-finder-id');
    if (!id) { id = globalThis.crypto?.randomUUID?.() ?? `f${Date.now()}${Math.random().toString(36).slice(2)}`; localStorage.setItem('rv-finder-id', id); }
    return id;
  } catch { return 'anon-session-id'; }
}
