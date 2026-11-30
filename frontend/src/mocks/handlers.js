import { http, HttpResponse } from 'msw';
import login from '../__mock__/login.json';
import tags from '../__mock__/tags.json';
import signup from '../__mock__/signup.json';
import chatReplies from '../__mock__/chatReplies.json';
import logout from '../__mock__/logout.json';
import { categories, users } from '../data/mock';
import { isEmail, isMobile, normalizeMobile } from '../utils/validators';
import { ITEM_NAME_MAX, NOTE_MAX, isValidCode, nextCodes } from '../utils/qr';

// The mock "database" for tags. It lives in memory, so activate / update / events survive a re-fetch
// (My tags loads fresh data every visit) and reset when the page is reloaded.
let db = structuredClone(tags.tags);
let locations = []; // positions finders sent to /api/sendlocation
export const getMockLocations = () => locations;
export const resetMockDb = () => { db = structuredClone(tags.tags); locations = []; try { localStorage.removeItem(CHAT_KEY); } catch { /* ignore */ } };

// Known codes come from the db. Any other valid code (RV- + 9 digits) is treated as a new, unassigned tag.
const findTag = (code) =>
  db.find((t) => t.code === code) ??
  (isValidCode(code) ? { code, size: 'small', status: 'unassigned', ownerId: null, batch: 'B-NEW', activatedAt: null, item: null, events: [] } : null);

// What a finder sees. The mock accepts every valid code: a code that isn't linked yet (or isn't known) opens
// as a generic item owned by Priya (u1), so the finder page and chat always work.
const foundTag = (code) => {
  const tag = findTag(code);
  if (!tag || tag.status === 'active') return tag;
  return { ...tag, status: 'active', ownerId: 'u1', item: { name: `Item ${tag.code}`, category: 'Other', note: 'Thank you for helping me find my way home!' }, events: [] };
};

const saveTag = (tag) => {
  db = db.some((t) => t.code === tag.code) ? db.map((t) => (t.code === tag.code ? tag : t)) : [tag, ...db];
  return tag;
};

// Chat messages live in localStorage (not memory) so two tabs, a finder and an owner, can talk to each other.
const CHAT_KEY = 'rv-mock-chats';
const readChats = () => { try { return JSON.parse(localStorage.getItem(CHAT_KEY)) ?? []; } catch { return []; } };
const writeChats = (list) => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(list.slice(-500))); } catch { /* ignore */ } };

// The owner never receives a finder's private id. They get a one-way "thread id" derived from it.
const threadOf = (finderId) => { let h = 5381; for (const c of finderId) h = (h * 33 + c.charCodeAt(0)) >>> 0; return `t-${h.toString(36)}`; };
const asOwner = (m) => ({ ...pub(m), finderId: threadOf(m.finderId) });
// Scripted owner replies (src/__mock__/chatReplies.json) so one person can test the whole chat alone.
// A reply is stored with a future time, so it shows up a moment after the finder writes, like a real person.
// It is skipped when a real owner has answered in the last 30 seconds.
const REPLY_DELAY_MS = 1500;
const REAL_OWNER_WINDOW_MS = 30000;
const visible = (m) => new Date(m.at).getTime() <= Date.now();
const pub = ({ auto, ...m }) => m;
const MAX_TEXT = 1000;
const MAX_NAME = 40;
// eslint-disable-next-line no-control-regex
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// One handler per API. Each returns a JSON file from src/__mock__ (tags come from the db above).
// Every error answer is { code }. The code's wording lives in src/constants/error.json.
const fail = (code, status) => HttpResponse.json({ code }, { status });

export const handlers = [
  http.post('/api/login', async ({ request }) => {
    const { email, mobile, password } = await request.json();
    if (email !== undefined ? !isEmail(email) : !isMobile(mobile)) {
      return fail('INVALID_USERNAME', 400);
    }
    if (!password) return fail('INVALID_PASSWORD', 401);
    return HttpResponse.json(login, { status: 200 });
  }),
  // Sign-up scenarios: 201 created | 400 invalid field | 409 email already used | 409 mobile already used.
  http.post('/api/signup', async ({ request }) => {
    const { name = '', email = '', mobile = '', password = '' } = await request.json();
    if (!name.trim()) return fail('INVALID_NAME', 400);
    if (!isEmail(email)) return fail('INVALID_EMAIL', 400);
    if (!isMobile(mobile)) return fail('INVALID_MOBILE', 400);
    if (password.length < 6) return fail('WEAK_PASSWORD', 400);
    if (users.some((u) => u.email === email.trim().toLowerCase())) return fail('EMAIL_EXISTS', 409);
    if (users.some((u) => u.mobile === normalizeMobile(mobile))) return fail('MOBILE_EXISTS', 409);
    return HttpResponse.json({ user: { ...signup.user, name: name.trim(), email: email.trim().toLowerCase(), mobile: normalizeMobile(mobile) } }, { status: 201 });
  }),
  // Tags: list, look one up, activate, update, add event. Wrong-length code -> 404, already linked -> 409.
  http.get('/api/tags', () => HttpResponse.json({ tags: db }, { status: 200 })),
  // ('activate' is registered before ':code' so it isn't read as a code)
  // Admin prints a batch: size 'small' | 'large', count 1 to 48. 401 without a login header, 400 for bad values.
  http.post('/api/tags/generate', async ({ request }) => {
    if (!request.headers.get('x-user-id')) return fail('UNAUTHORIZED', 401);
    const { size, count } = await request.json();
    if (!['small', 'large'].includes(size) || !Number.isInteger(count) || count < 1 || count > 48) return fail('INVALID_REQUEST', 400);
    const batch = `B-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const created = nextCodes(db, count).map((code) => saveTag({ code, size, status: 'unassigned', ownerId: null, batch, activatedAt: null, item: null, events: [] }));
    return HttpResponse.json({ tags: created }, { status: 201 });
  }),
  http.post('/api/tags/activate', async ({ request }) => {
    const { code, item, ownerId } = await request.json();
    const tag = findTag(code);
    if (!tag) return fail('TAG_NOT_FOUND', 404);
    if (tag.status !== 'unassigned') return fail('TAG_ALREADY_LINKED', 409);
    return HttpResponse.json({ tag: saveTag({ ...tag, status: 'active', ownerId, item, activatedAt: new Date().toISOString() }) }, { status: 200 });
  }),
  // Edit the item a tag protects, so the tag can be reused. Owner only (x-user-id).
  // 404 not found | 409 not active | 403 not the owner | 400 name missing.
  http.post('/api/tags/:code/update', async ({ params, request }) => {
    const tag = db.find((t) => t.code === params.code);
    if (!tag) return fail('TAG_NOT_FOUND', 404);
    if (tag.status !== 'active') return fail('TAG_NOT_ACTIVE', 409);
    if (request.headers.get('x-user-id') !== tag.ownerId) return fail('FORBIDDEN', 403);
    const { item = {} } = await request.json();
    const name = clean(item.name, ITEM_NAME_MAX);
    if (!name) return fail('INVALID_ITEM_NAME', 400);
    const category = categories[item.category] ? item.category : 'Other';
    return HttpResponse.json({ tag: saveTag({ ...tag, item: { name, category, note: clean(item.note, NOTE_MAX) } }) }, { status: 200 });
  }),
  // Public page a QR leads to: any valid code returns a tag the finder can message.
  http.get('/api/found/:code', ({ params }) => {
    const tag = foundTag(params.code);
    return tag ? HttpResponse.json({ tag }, { status: 200 }) : fail('TAG_NOT_FOUND', 404);
  }),
  http.get('/api/tags/:code', ({ params }) => {
    const tag = findTag(params.code);
    return tag ? HttpResponse.json({ tag }, { status: 200 }) : fail('TAG_NOT_FOUND', 404);
  }),
  http.post('/api/tags/:code/events', async ({ params, request }) => {
    const { event } = await request.json();
    const tag = db.find((t) => t.code === params.code);
    if (!tag || tag.status !== 'active') return HttpResponse.json({ ok: true }, { status: 200 }); // nothing saved for generic codes
    return HttpResponse.json({ tag: saveTag({ ...tag, events: [event, ...tag.events] }) }, { status: 200 });
  }),
  // Chat. Finders only ever see their own thread. Only the tag's owner (x-user-id) can read all threads or reply.
  // 404 tag not linked | 403 not the owner | 400 bad text / thread.
  http.get('/api/chats/:code', ({ params, request }) => {
    const tag = foundTag(params.code);
    if (!tag || tag.status !== 'active') return fail('TAG_NOT_FOUND', 404);
    const finderId = new URL(request.url).searchParams.get('finderId');
    const all = readChats().filter((m) => m.code === tag.code && visible(m));
    if (finderId) return HttpResponse.json({ messages: all.filter((m) => m.finderId === finderId).map(pub) });
    if (request.headers.get('x-user-id') !== tag.ownerId) return fail('FORBIDDEN', 403);
    return HttpResponse.json({ messages: all.map(asOwner) });
  }),
  http.post('/api/chats/:code/messages', async ({ params, request }) => {
    const tag = foundTag(params.code);
    if (!tag || tag.status !== 'active') return fail('TAG_NOT_FOUND', 404);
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
      if (request.headers.get('x-user-id') !== tag.ownerId) return fail('FORBIDDEN', 403);
      thread = chats.find((m) => m.code === tag.code && threadOf(m.finderId) === to)?.finderId;
      if (!thread) return fail('UNKNOWN_THREAD', 400);
    } else return fail('INVALID_SENDER', 400);

    // The server, not the browser, sets the id, time and who sent it.
    const message = { id: globalThis.crypto.randomUUID(), code: tag.code, finderId: thread, from, name: from === 'finder' ? clean(name, MAX_NAME) : '', text: body, at: new Date().toISOString() };
    const next = [...chats, message];

    if (from === 'finder') {
      const mine = chats.filter((m) => m.code === tag.code && m.finderId === thread && m.from === 'owner');
      const ownerAnswered = mine.some((m) => !m.auto && Date.now() - new Date(m.at).getTime() < REAL_OWNER_WINDOW_MS);
      if (!ownerAnswered) {
        const { replies } = chatReplies;
        next.push({ id: globalThis.crypto.randomUUID(), code: tag.code, finderId: thread, from: 'owner', name: '', text: replies[mine.length % replies.length], at: new Date(Date.now() + REPLY_DELAY_MS).toISOString(), auto: true });
      }
    }
    writeChats(next);
    return HttpResponse.json({ message: from === 'owner' ? asOwner(message) : pub(message) }, { status: 201 });
  }),
  // The finder's location, sent as soon as a finder page opens. { code (or null), lat, lng } -> 201.
  http.post('/api/sendlocation', async ({ request }) => {
    const { code = null, lat, lng } = await request.json();
    const ok = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    if (!ok || (code !== null && !isValidCode(code))) return fail('INVALID_LOCATION', 400);
    locations = [...locations, { id: globalThis.crypto.randomUUID(), code, lat, lng, at: new Date().toISOString() }].slice(-200);
    return HttpResponse.json({ ok: true }, { status: 201 });
  }),
  http.post('/api/logout', () => HttpResponse.json(logout, { status: 200 })),
];
