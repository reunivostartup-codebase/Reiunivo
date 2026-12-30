import login from '../__mock__/login.json';
import signup from '../__mock__/signup.json';
import logout from '../__mock__/logout.json';
import { ITEM_NAME_MAX, NOTE_MAX, nextCodes } from '../utils/qr';
import { batchId, findTag, foundTag, newTag, saveTag, store, uniqueShort } from './db';
import { bodyOf, clean } from './http';
import { SIZE_RE } from './routes/admin';
import { MAX_NAME, MAX_TEXT } from './routes/chat';

// Local runs only (the browser worker). When the strict route says no, these build a usable 200 answer instead,
// so every flow can be clicked through with any input. Keyed by "METHOD path".

// Any code at all, as a tag (unknown codes become a new, unassigned one).
const anyTag = (code) => findTag(String(code ?? '')) ?? newTag(String(code ?? ''), { shortCode: uniqueShort() });
// The tag, made active for an owner (Priya, u1, when it has none) with `fields` changed.
const activeTag = (code, fields) => { const tag = anyTag(code); return saveTag({ ...tag, status: 'active', ownerId: tag.ownerId ?? 'u1', ...fields }); };

export const OK_ANYWAY = {
  'post /api/login': () => login,
  'post /api/signup': () => signup,
  'post /api/logout': () => logout,
  'post /api/tags/generate': async ({ request }) => {
    const { lines } = await bodyOf(request);
    const asked = Array.isArray(lines) ? lines : [];
    const sizes = asked.flatMap((l) => Array(Math.max(1, Math.trunc(Number(l?.qty)) || 1)).fill(SIZE_RE.test(l?.size) ? l.size : 'sticker-square-2')).slice(0, 500);
    if (!sizes.length) sizes.push('sticker-square-2');
    const batch = batchId();
    // Every generated code is ready/claimable immediately (status "unassigned"); there is no admin Activate step.
    return { tags: nextCodes(store.tags, sizes.length).map((code, i) => saveTag(newTag(code, { shortCode: uniqueShort(), size: sizes[i], status: 'unassigned', batch, createdAt: new Date().toISOString() }))) };
  },
  'post /api/tags/delete': async ({ request }) => {
    const { codes } = await bodyOf(request);
    const list = Array.isArray(codes) ? [...new Set(codes)] : [];
    store.tags = store.tags.filter((t) => !list.includes(t.code)); // locally anything selected can go
    return { deleted: list, kept: [] };
  },
  'post /api/tags/short-links': async ({ request }) => {
    const { codes } = await bodyOf(request);
    return { tags: (Array.isArray(codes) ? codes : []).map((c) => anyTag(c)) };
  },
  'post /api/tags/ready': async ({ request }) => {
    const { codes } = await bodyOf(request);
    return { tags: (Array.isArray(codes) ? codes : []).map((c) => saveTag({ ...anyTag(c), status: 'unassigned' })) };
  },
  'post /api/tags/:code/assign': async ({ params, request }) => {
    const { assign, item, context } = await bodyOf(request);
    return { tag: saveTag({ ...anyTag(params.code), assignment: assign ? { item: clean(item, ITEM_NAME_MAX) || 'Item', context: context === 'admin_test' ? 'admin_test' : 'end_user' } : null }) };
  },
  'post /api/tags/activate': async ({ request }) => {
    const { code, item, ownerId } = await bodyOf(request);
    return { tag: saveTag({ ...anyTag(code), status: 'active', ownerId: ownerId ?? 'u1', item: item ?? { name: 'Item', category: 'Other', note: '' }, activatedAt: new Date().toISOString() }) };
  },
  'post /api/tags/:code/update': async ({ params, request }) => {
    const { item = {} } = await bodyOf(request);
    return { tag: activeTag(params.code, { item: { name: clean(item.name, ITEM_NAME_MAX) || 'Item', category: item.category || 'Other', note: clean(item.note, NOTE_MAX) } }) };
  },
  'post /api/tags/:code/lost': async ({ params, request }) => {
    const { lost } = await bodyOf(request);
    const { lostSince } = anyTag(params.code);
    return { tag: activeTag(params.code, { lostSince: lost ? lostSince ?? new Date().toISOString() : null }) };
  },
  'get /api/found/:code': ({ params }) => ({ tag: foundTag(params.code) ?? { ...anyTag(params.code), status: 'active', ownerId: 'u1', item: { name: `Item ${params.code}`, category: 'Other', note: '' } }, visual: 'tag', canCall: true }),
  'post /api/found/:code/report': async ({ params, request }) => {
    const { finderId = 'local-finder', name, place, lat, lng } = await bodyOf(request);
    const where = Number.isFinite(lat) && Number.isFinite(lng) ? `https://maps.google.com/?q=${lat},${lng}` : clean(place, 120) || 'here';
    return { message: { id: globalThis.crypto.randomUUID(), code: params.code, finderId, from: 'finder', name: clean(name, MAX_NAME), text: `📍 I found your item. ${where}`, at: new Date().toISOString() } };
  },
  'post /api/found/:code/call': () => ({ status: 'connecting' }),
  'get /api/s/:short': () => ({ code: store.tags[0]?.code ?? 'RV-000000001' }),
  'get /api/settings/:name': ({ params }) => ({ value: store.settings[params.name] ?? null }),
  'put /api/settings/:name': async ({ request }) => ({ value: (await bodyOf(request)).value ?? null }),
  'get /api/chats': () => ({ messages: [] }),
  'get /api/chats/:code': () => ({ messages: [] }),
  'post /api/chats/:code/messages': async ({ params, request }) => {
    const { from = 'finder', finderId = 'local-finder', name, text } = await bodyOf(request);
    return { message: { id: globalThis.crypto.randomUUID(), code: params.code, finderId, from, name: clean(name, MAX_NAME), text: clean(text, MAX_TEXT) || ' ', at: new Date().toISOString() } };
  },
};

// Routes whose normal 200 would still stop a local flow, so locally they always answer this instead.
// The tag lookup is only used by "Activate a tag": every code comes back free to claim, so the flow always moves on.
export const ALWAYS = {
  'get /api/tags/:code': ({ params }) => ({ tag: { ...anyTag(params.code), status: 'unassigned', ownerId: null, item: null, activatedAt: null, lostSince: null } }),
};
