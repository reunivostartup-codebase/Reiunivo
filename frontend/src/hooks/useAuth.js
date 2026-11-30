import { useApp } from '../context/AppContext';

// Auth-only slice of app state, for components that just need "who's logged in".
export default function useAuth() {
  const { user, justLoggedOut, clearLoggedOut, login, logout, register } = useApp();
  return { user, justLoggedOut, clearLoggedOut, login, logout, register, isAdmin: user?.role === 'admin' };
}
