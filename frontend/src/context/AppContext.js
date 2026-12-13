import { createContext, useContext } from 'react';
import { useError } from '../components/common/ErrorDialog';
import { normalize } from '../utils/qr';
import useTagList from './useTagList';
import useSession from './useSession';
import { createTagActions } from './tagActions';

// In-memory app state. Everything resets on reload except the logged-in user (kept on this device, see useSession).
const AppContext = createContext(null);

// Provides who is logged in, their tags and every action on them. Renders nothing until the tags first load and a
// remembered login has been checked with the server.
export function AppProvider({ children }) {
  const showError = useError();
  const { codes, setCodes, ready, refreshTags, pollTags, update } = useTagList(showError);
  // On logout the next visitor on this browser must not see this person's tags.
  const session = useSession({ onLogin: refreshTags, onLogout: () => setCodes([]) });
  const { user } = session;

  const value = {
    ...session,
    codes,
    myTags: codes.filter((c) => user && c.ownerId === user.id),
    refreshTags,
    pollTags,
    find: (code) => codes.find((c) => c.code === normalize(code)),
    ...createTagActions({ userId: user?.id, update, setCodes }),
  };

  return <AppContext.Provider value={value}>{ready && !session.checking ? children : null}</AppContext.Provider>;
}

// The app state from the nearest AppProvider.
export const useApp = () => useContext(AppContext);
