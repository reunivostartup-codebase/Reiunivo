import chatReplies from '../../__mock__/chatReplies.json';
import { foundTag, store } from '../db';
import { asOwner, pub, readChats, threadOf, visible, writeChats } from '../chatStore';
import { api, clean, fail, ok, userIdOf } from '../http';

export const MAX_TEXT = 1000;
export const MAX_NAME = 40;
// Scripted owner replies (src/__mock__/chatReplies.json) so one person can test the whole chat alone.
// A reply shows up a moment after the finder writes, and is skipped when a real owner answered in the last 30 s.
const REPLY_DELAY_MS = 1500;
const REAL_OWNER_WINDOW_MS = 30000;

// The scripted owner reply to a finder's message, or null when a real owner is answering.
function scriptedReply(chats, code, finderId) {
  const fromOwner = chats.filter((m) => m.code === code && m.finderId === finderId && m.from === 'owner');
  if (fromOwner.some((m) => !m.auto && Date.now() - new Date(m.at).getTime() < REAL_OWNER_WINDOW_MS)) return null;
  const { replies } = chatReplies;
  return { id: globalThis.crypto.randomUUID(), code, finderId, from: 'owner', name: '', text: replies[fromOwner.length % replies.length], at: new Date(Date.now() + REPLY_DELAY_MS).toISOString(), auto: true };
}

// Chat. Finders only ever see their own thread. Only the tag's owner (x-user-id) can read all threads or reply.
export const chatRoutes = [
  // Owner inbox: every visible message on every active tag the owner has, oldest first. 401 without a login.
  api.get('/api/chats', ({ request }) => {
    const owner = userIdOf(request);
    if (!owner) return fail('UNAUTHORIZED', 401);
    const mine = new Set(store.tags.filter((t) => t.ownerId === owner && t.status === 'active').map((t) => t.code));
    return ok({ messages: readChats().filter((m) => mine.has(m.code) && visible(m)).map(asOwner) });
  }),
  // One tag's messages: ?finderId= for a finder's own thread, else every thread for the owner. 404 | 403.
  api.get('/api/chats/:code', ({ params, request }) => {
    const tag = foundTag(params.code);
    if (tag?.status !== 'active') return fail('TAG_NOT_FOUND', 404);
    const finderId = new URL(request.url).searchParams.get('finderId');
    const all = readChats().filter((m) => m.code === tag.code && visible(m));
    if (finderId) return ok({ messages: all.filter((m) => m.finderId === finderId).map(pub) });
    if (userIdOf(request) !== tag.ownerId) return fail('FORBIDDEN', 403);
    return ok({ messages: all.map(asOwner) });
  }),
  // { from: 'finder', finderId, name, text } or { from: 'owner', to: threadId, text }. 404 | 403 | 400 bad text / thread.
  api.post('/api/chats/:code/messages', async ({ params, request }) => {
    const tag = foundTag(params.code);
    if (tag?.status !== 'active') return fail('TAG_NOT_FOUND', 404);
    const { from, finderId, to, name, text } = await request.json();
    const body = clean(text, MAX_TEXT + 1);
    if (!body) return fail('MESSAGE_EMPTY', 400);
    if (body.length > MAX_TEXT) return fail('MESSAGE_TOO_LONG', 400);
    const chats = readChats();

    let thread;
    if (from === 'finder') {
      if (typeof finderId !== 'string' || finderId.length < 8) return fail('INVALID_FINDER', 400);
      thread = finderId;
    } else if (from === 'owner') {
      if (userIdOf(request) !== tag.ownerId) return fail('FORBIDDEN', 403);
      thread = chats.find((m) => m.code === tag.code && threadOf(m.finderId) === to)?.finderId;
      if (!thread) return fail('UNKNOWN_THREAD', 400);
    } else return fail('INVALID_SENDER', 400);

    // The server, not the browser, sets the id, time and who sent it.
    const message = { id: globalThis.crypto.randomUUID(), code: tag.code, finderId: thread, from, name: from === 'finder' ? clean(name, MAX_NAME) : '', text: body, at: new Date().toISOString() };
    const reply = from === 'finder' && scriptedReply(chats, tag.code, thread);
    writeChats([...chats, message, ...(reply ? [reply] : [])]);
    return ok({ message: from === 'owner' ? asOwner(message) : pub(message) }, 201);
  }),
];
