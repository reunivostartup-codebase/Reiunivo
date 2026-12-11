import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ErrorProvider, ToastProvider } from './components/common';
import { AppProvider } from './context/AppContext';
import { routes } from './routes';
import { createEndSession } from './routes/endSession';
import IntroSplash from './components/layout/IntroSplash';

const router = createBrowserRouter(routes);
const endSession = createEndSession(router);

// The root component: global providers + the router. Pages live in src/pages, routes in src/routes.
// A login-error popup, once closed, logs the user out and opens /login (routes/endSession.js).
export default function App() {
  return (
    <ErrorProvider onSessionEnded={endSession}>
      <AppProvider>
        <ToastProvider>
          <RouterProvider router={router} />
          <IntroSplash />
        </ToastProvider>
      </AppProvider>
    </ErrorProvider>
  );
}
