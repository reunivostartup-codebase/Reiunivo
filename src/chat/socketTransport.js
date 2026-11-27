import { io } from 'socket.io-client';

// Real-time transport: talks to server/index.js over Socket.IO.
export function createSocketTransport({ code, role, finderId }, emit, onUnavailable) {
  let everConnected = false;
  const socket = io(import.meta.env.VITE_CHAT_URL || undefined, { reconnectionAttempts: 3, timeout: 2500 });

  socket.on('connect', () => {
    everConnected = true;
    socket.emit('join', { code, role, finderId }, (res) => {
      emit({ type: 'history', messages: res?.messages ?? [] });
      emit({ type: 'status', mode: 'live' });
    });
  });
  socket.on('message', (message) => emit({ type: 'message', message }));
  socket.on('disconnect', () => emit({ type: 'status', mode: 'reconnecting' }));
  socket.on('connect_error', () => (everConnected ? emit({ type: 'status', mode: 'reconnecting' }) : onUnavailable()));

  return {
    send: ({ text, name, to }) => socket.emit('message', { text, name, finderId: to }),
    close: () => socket.close(),
  };
}
