// Chat messages live in localStorage (not memory) so two tabs, a finder and an owner, can talk to each other.
const CHAT_KEY = 'rv-mock-chats';

// Every stored message (oldest first).
export const readChats = () => { try { return JSON.parse(localStorage.getItem(CHAT_KEY)) ?? []; } catch { return []; } };
// Saves the list, keeping the latest 500.
export const writeChats = (list) => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(list.slice(-500))); } catch { /* ignore */ } };
export const resetChats = () => { try { localStorage.removeItem(CHAT_KEY); } catch { /* ignore */ } };

// The owner never receives a finder's private id. They get a one-way "thread id" derived from it.
export const threadOf = (finderId) => { let h = 5381; for (const c of finderId) h = (h * 33 + c.charCodeAt(0)) >>> 0; return `t-${h.toString(36)}`; };
// A message as the API sends it (without the mock's private "auto" flag).
export const pub = ({ auto, ...m }) => m;
// A message as the owner sees it: thread id instead of the finder id.
export const asOwner = (m) => ({ ...pub(m), finderId: threadOf(m.finderId) });
// Scripted replies are stored with a future time; they only show once that time has passed.
export const visible = (m) => new Date(m.at).getTime() <= Date.now();
