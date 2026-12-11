import { useCallback, useState } from 'react';

// Remembers, per user and per conversation, when the owner last read it (in this browser).
// Used only for the "new" counts. Returns [readAt, markRead(key, ms)].
const storeKey = (userId) => `rv-read-${userId}`;
const load = (userId) => { try { return JSON.parse(localStorage.getItem(storeKey(userId))) ?? {}; } catch { return {}; } };

// The read times for this user, kept in localStorage.
export default function useReadState(userId) {
  const [readAt, setReadAt] = useState(() => load(userId));

  const markRead = useCallback((key, at) => {
    setReadAt((all) => {
      if ((all[key] ?? 0) >= at) return all; // nothing newer: keep the same object, no re-render
      const next = { ...all, [key]: at };
      try { localStorage.setItem(storeKey(userId), JSON.stringify(next)); } catch { /* counts reset after a reload */ }
      return next;
    });
  }, [userId]);

  return [readAt, markRead];
}
