import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PRIYA, renderApp } from '../test/renderApp';

// A phone that can get pushes: alerts start undecided, and turning them on works.
const phone = vi.hoisted(() => ({ state: 'ask' }));
vi.mock('./pushClient', () => ({
  pushState: async () => phone.state,
  relinkPush: async () => {},
  enablePush: async () => { phone.state = 'on'; return 'on'; },
  registerAlertsWorker: () => {},
}));

describe('scan alerts while activating a tag', () => {
  it('asks the owner to turn alerts on before the tag can be activated', async () => {
    phone.state = 'ask';
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    await ui.type(await screen.findByLabelText('Tag code'), '000000005');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    await ui.type(await screen.findByLabelText('What is it?'), 'Gym bag');

    expect(await screen.findByText(/the moment someone scans or messages/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activate tag' })).toBeDisabled();

    await ui.click(screen.getByRole('button', { name: 'Turn on scan alerts' }));
    expect(await screen.findByText(/scan alerts are on/i)).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Activate tag' }));
    expect(await screen.findByRole('heading', { name: 'Registration successful' })).toBeInTheDocument();
  });

  it('keeps Activate off when this phone has blocked notifications, and says how to fix it', async () => {
    phone.state = 'denied';
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    await ui.type(await screen.findByLabelText('Tag code'), '000000006');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/notifications are blocked/i)).toBeInTheDocument();
    expect(screen.getByText(/required to activate a tag/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activate tag' })).toBeDisabled();
  });

  it('keeps Activate off when this browser cannot get notifications at all', async () => {
    phone.state = 'unsupported';
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    await ui.type(await screen.findByLabelText('Tag code'), '000000007');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/required to activate a tag/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activate tag' })).toBeDisabled();
  });
});
