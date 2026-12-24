import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import RouteError from '../routes/RouteError';
import { isStaleBuildError, reloadForNewVersion, reloadOnStaleBuild } from './staleBuild';

const fakeWindow = () => {
  const store = {};
  const listeners = {};
  return {
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    location: { reload: vi.fn() },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    fire: (type) => { const event = { preventDefault: vi.fn() }; listeners[type](event); return event; },
  };
};

describe('a tab running the app from before a deploy', () => {
  afterEach(() => vi.restoreAllMocks());

  it('recognises the browsers\' "old file is gone" errors, and nothing else', () => {
    expect(isStaleBuildError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/ScanQR-9FK0ECYn.js'))).toBe(true);
    expect(isStaleBuildError(new TypeError('Importing a module script failed.'))).toBe(true); // Safari
    expect(isStaleBuildError(new TypeError('error loading dynamically imported module'))).toBe(true); // Firefox
    expect(isStaleBuildError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isStaleBuildError(undefined)).toBe(false);
  });

  it('reloads once, and not again straight away (no reload loop during an outage)', () => {
    const win = fakeWindow();
    expect(reloadForNewVersion(win)).toBe(true);
    expect(reloadForNewVersion(win)).toBe(false);
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });

  it('reloads on Vite\'s preload error instead of letting the page crash', () => {
    const win = fakeWindow();
    reloadOnStaleBuild(win);
    expect(win.fire('vite:preloadError').preventDefault).toHaveBeenCalled();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });

  it('shows a friendly page instead of the developer error screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => { throw new Error('boom'); };
    const router = createMemoryRouter([{ path: '/', element: <Broken />, errorElement: <RouteError /> }]);
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument();
    expect(screen.queryByText(/hey developer/i)).not.toBeInTheDocument();
  });
});
