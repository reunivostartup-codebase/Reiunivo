import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { qrCodes, users } from '../data/mock';
import { newCode, normalize } from '../utils/qr';

// In-memory app state. Everything resets on reload except the logged-in user (kept for this tab).
const AppContext = createContext(null);
const blank = { status: 'unassigned', ownerId: null, item: null, activatedAt: null, events: [] };

export function AppProvider({ children }) {
  const [codes, setCodes] = useState(qrCodes);
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('rv-user') || 'null'));
  // True right after the user chose to log out, so guards send them home instead of to /login.
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const clearLoggedOut = useCallback(() => setJustLoggedOut(false), []);

  useEffect(() => {
    user ? sessionStorage.setItem('rv-user', JSON.stringify(user)) : sessionStorage.removeItem('rv-user');
  }, [user]);

  const update = (code, fn) => setCodes((all) => all.map((c) => (c.code === code ? { ...c, ...fn(c) } : c)));

  const value = {
    user,
    justLoggedOut,
    codes,
    myTags: codes.filter((c) => user && c.ownerId === user.id),
    find: (code) => codes.find((c) => c.code === normalize(code)),
    clearLoggedOut,
    login(email, password) {
      const match = users.find((u) => u.email === email.trim().toLowerCase() && u.password === password);
      if (!match) return null;
      const { password: _hidden, ...safe } = match;
      setUser(safe);
      setJustLoggedOut(false);
      return safe;
    },
    logout: () => {
      setUser(null);
      setJustLoggedOut(true);
    },
    activate: (code, item) =>
      update(code, () => ({ ...blank, status: 'active', ownerId: user.id, item, activatedAt: new Date().toISOString() })),
    delink: (code) => update(code, () => blank),
    addEvent: (code, event) => update(code, (c) => ({ events: [{ at: new Date().toISOString(), ...event }, ...c.events] })),
    generate(size, count) {
      const batch = `B-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      const fresh = Array.from({ length: count }, () => ({ code: newCode(), size, batch, ...blank }));
      setCodes((all) => [...fresh, ...all]);
      return fresh;
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
