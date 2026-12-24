import tags from '../__mock__/tags.json';
import { SHORT_ALPHABET, SHORT_LENGTH, isValidCode } from '../utils/qr';
import { resetPeople } from './team';
import { resetChats } from './chatStore';

// The mock "database". It lives in memory, so activate / update / events survive a re-fetch
// (My tags loads fresh data every visit) and reset when the page is reloaded.
export const store = { tags: [], settings: {}, locations: [] };

// Every tag gets a short code. The demo ones are derived from their record code, so they never change.
const shortFor = (code) => {
  let h = 2166136261;
  for (const c of code) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  let out = '';
  for (let i = 0; i < SHORT_LENGTH; i++) { out += SHORT_ALPHABET[h % SHORT_ALPHABET.length]; h = Math.floor(h / SHORT_ALPHABET.length) || (h + 7919) * 31; }
  return out;
};

// The free short link printed under the QR (the real backend gets it from is.gd): is.gd + 5 lower-case characters.
const withLink = (t) => ({ shortUrl: t.shortCode ? `is.gd/${t.shortCode.slice(0, 5).toLowerCase()}` : null, ...t });

// A random short code no tag uses yet.
export const uniqueShort = () => {
  for (;;) {
    const code = Array.from({ length: SHORT_LENGTH }, () => SHORT_ALPHABET[Math.floor(Math.random() * SHORT_ALPHABET.length)]).join('');
    if (!store.tags.some((t) => t.shortCode === code)) return code;
  }
};

// The demo data in memory: tags, settings, locations and accounts. Runs on every page load.
function seed() {
  store.tags = structuredClone(tags.tags).map((t) => withLink({ shortCode: shortFor(t.code), assignment: null, ...t }));
  store.settings = {};
  store.locations = [];
  resetPeople();
}
seed(); // chats are NOT cleared here: they live in localStorage so a finder tab and an owner tab can talk

// Back to a clean slate, chats included (the tests call this after each test).
export function resetMockDb() {
  seed();
  resetChats();
}

// A tag that isn't in the db yet, unassigned unless `fields` says otherwise.
export const newTag = (code, fields) => withLink({
  code, shortCode: shortFor(code), size: 'sticker-square-2', status: 'unassigned', ownerId: null,
  batch: 'B-NEW', activatedAt: null, item: null, assignment: null, events: [], ...fields,
});

// A tag that is saved in the db, or undefined.
export const savedTag = (code) => store.tags.find((t) => t.code === code);

// Known codes come from the db. Any other valid code (RV- + 9 digits) is treated as a new, unassigned tag.
export const findTag = (code) => savedTag(code) ?? (isValidCode(code) ? newTag(code) : null);

// What a finder sees. The mock accepts every valid code: a code that isn't linked yet (or isn't known) opens
// as a generic item owned by Priya (u1), so the finder page and chat always work.
export const foundTag = (code) => {
  const tag = findTag(code);
  if (!tag || tag.status === 'active' || tag.status === 'inactive') return tag;
  return { ...tag, status: 'active', ownerId: 'u1', item: { name: `Item ${tag.code}`, category: 'Other', note: 'Thank you for helping me find my way home!' }, events: [] };
};

// Inserts or replaces a tag (new ones go first). Returns it.
export const saveTag = (tag) => {
  store.tags = savedTag(tag.code) ? store.tags.map((t) => (t.code === tag.code ? tag : t)) : [tag, ...store.tags];
  return tag;
};

// A batch id like B-2026-1234 for newly generated codes.
export const batchId = () => `B-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
