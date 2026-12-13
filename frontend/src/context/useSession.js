import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../services/errors';
import { changePasswordApi, loginApi, logoutApi, meApi, saveProfileApi, signupApi } from '../services/apiCalls';
import { SESSION_ENDED_EVENT, SESSION_EXPIRED_EVENT } from '../services/invokeAPI';
import { useError } from '../components/common/ErrorDialog';

const STORAGE_KEY = 'rv-user';
// Kept in localStorage, so the login survives closing the browser or app, like the server's 8-hour cookie does.
// If the server has forgotten the login, the first call answers 401 and the "Session expired" popup follows.
const stored = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; } };

// Who is logged in (kept in localStorage, see above) and the login / sign-up / logout actions.
// onLogin reloads data for the new person; onLogout clears what the previous person could see.
export default function useSession({ onLogin, onLogout }) {
  const [user, setUser] = useState(stored);
  // True right after the user chose to log out, so guards send them home instead of to /login.
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  // True when the server ended the login (not the user): the login page explains it and returns them where they were.
  const [sessionEnded, setSessionEnded] = useState(false);
  // True while a login remembered on this device is checked with the server, at start-up. The app shows nothing
  // until then, so a login the server no longer knows goes straight to the login page instead of a popup.
  const [checking, setChecking] = useState(() => Boolean(stored()));
  const userRef = useRef(user);
  userRef.current = user;
  const clearLoggedOut = useCallback(() => setJustLoggedOut(false), []);
  const showError = useError();

  useEffect(() => {
    try {
      user ? localStorage.setItem(STORAGE_KEY, JSON.stringify(user)) : localStorage.removeItem(STORAGE_KEY);
    } catch { /* private mode: the login then lasts only while the page is open */ }
  }, [user]);

  // Any API call answered 401 (see invokeAPI): tell the logged-in user their session expired. The user stays until the
  // popup is closed; closing it logs them out and opens /login (ErrorProvider -> routes/endSession.js).
  // Several calls failing together still show one popup. Visitors who aren't logged in get no popup.
  useEffect(() => {
    const expired = () => { if (userRef.current) showError('SESSION_EXPIRED'); };
    globalThis.addEventListener?.(SESSION_EXPIRED_EVENT, expired);
    return () => globalThis.removeEventListener?.(SESSION_EXPIRED_EVENT, expired);
  }, [showError]);

  // The user was logged out after a lost session (routes/endSession.js): forget the user.
  useEffect(() => {
    const ended = () => {
      if (!userRef.current) return;
      setUser(null);
      onLogout();
      setSessionEnded(true);
    };
    globalThis.addEventListener?.(SESSION_ENDED_EVENT, ended);
    return () => globalThis.removeEventListener?.(SESSION_ENDED_EVENT, ended);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload who is logged in: the super admin may have changed their role or QR access since they logged in.
  // A failure changes nothing here (a 401 already shows the "Session expired" popup through SESSION_EXPIRED_EVENT).
  const refreshUser = useCallback(() => {
    const id = userRef.current?.id;
    if (!id) return Promise.resolve();
    return meApi(id).then(({ user: fresh }) => { if (userRef.current?.id === fresh.id) setUser(fresh); }).catch(() => {});
  }, []);

  // Start-up: is the remembered login still valid on the server? Yes: use the fresh details. A 401: forget it
  // quietly; protected pages then open the login page ("your session has ended"), public pages just carry on.
  // Anything else (offline, server waking up) keeps the user; a later call will tell.
  useEffect(() => {
    const id = userRef.current?.id;
    if (!id) return;
    meApi(id, { sessionCheck: false })
      .then(({ user: fresh }) => { if (userRef.current?.id === fresh.id) setUser(fresh); })
      .catch((err) => {
        if (err.status !== 401) return;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        setUser(null);
        onLogout();
        setSessionEnded(true);
      })
      .finally(() => setChecking(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Log in. Throws an ApiError (INVALID_PASSWORD, NETWORK_ERROR, …) that the page shows in the popup.
  const login = async (credentials) => {
    const { user: safe } = await loginApi(credentials);
    setUser(safe);
    setJustLoggedOut(false);
    setSessionEnded(false);
    await onLogin(); // the server only sends a person their own tags, so load them now that we know who this is
    return safe;
  };

  // Creates the account and logs the new user straight in. Throws an ApiError on failure.
  const register = async (data) => {
    const { user: created } = await signupApi(data);
    setUser(created);
    setJustLoggedOut(false);
    await onLogin();
    return created;
  };

  // Profile: saves name, email and mobile; the server sends back the user as saved. Throws an ApiError.
  const saveProfile = async (data) => setUser((await saveProfileApi(data, user.id)).user);
  const changePassword = (current, next) => changePasswordApi(current, next, user.id);

  // The server must end the session first. If that fails we stay logged in and throw, so the user is told
  // (never "looks logged out but the session is still alive"). The one exception: 401 means the session
  // is already invalid on the server, so there is nothing left to end.
  const logout = async () => {
    try {
      await logoutApi();
    } catch (err) {
      if (err.status !== 401) throw new ApiError('LOGOUT_FAILED', err.status);
    }
    setUser(null);
    onLogout();
    setJustLoggedOut(true);
  };

  return { user, checking, justLoggedOut, sessionEnded, clearLoggedOut, refreshUser, login, register, logout, saveProfile, changePassword };
}
