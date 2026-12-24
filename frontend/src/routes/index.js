import { lazy } from 'react';
import Layout from '../components/layout/Layout';
import { Navigate } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import QrRedirect from './QrRedirect';
import ProtectedRoute from './ProtectedRoute';
import RouteError from './RouteError';
import AllQRsListed from '../pages/AllQRsListed';
import Login from '../pages/Login';
import Messages from '../pages/Messages';
import NotFound from '../pages/NotFound';
import SignUp from '../pages/SignUp';
import ScanFoundQr from '../pages/ScanFoundQr';
const ScanQR = lazy(() => import('../pages/ScanQR'));
import TagDetail from '../pages/TagDetail';
import ShortLink from '../pages/ShortLink';
import Profile from '../pages/Profile';
// Big pages most visitors never open load on demand: the admin studio and the camera scanner.
const Studio = lazy(() => import('../pages/studio/Studio'));

// Every route in one place. Add a page: create it in pages/ and add a line here.
// Any logged-in person (admins use the same pages as users). Admin pages need the admin role.
const user = (el) => <ProtectedRoute>{el}</ProtectedRoute>;
const admin = (el) => <ProtectedRoute role="admin">{el}</ProtectedRoute>;

export const routes = [
  {
    element: <Layout />,
    errorElement: <RouteError />, // e.g. a tab still running the app from before an update: reloads it
    children: [
      // The site root has no page of its own: a scanned QR (/?qrId=…) opens the finder page, anything else goes to
      // /login (which sends a logged-in person on to their home). The Cloudflare worker already redirects / at the edge.
      { path: ROUTES.HOME, element: <QrRedirect><Navigate to={ROUTES.LOGIN} replace /></QrRedirect> },
      { path: ROUTES.SCAN_FOUND, element: <QrRedirect><ScanFoundQr /></QrRedirect> },
      { path: `${ROUTES.SCAN_FOUND}/:code`, element: <ScanFoundQr /> },
      { path: ROUTES.LOGIN, element: <Login /> },
      { path: ROUTES.SIGNUP, element: <SignUp /> },
      { path: ROUTES.SCAN_QR, element: user(<ScanQR />) },
      { path: ROUTES.MY_TAGS, element: user(<AllQRsListed />) },
      { path: `${ROUTES.MY_TAGS}/:code`, element: user(<TagDetail />) },
      { path: ROUTES.MESSAGES, element: user(<Messages />) },
      { path: ROUTES.PROFILE, element: user(<Profile />) },
      { path: `${ROUTES.SHORT}/:short`, element: <ShortLink /> },
      { path: ROUTES.GENERATE, element: admin(<Studio />) },
      { path: '*', element: <NotFound /> },
    ],
  },
];
