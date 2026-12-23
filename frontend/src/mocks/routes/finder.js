import { isShortCode, isValidCode } from '../../utils/qr';
import { visualFor } from '../../features/found/ItemArt';
import { foundTag, saveTag, savedTag, store } from '../db';
import { readChats, writeChats } from '../chatStore';
import { MAX_NAME } from './chat';
import { api, bodyOf, clean, fail, ok } from '../http';

const PLACE_MAX = 120;
const isFinderId = (id) => typeof id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(id);
const isPosition = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
// Like the backend's FoundServiceImpl.indianMobile: "+91 98765-43210" -> "9876543210", else null.
export const indianMobile = (phone) => {
  let d = String(phone ?? '').replace(/[\s()+.-]/g, '');
  if (!/^\d+$/.test(d)) return null;
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};
// The Report Found message text, word for word as the backend writes it.
export const reportText = (item, { lat, lng, accuracy, place }) => {
  if (!isPosition(lat, lng)) return `📍 I found your ${item || 'item'}. I'm at: ${place}`;
  const link = `https://maps.google.com/?q=${lat.toFixed(4)},${lng.toFixed(4)}`;
  const near = Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 100000 ? ` (within about ${Math.max(10, Math.round(accuracy / 10) * 10)} m)` : '';
  return `📍 I found your ${item || 'item'}. My current location: ${link}${near}`;
};

// Public routes a finder uses (no login): the found page, the printed short link and the shared location.
export const finderRoutes = [
  // Any valid code returns a tag the finder can message, its illustration key and whether masked calling works.
  api.get('/api/found/:code', ({ params }) => {
    const tag = foundTag(params.code);
    return tag ? ok({ tag, visual: visualFor(tag.item?.category), canCall: tag.status === 'active' }) : fail('TAG_NOT_FOUND', 404);
  }),
  // Report Found: { finderId, name?, lat, lng, accuracy? } or { finderId, name?, place } -> 201 { message } in the finder's chat.
  api.post('/api/found/:code/report', async ({ params, request }) => {
    const tag = foundTag(params.code);
    if (tag?.status !== 'active') return fail('TAG_NOT_FOUND', 404);
    const { finderId, name, lat, lng, accuracy, place: rawPlace } = await bodyOf(request);
    const place = clean(rawPlace, PLACE_MAX);
    const sentPosition = lat != null || lng != null;
    if ((sentPosition && !isPosition(lat, lng)) || (!isPosition(lat, lng) && !place)) return fail('INVALID_LOCATION', 400);
    if (!isFinderId(finderId)) return fail('INVALID_FINDER', 400);
    const text = reportText(tag.item?.name, { lat, lng, accuracy, place });
    const message = { id: globalThis.crypto.randomUUID(), code: tag.code, finderId, from: 'finder', name: clean(name, MAX_NAME), text, at: new Date().toISOString() };
    writeChats([...readChats(), message]);
    if (isPosition(lat, lng)) store.locations = [...store.locations, { id: globalThis.crypto.randomUUID(), code: tag.code, lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, at: message.at }].slice(-200);
    const saved = savedTag(tag.code); // the owner's activity, like the backend's tag event
    if (saved) saveTag({ ...saved, events: [{ type: 'message', at: message.at, place: isPosition(lat, lng) ? `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}` : place, finder: message.name || 'A finder', text }, ...saved.events] });
    return ok({ message }, 201);
  }),
  // Call (Masked): { finderId, phone } -> 202 { status: 'connecting' }. Nobody's phone rings in the mock.
  api.post('/api/found/:code/call', async ({ params, request }) => {
    const tag = foundTag(params.code);
    if (tag?.status !== 'active') return fail('TAG_NOT_FOUND', 404);
    const { finderId, phone } = await bodyOf(request);
    if (!isFinderId(finderId)) return fail('INVALID_FINDER', 400);
    if (!indianMobile(phone)) return fail('INVALID_MOBILE', 400);
    return ok({ status: 'connecting' }, 202);
  }),
  // The short link inside a printed QR: /api/s/K7M2QXP (or RV-K7M2QXP) -> { code }.
  api.get('/api/s/:short', ({ params }) => {
    const short = String(params.short).toUpperCase().replace(/^RV-?/, '');
    const tag = isShortCode(short) && store.tags.find((t) => t.shortCode === short);
    return tag ? ok({ code: tag.code }) : fail('TAG_NOT_FOUND', 404);
  }),
  // A QR printed before short links (/?qrId=RV-000000001) asks for its tag's short code: /api/qr/RV-000000001 -> { shortCode }.
  api.get('/api/qr/:code', ({ params }) => {
    const tag = isValidCode(params.code) && savedTag(params.code);
    return tag?.shortCode ? ok({ shortCode: tag.shortCode }) : fail('TAG_NOT_FOUND', 404);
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
