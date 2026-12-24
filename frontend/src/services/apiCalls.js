import { endpoints } from './apiConfig';
import invokeAPI from './invokeAPI';

// One function per API call. Each resolves to the server's JSON or throws an ApiError (see invokeAPI.js).
// The real backend knows who is logged in from the session cookie. The mock API (src/mocks) can't read that
// cookie, so calls that need a login also pass userId, sent as the x-user-id header (the backend ignores it).
const who = (userId) => (userId ? { 'x-user-id': userId } : undefined);
const tagUrl = (code, action = '') => `${endpoints.tags}/${encodeURIComponent(code)}${action && `/${action}`}`;

// ---- Login ----
// credentials = { email, password } or { mobile, password } -> { user }
export const loginApi = (credentials) => invokeAPI({ url: endpoints.login, method: 'POST', body: credentials });
// Who is logged in now, with their current role and access. -> { user }
// sessionCheck=false: the start-up check handles a 401 itself (straight to the login page, no popup).
export const meApi = (userId, { sessionCheck = true } = {}) => invokeAPI({ url: endpoints.me, headers: who(userId), sessionCheck });
export const logoutApi = () => invokeAPI({ url: endpoints.logout, method: 'POST', sessionCheck: false }); // 401 = already logged out
// The logged-in person's own details: data = { name, email, mobile } -> { user }
export const saveProfileApi = (data, userId) => invokeAPI({ url: endpoints.me, method: 'POST', body: data, headers: who(userId) });
export const changePasswordApi = (currentPassword, newPassword, userId) =>
  invokeAPI({ url: `${endpoints.me}/password`, method: 'POST', body: { currentPassword, newPassword }, headers: who(userId) });
// data = { name, email, mobile, password }. Both email and mobile are required to register. -> { user }
export const signupApi = (data) => invokeAPI({ url: endpoints.signup, method: 'POST', body: data });

// ---- An owner's tags (all -> { tag } unless noted) ----
// The tags this person may see. -> { tags }
export const getTagsApi = () => invokeAPI({ url: endpoints.tags });
export const getTagApi = (code) => invokeAPI({ url: tagUrl(code) });
// Link a free tag to item = { name, category, note }. ownerId is only read by the mock API.
export const activateTagApi = (code, item, ownerId) => invokeAPI({ url: `${endpoints.tags}/activate`, method: 'POST', body: { code, item, ownerId }, headers: who(ownerId) });
// Change what a tag protects (name, category, note) so it can be reused for something else. Owner only.
export const updateTagApi = (code, item, userId) => invokeAPI({ url: tagUrl(code, 'update'), method: 'POST', body: { item }, headers: who(userId) });
// The owner reports the item lost (true) or back with them (false). The tag comes back with lostSince.
export const setLostApi = (code, lost, userId) => invokeAPI({ url: tagUrl(code, 'lost'), method: 'POST', body: { lost }, headers: who(userId) });
// A finder page's event = { type: 'scan' | 'message', place, finder, text }. -> { ok }
export const addTagEventApi = (code, event) => invokeAPI({ url: tagUrl(code, 'events'), method: 'POST', body: { event } });

// ---- Chat ----
// Finder: pass finderId (a private random id kept in their browser). Owner: pass userId.
// The server decides who may read or write, assigns ids and timestamps, and checks the text. -> { messages }
export const getChatApi = (code, { finderId, userId } = {}) =>
  invokeAPI({ url: `${endpoints.chats}/${encodeURIComponent(code)}${finderId ? `?finderId=${encodeURIComponent(finderId)}` : ''}`, headers: who(userId) });
// Owner inbox: every conversation on every tag the owner has, in one call. Thread ids only, never finder ids.
export const getInboxApi = (userId) => invokeAPI({ url: endpoints.chats, headers: who(userId) });
// payload = { from: 'finder', finderId, name, text } or { from: 'owner', to: threadId, text }. -> { message }
export const sendChatApi = (code, payload, userId) =>
  invokeAPI({ url: `${endpoints.chats}/${encodeURIComponent(code)}/messages`, method: 'POST', body: payload, headers: who(userId) });

// ---- Finder (no login) ----
// The public view of a tag for the finder page. -> { tag, visual, canCall }
// visual: the item illustration key (keys | pouch | helmet | charger | power_bank | bottle | tag); canCall: masked calling works.
export const getFoundTagApi = (code) => invokeAPI({ url: `${endpoints.found}/${encodeURIComponent(code)}` });
// Report Found: { finderId, name?, lat, lng, accuracy? } or { finderId, name?, place }. The owner gets it as a chat message. -> { message }
export const reportFoundApi = (code, report) => invokeAPI({ url: `${endpoints.found}/${encodeURIComponent(code)}/report`, method: 'POST', body: report });
// Call (Masked): Reunivo rings the finder's phone, then connects the owner. Neither sees the other's number. -> { status }
export const callOwnerApi = (code, { finderId, phone }) => invokeAPI({ url: `${endpoints.found}/${encodeURIComponent(code)}/call`, method: 'POST', body: { finderId, phone } });
// The finder's approximate position. code is the tag being viewed, or null on the lookup page. -> { ok }
export const sendLocationApi = ({ code, lat, lng }) => invokeAPI({ url: endpoints.sendLocation, method: 'POST', body: { code, lat, lng } });
// The printed short code (K7M2QXP or RV-K7M2QXP) -> { code } of the tag.
export const resolveShortApi = (shortCode) => invokeAPI({ url: `${endpoints.short}/${encodeURIComponent(shortCode)}` });
// The other way round, for QRs printed before short links: the tag code (RV-000000001) -> { shortCode }.
export const shortCodeForApi = (code) => invokeAPI({ url: `${endpoints.qrShort}/${encodeURIComponent(code)}` });

// ---- Admin ----
// Generate a batch. lines = [{ size: 'sticker-square-2.5', qty: 10 }, ...]. Every new code starts inactive. -> { tags }
export const generateTagsApi = (lines, userId) => invokeAPI({ url: endpoints.generate, method: 'POST', body: { lines }, headers: who(userId) });
// Delete codes generated by mistake. Only unclaimed codes go; linked ones come back in kept. -> { deleted, kept }
export const deleteTagsApi = (codes, userId) => invokeAPI({ url: endpoints.deleteTags, method: 'POST', body: { codes }, headers: who(userId) });
// "Activate": the selected inactive codes become claimable; the others are left as they are. -> { tags }
// Admin, before printing: makes the short URLs (is.gd/…) still missing for up to 20 codes. -> { tags }
export const makeShortLinksApi = (codes, userId) => invokeAPI({ url: endpoints.shortLinks, method: 'POST', body: { codes }, headers: who(userId) });
export const markReadyApi = (codes, userId) => invokeAPI({ url: endpoints.ready, method: 'POST', body: { codes }, headers: who(userId) });
// "Assign to Item": body = { assign: false } or { assign: true, item, context: 'admin_test' | 'end_user' }. -> { tag }
export const assignTagApi = (code, body, userId) => invokeAPI({ url: tagUrl(code, 'assign'), method: 'POST', body, headers: who(userId) });
// Studio settings: 'lostfound' | 'design' | 'print'. { value } is null until an admin saves them.
export const getSettingsApi = (name) => invokeAPI({ url: `${endpoints.settings}/${name}` });
export const saveSettingsApi = (name, value, userId) => invokeAPI({ url: `${endpoints.settings}/${name}`, method: 'PUT', body: { value }, headers: who(userId) });
// Super admin: everyone with an account and the QR codes each admin generated. -> { members, untracked }
export const getTeamApi = (userId) => invokeAPI({ url: endpoints.team, headers: who(userId) });
// Super admin: change = { role?: 'admin' | 'user', canGenerate?: boolean }. -> { member }
export const changeMemberApi = (memberId, change, userId) =>
  invokeAPI({ url: `${endpoints.team}/${encodeURIComponent(memberId)}`, method: 'POST', body: change, headers: who(userId) });
// Super admin: deletes someone's account. Their tags go back to unclaimed. -> { deleted }
export const deleteMemberApi = (memberId, userId) =>
  invokeAPI({ url: `${endpoints.team}/${encodeURIComponent(memberId)}/delete`, method: 'POST', headers: who(userId) });

// ---- Scan alerts (Web Push) ----
// The server's public key. -> { key }
export const getPushKeyApi = () => invokeAPI({ url: `${endpoints.push}/key` });
// Link this browser's subscription ({ endpoint, keys }) to the logged-in person. -> { ok }
export const subscribePushApi = (subscription, userId) => invokeAPI({ url: `${endpoints.push}/subscribe`, method: 'POST', body: subscription, headers: who(userId) });
