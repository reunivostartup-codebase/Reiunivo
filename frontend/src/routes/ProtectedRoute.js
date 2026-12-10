import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES, homeFor } from '../constants/routes';
import useAuth from '../hooks/useAuth';

// Guards a route. Not logged in → /login (then back here); just logged out → home. Wrong role → their home page.
export default function ProtectedRoute({ role, children }) {
  const { user, justLoggedOut, sessionEnded } = useAuth();
  const location = useLocation();
  // Logging out sends you home; anyone else who isn't logged in goes to /login.
  if (!user) {
    return justLoggedOut
      ? <Navigate to={ROUTES.HOME} replace />
      : <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname + location.search, sessionEnded }} />;
  }
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}
