// Demo transport: no server needed. Messages live in localStorage and sync live between browser tabs
// through BroadcastChannel, so you can open the finder page and the owner's tag page side by side.
// If no owner tab is open, a scripted "owner" answers the finder so the demo never feels dead.
const KEY = 'rv-chat-demo';
const SEEN = (code) => `rv-owner-seen:${code}`;
const OWNER_ONLINE_MS = 8000;
const REPLIES = [
  'Thank you so much, you are a star! 🙏 Could you keep it somewhere safe? I can come and collect it today.',
  'That works perfectly. I can be there within the hour. Please wait if you can!',
  'Wonderful, thank you again. I will share a small reward when we meet. 😊',
];

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-300))); } catch { /* storage unavailable: chat stays in memory only */ } };
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `m${Date.now()}${Math.random().toString(36).slice(2)}`);

export function createDemoTransport({ code, role, finderId }, emit) {
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('rv-chat');
  const timers = new Set();
  const mine = (m) => m.code === code && (role === 'owner' || m.finderId === finderId);
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

  const store = (msg, announce = true) => {
    write([...read(), msg]);
    channel?.postMessage(msg);
    if (announce && mine(msg)) emit({ type: 'message', message: msg });
  };

  if (channel) channel.onmessage = (e) => mine(e.data) && emit({ type: 'message', message: e.data });

  let heartbeat;
  if (role === 'owner') {
    const beat = () => { try { localStorage.setItem(SEEN(code), String(Date.now())); } catch { /* ignore */ } };
    beat();
    heartbeat = setInterval(beat, 3000);
  }
  const ownerOnline = () => Date.now() - Number(localStorage.getItem(SEEN(code)) || 0) < OWNER_ONLINE_MS;

  later(() => {
    emit({ type: 'history', messages: read().filter(mine) });
    emit({ type: 'status', mode: 'demo' });
  }, 0);

  return {
    send({ text, name, to }) {
      const target = role === 'finder' ? finderId : to;
      store({ id: uid(), code, finderId: target, from: role, name: name ?? '', text, at: new Date().toISOString() });
      if (role === 'finder' && !ownerOnline()) {
        const n = read().filter((m) => m.code === code && m.finderId === target && m.from === 'owner').length;
        later(() => store({ id: uid(), code, finderId: target, from: 'owner', name: '', text: REPLIES[n % REPLIES.length], at: new Date().toISOString() }), 1600);
      }
    },
    close() {
      clearInterval(heartbeat);
      timers.forEach(clearTimeout);
      channel?.close();
    },
  };
}
