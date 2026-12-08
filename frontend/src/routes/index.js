import Layout from '../components/layout/Layout';
import { ROUTES } from '../constants/routes';
import QrRedirect from './QrRedirect';
import ProtectedRoute from './ProtectedRoute';
import AllQRsListed from '../pages/AllQRsListed';
import Home from '../pages/Home';
import Login from '../pages/Login';
import NotFound from '../pages/NotFound';
import SignUp from '../pages/SignUp';
import ScanFoundQr from '../pages/ScanFoundQr';
import ScanQR from '../pages/ScanQR';
import TagDetail from '../pages/TagDetail';
import ShortLink from '../pages/ShortLink';
import Studio from '../pages/studio/Studio';

// Every route in one place. Add a page: create it in pages/ and add a line here.
const user = (el) => <ProtectedRoute role="user">{el}</ProtectedRoute>;
const admin = (el) => <ProtectedRoute role="admin">{el}</ProtectedRoute>;

export const routes = [
  {
    element: <Layout />,
    children: [
      { path: ROUTES.HOME, element: <QrRedirect><Home /></QrRedirect> },
      { path: ROUTES.SCAN_FOUND, element: <QrRedirect><ScanFoundQr /></QrRedirect> },
      { path: `${ROUTES.SCAN_FOUND}/:code`, element: <ScanFoundQr /> },
      { path: ROUTES.LOGIN, element: <Login /> },
      { path: ROUTES.SIGNUP, element: <SignUp /> },
      { path: ROUTES.SCAN_QR, element: user(<ScanQR />) },
      { path: ROUTES.MY_TAGS, element: user(<AllQRsListed />) },
      { path: `${ROUTES.MY_TAGS}/:code`, element: user(<TagDetail />) },
      { path: `${ROUTES.SHORT}/:short`, element: <ShortLink /> },
      { path: ROUTES.GENERATE, element: admin(<Studio />) },
      { path: '*', element: <NotFound /> },
    ],
  },
];
