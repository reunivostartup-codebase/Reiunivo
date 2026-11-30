import { endpoints } from './apiConfig';
import invokeAPI from './invokeAPI';

// credentials = { email, password } or { mobile, password }
export const loginApi = (credentials) =>
  invokeAPI({ url: endpoints.login, method: 'POST', body: credentials });

export const logoutApi = () => invokeAPI({ url: endpoints.logout, method: 'POST' });

// data = { name, email, mobile, password }. Both email and mobile are required to register.
export const signupApi = (data) => invokeAPI({ url: endpoints.signup, method: 'POST', body: data });

export const getTagsApi = () => invokeAPI({ url: endpoints.tags });
export const getTagApi = (code) => invokeAPI({ url: `${endpoints.tags}/${encodeURIComponent(code)}` });
export const activateTagApi = (code, item, ownerId) => invokeAPI({ url: `${endpoints.tags}/activate`, method: 'POST', body: { code, item, ownerId } });
// Change what a tag protects (name, category, note) so it can be reused for something else. Owner only.
export const updateTagApi = (code, item, userId) =>
  invokeAPI({ url: `${endpoints.tags}/${encodeURIComponent(code)}/update`, method: 'POST', body: { item }, headers: { 'x-user-id': userId } });
export const addTagEventApi = (code, event) => invokeAPI({ url: `${endpoints.tags}/${encodeURIComponent(code)}/events`, method: 'POST', body: { event } });

// Chat. Finder: pass finderId (a private random id kept in their browser). Owner: pass userId (sent as x-user-id).
// The server decides who may read or write, assigns ids and timestamps, and checks the text.
const who = (userId) => (userId ? { 'x-user-id': userId } : undefined);
export const getChatApi = (code, { finderId, userId } = {}) =>
  invokeAPI({ url: `${endpoints.chats}/${encodeURIComponent(code)}${finderId ? `?finderId=${encodeURIComponent(finderId)}` : ''}`, headers: who(userId) });
export const sendChatApi = (code, payload, userId) =>
  invokeAPI({ url: `${endpoints.chats}/${encodeURIComponent(code)}/messages`, method: 'POST', body: payload, headers: who(userId) });

// Public lookup used by the finder page (no login).
export const getFoundTagApi = (code) => invokeAPI({ url: `${endpoints.found}/${encodeURIComponent(code)}` });

// The finder's approximate position. code is the tag being viewed, or null on the lookup page.
export const sendLocationApi = ({ code, lat, lng }) => invokeAPI({ url: endpoints.sendLocation, method: 'POST', body: { code, lat, lng } });

// Admin: print a batch of new, unassigned tags. size is 'small' or 'large', count is 1 to 48.
export const generateTagsApi = (size, count, userId) =>
  invokeAPI({ url: endpoints.generate, method: 'POST', body: { size, count }, headers: { 'x-user-id': userId } });
