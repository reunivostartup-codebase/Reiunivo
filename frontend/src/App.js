import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ErrorProvider, ToastProvider } from './components/common';
import { AppProvider } from './context/AppContext';
import { routes } from './routes';

const router = createBrowserRouter(routes);

// The root component: global providers + the router. Pages live in src/pages, routes in src/routes.
export default function App() {
  return (
    <ErrorProvider>
      <AppProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AppProvider>
    </ErrorProvider>
  );
}
