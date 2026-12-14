import { ITEM_CATEGORIES, OLD_CATEGORY_ICONS } from '../../constants/products';
import { ITEM_NAME_MAX, NOTE_MAX } from '../../utils/qr';
import { findTag, saveTag, savedTag, store } from '../db';
import { api, clean, fail, ok, userIdOf } from '../http';

// An owner's tags: list, look one up, activate, edit, report lost, add an event.
export const tagRoutes = [
  api.get('/api/tags', () => ok({ tags: store.tags })),
  api.get('/api/tags/:code', ({ params }) => {
    const tag = findTag(params.code);
    return tag ? ok({ tag }) : fail('TAG_NOT_FOUND', 404);
  }),
  // 404 unknown code | 409 not activated by an admin yet | 409 already linked.
  api.post('/api/tags/activate', async ({ request }) => {
    const { code, item, ownerId } = await request.json();
    const tag = findTag(code);
    if (!tag) return fail('TAG_NOT_FOUND', 404);
    if (tag.status === 'inactive') return fail('TAG_INACTIVE', 409);
    if (tag.status !== 'unassigned') return fail('TAG_ALREADY_LINKED', 409);
    return ok({ tag: saveTag({ ...tag, status: 'active', ownerId, item, activatedAt: new Date().toISOString() }) });
  }),
  // Edit the item a tag protects, so the tag can be reused. 404 | 409 not active | 403 not the owner | 400 name missing.
  api.post('/api/tags/:code/update', async ({ params, request }) => {
    const tag = savedTag(params.code);
    if (!tag) return fail('TAG_NOT_FOUND', 404);
    if (tag.status !== 'active') return fail('TAG_NOT_ACTIVE', 409);
    if (userIdOf(request) !== tag.ownerId) return fail('FORBIDDEN', 403);
    const { item = {} } = await request.json();
    const name = clean(item.name, ITEM_NAME_MAX);
    if (!name) return fail('INVALID_ITEM_NAME', 400);
    const category = ITEM_CATEGORIES[item.category] || OLD_CATEGORY_ICONS[item.category] ? item.category : 'Other';
    return ok({ tag: saveTag({ ...tag, item: { name, category, note: clean(item.note, NOTE_MAX) } }) });
  }),
  // A finder page's scan or message. Nothing is saved for codes that aren't linked.
  api.post('/api/tags/:code/events', async ({ params, request }) => {
    const { event } = await request.json();
    const tag = savedTag(params.code);
    if (!tag || tag.status !== 'active') return ok({ ok: true });
    return ok({ tag: saveTag({ ...tag, events: [event, ...tag.events] }) });
  }),
  // The owner marks an item lost / found. 404 | 409 not active | 401 | 403 not the owner. Lost twice keeps the first time.
  api.post('/api/tags/:code/lost', async ({ params, request }) => {
    const tag = savedTag(params.code);
    if (!tag) return fail('TAG_NOT_FOUND', 404);
    if (tag.status !== 'active') return fail('TAG_NOT_ACTIVE', 409);
    if (!userIdOf(request)) return fail('UNAUTHORIZED', 401);
    if (userIdOf(request) !== tag.ownerId) return fail('FORBIDDEN', 403);
    const { lost } = await request.json();
    return ok({ tag: saveTag({ ...tag, lostSince: lost ? tag.lostSince ?? new Date().toISOString() : null }) });
  }),
];
