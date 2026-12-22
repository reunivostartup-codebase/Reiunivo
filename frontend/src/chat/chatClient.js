import { createApiTransport } from './apiTransport';

// One chat API for the UI. Messages go through our own API (src/services/apiCalls.js), never a third-party service.
// A transport is (opts, emit) => ({ send({text, name, to}) -> Promise<boolean>, refresh(), close() }) and emits:
//   { type: 'history', messages }, { type: 'message', message }, { type: 'status', mode }

/** @param {{code: string, role: 'finder'|'owner', finderId?: string, userId?: string}} opts */
export function openChat(opts) {
  const subs = new Set();
  let transport = null, started = false, closed = false;
  const emit = (event) => { if (!closed) subs.forEach((fn) => fn(event)); };

  return {
    subscribe(fn) {
      subs.add(fn);
      if (!started) { started = true; transport = createApiTransport(opts, emit); }
      return () => subs.delete(fn);
    },
    send: (msg) => transport?.send(msg) ?? Promise.resolve(false), // resolves true once the server saved it
    refresh: () => transport?.refresh?.(),
    close() { closed = true; transport?.close(); },
  };
}

// Anonymous, stable id for a finder's browser. It is the key to their private thread: it is only ever sent
// to our API and is never shown to the owner (the owner only gets a one-way thread id).
export function getFinderId() {
  try {
    let id = localStorage.getItem('rv-finder-id');
    if (!id) { id = globalThis.crypto?.randomUUID?.() ?? `f${Date.now()}${Math.random().toString(36).slice(2)}`; localStorage.setItem('rv-finder-id', id); }
    return id;
  } catch { return 'anon-session-id'; }
}
