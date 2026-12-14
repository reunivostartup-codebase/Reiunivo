import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES, homeFor } from '../constants/routes';
import useAuth from '../hooks/useAuth';

// Guards a route. Not logged in → /login (then back here). Just logged out → /login, without coming back here.
// Wrong role → their home page. Admin pages need isAdmin: true from the backend.
export default function ProtectedRoute({ role, children }) {
  const { user, justLoggedOut, sessionEnded } = useAuth();
  const location = useLocation();
  if (!user) {
    return justLoggedOut
      ? <Navigate to={ROUTES.LOGIN} replace />
      : <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname + location.search, sessionEnded }} />;
  }
  if (role === 'admin' && !user.isAdmin) return <Navigate to={homeFor(user)} replace />;
  return children;
}
