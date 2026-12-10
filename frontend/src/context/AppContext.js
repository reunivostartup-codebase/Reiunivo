import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useError } from '../components/common/ErrorDialog';
import { ApiError } from '../services/errors';
import { activateTagApi, addTagEventApi, assignTagApi, getTagsApi, loginApi, logoutApi, markReadyApi, signupApi, updateTagApi, generateTagsApi } from '../services/apiCalls';
import { normalize } from '../utils/qr';
import { SESSION_ENDED_EVENT } from '../services/invokeAPI';

// In-memory app state. Everything resets on reload except the logged-in user (kept for this tab).
const AppContext = createContext(null);
const blank = { status: 'unassigned', ownerId: null, item: null, activatedAt: null, events: [] };

export function AppProvider({ children }) {
  const showError = useError();
  const [codes, setCodes] = useState([]);
  const [ready, setReady] = useState(false); // true once the tags API has answered
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('rv-user') || 'null'));
  // True right after the user chose to log out, so guards send them home instead of to /login.
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const clearLoggedOut = useCallback(() => setJustLoggedOut(false), []);
  // True when the server ended the login (not the user): the login page explains it and returns them where they were.
  const [sessionEnded, setSessionEnded] = useState(false);
  const userRef = useRef(user);
  userRef.current = user;
  useEffect(() => {
    const ended = () => {
      if (!userRef.current) return;
      setUser(null);
      setCodes([]);
      setSessionEnded(true);
    };
    globalThis.addEventListener?.(SESSION_ENDED_EVENT, ended);
    return () => globalThis.removeEventListener?.(SESSION_ENDED_EVENT, ended);
  }, []);

  // Fetch the latest tags from the API. Called on app start and again every time My tags opens.
  // If the call fails, the error popup appears (with Try again) and the list stays as it was.
  const refreshTags = useCallback(
    () => getTagsApi().then(({ tags }) => setCodes(tags)).catch((err) => showError(err, { onRetry: () => refreshTags() })),
    [showError],
  );

  // First load. If it fails the app still opens, with an empty list.
  useEffect(() => {
    let live = true;
    refreshTags().finally(() => live && setReady(true));
    return () => { live = false; };
  }, [refreshTags]);

  useEffect(() => {
    user ? sessionStorage.setItem('rv-user', JSON.stringify(user)) : sessionStorage.removeItem('rv-user');
  }, [user]);

  // Background refresh (owner alerts): no popup when it fails, the next try may work.
  const pollTags = useCallback(() => getTagsApi().then(({ tags }) => { setCodes(tags); return tags; }).catch(() => null), []);

  const update = (code, fn) => setCodes((all) => all.map((c) => (c.code === code ? { ...c, ...fn(c) } : c)));

  const value = {
    user,
    justLoggedOut,
    sessionEnded,
    codes,
    myTags: codes.filter((c) => user && c.ownerId === user.id),
    refreshTags,
    pollTags,
    find: (code) => codes.find((c) => c.code === normalize(code)),
    clearLoggedOut,
    // Log in. Throws an ApiError (INVALID_PASSWORD, NETWORK_ERROR, …) that the page shows in the popup.
    async login(credentials) {
      const { user: safe } = await loginApi(credentials);
      setUser(safe);
      setJustLoggedOut(false);
      setSessionEnded(false);
      await refreshTags(); // the server only sends a person their own tags, so load them now that we know who this is
      return safe;
    },
    // Creates the account and logs the new user straight in. Throws an ApiError on failure.
    async register(data) {
      const { user: created } = await signupApi(data);
      setUser(created);
      setJustLoggedOut(false);
      await refreshTags();
      return created;
    },
    async logout() {
      // The server must end the session first. If that fails we stay logged in and throw, so the user is told
      // (never "looks logged out but the session is still alive"). The one exception: 401 means the session
      // is already invalid on the server, so there is nothing left to end.
      try {
        await logoutApi();
      } catch (err) {
        if (err.status !== 401) throw new ApiError('LOGOUT_FAILED', err.status);
      }
      setUser(null);
      setCodes([]); // the next visitor on this browser must not see this person's tags
      setJustLoggedOut(true);
    },
    // Asks the API to link the tag, then shows it in "My tags". Throws the API's message on failure.
    async activate(code, item) {
      const { tag } = await activateTagApi(code, item, user.id);
      update(code, () => tag);
    },
    // Edit the item a tag protects (reuse the tag for something else). Throws an ApiError on failure.
    async updateTag(code, item) {
      const { tag } = await updateTagApi(code, item, user.id);
      update(code, () => tag);
    },
    // Shows the event right away and saves it through the API in the background.
    addEvent(code, event) {
      const full = { at: new Date().toISOString(), ...event };
      update(code, (c) => ({ events: [full, ...c.events] }));
      addTagEventApi(code, full).catch(() => {});
    },
    // Admin: lines = [{ size, qty }]. Returns the new (inactive) tags. Throws an ApiError on failure.
    async generate(lines) {
      const { tags } = await generateTagsApi(lines, user.id);
      setCodes((all) => [...[...tags].reverse(), ...all]);
      return tags;
    },
    // Admin "Activate". Returns the tags as they are now.
    async markReady(list) {
      const { tags } = await markReadyApi(list, user.id);
      tags.forEach((t) => update(t.code, () => t));
      return tags;
    },
    // Admin "Assign to Item". body = { assign: false } or { assign: true, item, context }.
    async assign(code, body) {
      const { tag } = await assignTagApi(code, body, user.id);
      update(code, () => tag);
      return tag;
    },
  };

  return <AppContext.Provider value={value}>{ready ? children : null}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
