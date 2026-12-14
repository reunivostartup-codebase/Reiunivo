import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ErrorProvider, ToastProvider } from '../components/common';
import { AppProvider } from '../context/AppContext';
import { routes } from '../routes';
import { createEndSession } from '../routes/endSession';

// Renders the real app (real routes, providers and mock data) starting at `path`.
export function renderApp(path = '/', { user } = {}) {
  if (user) localStorage.setItem('rv-user', JSON.stringify(user));
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(
    <ErrorProvider onSessionEnded={createEndSession(router)}>
      <AppProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AppProvider>
    </ErrorProvider>,
  );
  return { ...utils, router, ui: userEvent.setup() };
}

export const PRIYA = { id: 'u1', name: 'Priya Sharma', email: 'priya@demo.com', role: 'user' };
export const ADMIN = { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', mobile: '9876500002', role: 'admin', isAdmin: true, superAdmin: true, canGenerate: true };
