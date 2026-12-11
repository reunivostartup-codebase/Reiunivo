// Remembers, per tag, that this browser's finder already wrote to the owner, so a revisit opens the chat.
const keyFor = (code) => `rv-found-${code}`;

// The saved { name } for this tag, or null when the finder hasn't written yet.
export const loadThread = (code) => { try { return JSON.parse(localStorage.getItem(keyFor(code))); } catch { return null; } };

// Saves the finder's name for this tag. If storage is blocked the chat still works for this visit.
export const saveThread = (code, name) => { try { localStorage.setItem(keyFor(code), JSON.stringify({ name })); } catch { /* ignore */ } };
