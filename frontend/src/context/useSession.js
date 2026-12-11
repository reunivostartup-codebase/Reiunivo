import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../services/errors';
import { loginApi, logoutApi, meApi, signupApi } from '../services/apiCalls';
import { SESSION_ENDED_EVENT } from '../services/invokeAPI';

const STORAGE_KEY = 'rv-user';
const stored = () => JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');

// Who is logged in (kept in sessionStorage for this tab) and the login / sign-up / logout actions.
// onLogin reloads data for the new person; onLogout clears what the previous person could see.
export default function useSession({ onLogin, onLogout }) {
  const [user, setUser] = useState(stored);
  // True right after the user chose to log out, so guards send them home instead of to /login.
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  // True when the server ended the login (not the user): the login page explains it and returns them where they were.
  const [sessionEnded, setSessionEnded] = useState(false);
  const userRef = useRef(user);
  userRef.current = user;
  const clearLoggedOut = useCallback(() => setJustLoggedOut(false), []);

  useEffect(() => {
    user ? sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user)) : sessionStorage.removeItem(STORAGE_KEY);
  }, [user]);

  // The API said the login is gone (see invokeAPI): forget the user.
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
  // A failure changes nothing (a 401 already logs them out through SESSION_ENDED_EVENT).
  const refreshUser = useCallback(() => {
    const id = userRef.current?.id;
    if (!id) return Promise.resolve();
    return meApi(id).then(({ user: fresh }) => { if (userRef.current?.id === fresh.id) setUser(fresh); }).catch(() => {});
  }, []);
  useEffect(() => { refreshUser(); }, [refreshUser]);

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

  return { user, justLoggedOut, sessionEnded, clearLoggedOut, refreshUser, login, register, logout };
}
