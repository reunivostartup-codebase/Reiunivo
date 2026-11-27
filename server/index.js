// Reunivo chat server (Socket.IO). Run with: npm run server
// Finders are anonymous (random finderId); owners join a tag's room and see every finder thread.
// Messages are kept in memory only, so they reset when this process restarts (fine for the prototype).
// NOTE: the "owner" role is not authenticated here. Before production, verify a login token on 'join'.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT) || 3001;
const MAX_TEXT = 1000;
const MAX_PER_TAG = 500;
const CODE = /^RV-[A-Z0-9]{4,10}$/;

const http = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('Reunivo chat server\n'); });
const io = new Server(http, { cors: { origin: process.env.CORS_ORIGIN || true } });

const history = new Map(); // tag code -> message[]
const ownerRoom = (code) => `owner:${code}`;
const threadRoom = (code, finderId) => `thread:${code}:${finderId}`;

io.on('connection', (socket) => {
  socket.on('join', ({ code, role, finderId } = {}, ack) => {
    if (typeof ack !== 'function') return;
    if (!CODE.test(code) || !['owner', 'finder'].includes(role) || (role === 'finder' && !(typeof finderId === 'string' && finderId.length >= 8 && finderId.length <= 64))) {
      return ack({ ok: false, messages: [] });
    }
    Object.assign(socket.data, { code, role, finderId });
    const all = history.get(code) ?? [];
    if (role === 'owner') {
      socket.join(ownerRoom(code));
      return ack({ ok: true, messages: all });
    }
    socket.join(threadRoom(code, finderId));
    ack({ ok: true, messages: all.filter((m) => m.finderId === finderId) });
  });

  socket.on('message', ({ text, name, finderId: target } = {}) => {
    const { code, role, finderId } = socket.data;
    if (!code || typeof text !== 'string') return;
    const clean = text.trim().slice(0, MAX_TEXT);
    if (!clean) return;
    const threadId = role === 'finder' ? finderId : target; // owners reply into a chosen finder thread
    if (typeof threadId !== 'string' || !threadId) return;
    const msg = {
      id: randomUUID(), code, finderId: threadId, from: role, at: new Date().toISOString(), text: clean,
      name: typeof name === 'string' ? name.trim().slice(0, 40) : '',
    };
    const list = history.get(code) ?? [];
    list.push(msg);
    history.set(code, list.slice(-MAX_PER_TAG));
    io.to(ownerRoom(code)).to(threadRoom(code, threadId)).emit('message', msg);
  });
});

http.listen(PORT, () => console.log(`Reunivo chat server on http://localhost:${PORT}`));
