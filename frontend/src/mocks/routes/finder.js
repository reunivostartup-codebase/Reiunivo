import { isShortCode, isValidCode } from '../../utils/qr';
import { foundTag, store } from '../db';
import { api, fail, ok } from '../http';

// Public routes a finder uses (no login): the found page, the printed short link and the shared location.
export const finderRoutes = [
  // Any valid code returns a tag the finder can message.
  api.get('/api/found/:code', ({ params }) => {
    const tag = foundTag(params.code);
    return tag ? ok({ tag }) : fail('TAG_NOT_FOUND', 404);
  }),
  // The short link inside a printed QR: /api/s/K7M2QXP (or RV-K7M2QXP) -> { code }.
  api.get('/api/s/:short', ({ params }) => {
    const short = String(params.short).toUpperCase().replace(/^RV-?/, '');
    const tag = isShortCode(short) && store.tags.find((t) => t.shortCode === short);
    return tag ? ok({ code: tag.code }) : fail('TAG_NOT_FOUND', 404);
  }),
  // The finder's location, when they choose to share it. { code (or null), lat, lng } -> 201. 400 out of range.
  api.post('/api/sendlocation', async ({ request }) => {
    const { code = null, lat, lng } = await request.json();
    const valid = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    if (!valid || (code !== null && !isValidCode(code))) return fail('INVALID_LOCATION', 400);
    store.locations = [...store.locations, { id: globalThis.crypto.randomUUID(), code, lat, lng, at: new Date().toISOString() }].slice(-200);
    return ok({ ok: true }, 201);
  }),
];
