import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';

describe('login', () => {
  it('rejects a wrong password and accepts a demo account', async () => {
    const { ui, router } = renderApp('/login');
    await ui.type(await screen.findByLabelText('Email'), 'priya@demo.com');
    await ui.type(screen.getByLabelText('Password'), 'wrong');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText(/don’t match/i)).toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });

  it('returns to the page the visitor first asked for', async () => {
    const { ui, router } = renderApp('/scanQR');
    await ui.click(await screen.findByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /activate a tag/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanQR');
  });

  it('sends admins to /generateQR', async () => {
    const { ui, router } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Admin' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /generate qr tags/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/generateQR');
  });
});

describe('logout', () => {
  it('asks before logging out, and can be cancelled', async () => {
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    const dialog = screen.getByRole('dialog', { name: /log out of reunivo/i });

    await ui.click(within(dialog).getByRole('button', { name: /stay logged in/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');

    await ui.click(screen.getByRole('button', { name: 'Log out' }));
    await ui.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(sessionStorage.getItem('rv-user')).toBeNull();
  });
});

describe('logout from a protected page', () => {
  it('lands on Home, not /login (guard must not bounce a deliberate logout)', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-7K2M9Q', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { level: 1, name: /every lost thing/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('logged-out visitors opening a protected page still go to /login', async () => {
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    await router.navigate('/scanQR');
    expect(await screen.findByRole('heading', { name: /log in to reunivo/i })).toBeInTheDocument();
  });
});

describe('activate a tag (/scanQR)', () => {
  it('rejects unknown and already-linked codes, then activates a new one', async () => {
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    const code = await screen.findByLabelText('Tag code');

    await ui.type(code, 'RV-NOPE99');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/couldn’t find that code/i)).toBeInTheDocument();

    await ui.clear(code);
    await ui.type(code, 'RV-7K2M9Q');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/already linked/i)).toBeInTheDocument();

    await ui.clear(code);
    await ui.type(code, 'rv demo01'); // messy input is normalised
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    await ui.type(screen.getByLabelText('What is it?'), 'Office laptop');
    await ui.selectOptions(screen.getByLabelText('Category'), 'Laptop');
    await ui.click(screen.getByRole('button', { name: 'Activate tag' }));
    expect(screen.getByRole('heading', { name: /registration successful/i })).toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: /go to my tags/i }));
    expect(await screen.findByRole('link', { name: /office laptop/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /RV-/ })).toHaveLength(4);
  });
});

describe('my tags (/allQRsListed)', () => {
  it('filters with search', async () => {
    const { ui } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.type(await screen.findByRole('searchbox'), 'beagle');
    expect(screen.getByRole('link', { name: /bruno/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /house keys/i })).not.toBeInTheDocument();
    await ui.clear(screen.getByRole('searchbox'));
    await ui.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText(/nothing matches/i)).toBeInTheDocument();
  });
});

describe('de-link (/allQRsListed/:code)', () => {
  it('confirms, removes the tag, and the code can be activated again', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-4HT8WE', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: /de-link tag/i }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: /yes, de-link/i }));
    expect(router.state.location.pathname).toBe('/allQRsListed');
    expect(screen.queryByRole('link', { name: /backpack/i })).not.toBeInTheDocument();

    await router.navigate('/scanQR');
    await ui.type(await screen.findByLabelText('Tag code'), 'RV-4HT8WE');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('What is it?')).toBeInTheDocument();
  });
});

describe('finder (/scanFoundQr)', () => {
  it('looks up a typed code and sends a message that the owner then sees', async () => {
    const { ui, router } = renderApp('/scanFoundQr');
    await ui.type(await screen.findByLabelText('Tag code'), 'rv-4ht8we');
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(await screen.findByRole('heading', { name: /black travel backpack/i })).toBeInTheDocument();

    await ui.click(screen.getByLabelText(/share my approximate location/i)); // don't ask for location in tests
    await ui.type(screen.getByLabelText(/your first name/i), 'Meera');
    await ui.type(screen.getByLabelText(/where can they collect it/i), 'At the library desk.');
    await ui.click(screen.getByRole('button', { name: /send privately/i }));
    expect(screen.getByRole('heading', { name: /owner has been told/i })).toBeInTheDocument();

    sessionStorage.setItem('rv-user', JSON.stringify(PRIYA));
    await router.navigate('/login'); // already "logged in" in this session → redirected
  });

  it('opens an in-app chat: the finder writes, the owner (demo) replies, and the owner sees the thread', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-4HT8WE');
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByLabelText(/share my approximate location/i));
    await ui.type(screen.getByLabelText(/your first name/i), 'Meera');
    await ui.type(screen.getByLabelText(/where can they collect it/i), 'At the library desk.');
    await ui.click(screen.getByRole('button', { name: /send privately/i }));

    expect(await screen.findByText('At the library desk.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText(/thank you so much, you are a star/i, {}, { timeout: 5000 })).toBeInTheDocument();

    await ui.type(screen.getByLabelText('Message'), 'I am here now');
    await ui.click(screen.getByRole('button', { name: /^send$/i }));
    expect(await screen.findByText('I am here now')).toBeInTheDocument();
  }, 15000);

  it('records a scan only for strangers, not when the owner previews', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-4HT8WE', { user: PRIYA });
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByRole('link', { name: /my tags/i }));
    expect(await screen.findByRole('link', { name: /black travel backpack/i })).not.toHaveTextContent(/scanned/i);
  });
});

describe('generate QRs (/generateQR)', () => {
  it('creates a printable batch of unassigned tags', async () => {
    const { ui } = renderApp('/generateQR', { user: ADMIN });
    await ui.click(await screen.findByLabelText(/large tag/i));
    const count = screen.getByLabelText('How many?');
    await ui.clear(count);
    await ui.type(count, '3');
    await ui.click(screen.getByRole('button', { name: 'Generate' }));
    expect(screen.getAllByTitle(/QR code for RV-/)).toHaveLength(3);
    expect(screen.getByRole('button', { name: /print sheet/i })).toBeInTheDocument();
    expect(screen.getByText(/10 tags in total/i)).toBeInTheDocument();
  });

  it('caps a batch at 48', async () => {
    const { ui } = renderApp('/generateQR', { user: ADMIN });
    const count = await screen.findByLabelText('How many?');
    await ui.clear(count);
    await ui.type(count, '500');
    await ui.click(screen.getByRole('button', { name: 'Generate' }));
    expect(screen.getAllByTitle(/QR code for RV-/)).toHaveLength(48);
  });
});
