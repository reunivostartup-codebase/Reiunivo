import { useApp } from '../context/AppContext';

// Auth-only slice of app state, for components that just need "who's logged in".
export default function useAuth() {
  const { user, justLoggedOut, sessionEnded, clearLoggedOut, login, logout, register, saveProfile, changePassword } = useApp();
  return { user, justLoggedOut, sessionEnded, clearLoggedOut, login, logout, register, saveProfile, changePassword, isAdmin: user?.role === 'admin', isSuperAdmin: Boolean(user?.superAdmin) };
}
