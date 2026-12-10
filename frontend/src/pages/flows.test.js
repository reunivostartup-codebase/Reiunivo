import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/node';
import tagData from '../__mock__/tags.json';
import { generateTagsApi, getTagsApi } from '../services/apiCalls';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';

const popup = () => screen.findByRole('alertdialog');
const closePopup = (ui) => ui.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Close' }));

describe('show / hide password', () => {
  it('toggles what you typed with the eye button, on login and sign-up', async () => {
    const { ui } = renderApp('/login');
    const input = await screen.findByLabelText('Password');
    await ui.type(input, 'secret1');
    expect(input).toHaveAttribute('type', 'password');

    await ui.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('secret1');

    await ui.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('sign-up has an eye on both password fields, toggled independently', async () => {
    const { ui } = renderApp('/signup');
    await screen.findByLabelText('Confirm password');
    const [first, second] = screen.getAllByRole('button', { name: 'Show password' });
    await ui.click(first);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('type', 'password');
    expect(second).toBeInTheDocument();
  });
});

describe('login', () => {
  it('shows an error when the API rejects the login, then accepts a demo account', async () => {
    server.use(http.post('/api/login', () => HttpResponse.json({ code: 'INVALID_PASSWORD' }, { status: 401 }), { once: true }));
    const { ui, router } = renderApp('/login');
    await ui.type(await screen.findByLabelText('Email'), 'priya@demo.com');
    await ui.type(screen.getByLabelText('Password'), 'wrong');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    const dialog = await popup(); // the popup shows the wording from error.json for INVALID_PASSWORD
    expect(dialog).toHaveTextContent("That password isn't right");
    expect(dialog).not.toHaveTextContent('INVALID_PASSWORD'); // the code itself is never shown
    await closePopup(ui);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });

  it('blocks an invalid email before calling the API', async () => {
    const { ui } = renderApp('/login');
    await ui.type(await screen.findByLabelText('Email'), 'wedfewdf');
    await ui.type(screen.getByLabelText('Password'), 'x');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
  });

  it('logs in with a mobile number', async () => {
    const { ui, router } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Mobile number' }));
    await ui.type(screen.getByLabelText('Mobile number'), '98a-76+5'); // letters and symbols are not accepted
    expect(screen.getByLabelText('Mobile number')).toHaveValue('98765');
    await ui.type(screen.getByLabelText('Password'), 'x');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText(/10-digit mobile/i)).toBeInTheDocument();

    await ui.type(screen.getByLabelText('Mobile number'), '43210');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });

  it('shows one generic message for a wrong account or password (INVALID_CREDENTIALS)', async () => {
    server.use(http.post('/api/login', () => HttpResponse.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 })));
    const { ui } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await popup()).toHaveTextContent('Incorrect email, mobile number or password');
  });

  it('says "can\'t reach" (not "wrong password") when the request never reaches the server', async () => {
    server.use(http.post('/api/login', () => HttpResponse.error()));
    const { ui } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    const dialog = await popup();
    expect(dialog).toHaveTextContent("can't reach Reunivo");
    expect(dialog).not.toHaveTextContent(/password/i);
  });

  it('shows the generic error for an unexpected server failure', async () => {
    server.use(http.post('/api/login', () => HttpResponse.json({}, { status: 500 })));
    const { ui } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await popup()).toHaveTextContent('Something went wrong');
  });

  it('returns to the page the visitor first asked for', async () => {
    const { ui, router } = renderApp('/scanQR');
    await ui.click(await screen.findByRole('button', { name: 'Priya (user)' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /activate a tag/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanQR');
  });

  it('sends admins to /generateQR', async () => {
    server.use(http.post('/api/login', () => HttpResponse.json({ user: { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', role: 'admin' } })));
    const { ui, router } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Admin' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /from blank tag to printed sheet/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/generateQR');
  });
});

describe('sign up', () => {
  const fill = async (ui, v) => {
    await ui.type(await screen.findByLabelText('Full name'), v.name);
    await ui.type(screen.getByLabelText('Email'), v.email);
    await ui.type(screen.getByLabelText('Mobile number'), v.mobile);
    await ui.type(screen.getByLabelText('Password'), v.password);
    await ui.type(screen.getByLabelText('Confirm password'), v.confirm ?? v.password);
    await ui.click(screen.getByRole('button', { name: 'Create account' }));
  };
  const ok = { name: 'Asha', email: 'asha@example.com', mobile: '9876512345', password: 'secret1' };

  it('creates an account and logs the new user in', async () => {
    const { ui, router } = renderApp('/signup');
    await fill(ui, ok);
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });

  it('shows a message for every invalid field and sends nothing', async () => {
    const { ui } = renderApp('/signup');
    await fill(ui, { name: ' ', email: 'bad', mobile: '123', password: 'abc', confirm: 'xyz' });
    expect(screen.getByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/10-digit mobile/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 6/i)).toBeInTheDocument();
    expect(screen.getByText(/do not match/i)).toBeInTheDocument();
  });

  it('rejects an email that is already registered', async () => {
    const { ui } = renderApp('/signup');
    await fill(ui, { ...ok, email: 'priya@demo.com' });
    expect(await popup()).toHaveTextContent(/email is already registered/i);
  });

  it('rejects a mobile number that is already registered', async () => {
    const { ui } = renderApp('/signup');
    await fill(ui, { ...ok, mobile: '9876543210' });
    expect(await popup()).toHaveTextContent(/mobile number is already registered/i);
  });
});

describe('logout API failure', () => {
  it('keeps you logged in, tells you in the popup, and logs out when you try again', async () => {
    server.use(http.post('/api/logout', () => HttpResponse.json({}, { status: 500 }), { once: true }));
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));

    const dialog = await popup();
    expect(dialog).toHaveTextContent(/couldn't end your session safely/i);
    expect(sessionStorage.getItem('rv-user')).not.toBeNull(); // still logged in
    expect(router.state.location.pathname).toBe('/allQRsListed');

    await ui.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(sessionStorage.getItem('rv-user')).toBeNull();
    expect(router.state.location.pathname).toBe('/');
  });

  it('logs out locally when the server says the session is already gone (401)', async () => {
    server.use(http.post('/api/logout', () => HttpResponse.json({}, { status: 401 })));
    const { ui } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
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
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument(); // logout API has finished
    expect(router.state.location.pathname).toBe('/');
    expect(sessionStorage.getItem('rv-user')).toBeNull();
  });
});

describe('logout from a protected page', () => {
  it('lands on Home, not /login (guard must not bounce a deliberate logout)', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-000000001', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { level: 1, name: /every lost thing/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('logged-out visitors opening a protected page still go to /login', async () => {
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    await screen.findByRole('link', { name: 'Log in' }); // wait for the logout API to finish
    await router.navigate('/scanQR');
    expect(await screen.findByRole('heading', { name: /log in to reunivo/i })).toBeInTheDocument();
  });
});

describe('activate a tag (/scanQR)', () => {
  it('rejects unknown and already-linked codes, then activates a new one', async () => {
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    const code = await screen.findByLabelText('Tag code');

    await ui.type(code, '123'); // too short to be a real id
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/7 characters/i)).toBeInTheDocument(); // checked on the page, no popup needed

    await ui.clear(code);
    await ui.type(code, 'RV-000000001');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await popup()).toHaveTextContent(/already linked to an item/i);
    await closePopup(ui);

    await ui.clear(code);
    await ui.type(code, 'RV 000000005'); // letters and spaces are dropped
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    await ui.type(await screen.findByLabelText('What is it?'), 'Office laptop');
    await ui.selectOptions(screen.getByLabelText('Category'), 'Laptops');
    await ui.click(screen.getByRole('button', { name: 'Activate tag' }));
    expect(await screen.findByRole('heading', { name: /registration successful/i })).toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: /go to my tags/i }));
    expect(await screen.findByRole('link', { name: /office laptop/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /RV-/ })).toHaveLength(4);
  });
});

describe('my tags (/allQRsListed)', () => {
  it('fetches fresh data from the API every time the page is opened', async () => {
    const { router } = renderApp('/allQRsListed', { user: PRIYA });
    expect(await screen.findByRole('link', { name: /house keys/i })).toBeInTheDocument();

    // The server now has a new tag for Priya. Leave the page and come back.
    const fresh = { code: 'RV-000000099', size: 'small', status: 'active', ownerId: 'u1', item: { name: 'Fresh from API', category: 'Bag', note: '' }, events: [] };
    server.use(http.get('/api/tags', () => HttpResponse.json({ tags: [fresh] })));
    await router.navigate('/scanQR');
    await router.navigate('/allQRsListed');
    expect(await screen.findByRole('link', { name: /fresh from api/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /house keys/i })).not.toBeInTheDocument();
  });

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

describe('edit a tag (/allQRsListed/:code)', () => {
  const openEditor = async (ui) => {
    await ui.click(await screen.findByRole('button', { name: /rename or edit item/i }));
    return screen.getByRole('dialog', { name: /rename or edit item/i });
  };

  it('there is no de-link option any more', async () => {
    renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    await screen.findByRole('button', { name: /rename or edit item/i });
    expect(screen.queryByRole('button', { name: /de-link/i })).not.toBeInTheDocument();
  });

  it('reuses the tag for another item through the update API, and My tags shows it after a re-fetch', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    const dialog = await openEditor(ui);
    expect(within(dialog).getByLabelText('What is it?')).toHaveValue('Black travel backpack'); // starts with the current item

    await ui.clear(within(dialog).getByLabelText('What is it?'));
    await ui.type(within(dialog).getByLabelText('What is it?'), 'Gym bag');
    await ui.selectOptions(within(dialog).getByLabelText('Category'), 'Backpacks');
    await ui.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('heading', { name: 'Gym bag' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /rename or edit item/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/black travel backpack/i)).not.toBeInTheDocument();

    await router.navigate('/allQRsListed'); // My tags fetches fresh data from the server
    expect(await screen.findByRole('link', { name: /gym bag/i })).toBeInTheDocument();
  });

  it('asks for an item name, and Cancel changes nothing', async () => {
    const { ui } = renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    let dialog = await openEditor(ui);
    await ui.clear(within(dialog).getByLabelText('What is it?'));
    await ui.click(within(dialog).getByRole('button', { name: /save changes/i }));
    expect(within(dialog).getByText(/give the item a name/i)).toBeInTheDocument();

    await ui.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: /rename or edit item/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Black travel backpack' })).toBeInTheDocument();
    dialog = await openEditor(ui); // reopening starts from the saved item again
    expect(within(dialog).getByLabelText('What is it?')).toHaveValue('Black travel backpack');
  });

  it('shows the error popup when the update fails, and keeps the old item', async () => {
    server.use(http.post('/api/tags/:code/update', () => HttpResponse.json({ code: 'FORBIDDEN' }, { status: 403 })));
    const { ui } = renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    const dialog = await openEditor(ui);
    await ui.type(within(dialog).getByLabelText('What is it?'), ' 2');
    await ui.click(within(dialog).getByRole('button', { name: /save changes/i }));
    expect(await popup()).toHaveTextContent(/don't have permission/i);
    expect(screen.getByRole('heading', { name: 'Black travel backpack' })).toBeInTheDocument();
  });
});


const shortOf = async (code) => (await getTagsApi()).tags.find((t) => t.code === code).shortCode;
// A tag page saves a scan in the background. Wait for it so it can't spill into the next test.
const scanSaved = (code = 'RV-000000002') => vi.waitFor(async () => {
  expect((await getTagsApi()).tags.find((t) => t.code === code).events.some((e) => e.type === 'scan')).toBe(true);
});

describe('finder (/scanFoundQr)', () => {
  it('offers camera scanning, and falls back to typing when no camera is available', async () => {
    const { ui } = renderApp('/scanFoundQr');
    await ui.click(await screen.findByRole('button', { name: /scan with camera/i }));
    expect(await popup()).toHaveTextContent(/type the code printed under the QR instead/i);
    expect(screen.getByLabelText('Tag code')).toBeInTheDocument();
  });

  it('accepts the printed 7-character code in any case, and rejects anything else', async () => {
    const short = await shortOf('RV-000000002');
    const { ui, router } = renderApp('/scanFoundQr');
    const input = await screen.findByLabelText('Tag code');
    await ui.type(input, '1234');
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(screen.getByText(/7 characters/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr');

    await ui.clear(input);
    await ui.type(input, short.toLowerCase());
    expect(input).toHaveValue(short);
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(await screen.findByRole('heading', { name: /black travel backpack/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-000000002');
    await scanSaved();
  });

  it('still accepts the 9 digits printed on older tags', async () => {
    const { ui, router } = renderApp('/scanFoundQr');
    await ui.type(await screen.findByLabelText('Tag code'), '123456789');
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-123456789');
  });

  it('welcomes the finder with a thank-you, then the owner starter messages appear one by one', async () => {
    renderApp('/scanFoundQr/RV-000000002');
    expect(await screen.findByRole('heading', { name: /thank you for being so kind/i })).toBeInTheDocument();
    expect(await screen.findByText(/thank you so much for scanning my tag/i)).toBeInTheDocument();
    expect(screen.queryByText(/could you tell me where you found it/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/could you tell me where you found it/i, {}, { timeout: 4000 })).toBeInTheDocument();
    await scanSaved();
  }, 10000);

  it('says an inactive tag is not switched on yet', async () => {
    server.use(http.get('/api/found/:code', () => HttpResponse.json({ tag: { code: 'RV-000000050', size: 'keychain-3', status: 'inactive' } })));
    renderApp('/scanFoundQr/RV-000000050');
    expect(await screen.findByRole('heading', { name: /isn't active yet/i })).toBeInTheDocument();
  });

  it('prefills a ready-made message the finder sends with one tap, with a typed place', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    const message = await screen.findByLabelText('Your message');
    expect(message.value).toMatch(/I found your Black travel backpack/);
    await ui.type(screen.getByLabelText(/your first name/i), 'Meera');
    await ui.type(screen.getByLabelText(/or type the place/i), 'Library desk');
    await ui.click(screen.getByRole('button', { name: /send to owner/i }));
    expect(screen.getByRole('heading', { name: /owner has been told/i })).toBeInTheDocument();
    await vi.waitFor(async () => {
      const events = (await getTagsApi()).tags.find((t) => t.code === 'RV-000000002').events;
      expect(events.find((e) => e.type === 'message')).toMatchObject({ finder: 'Meera', place: 'Library desk' });
    });
  });

  it('opens an in-app chat through the API: the finder writes and keeps chatting', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.click(await screen.findByRole('button', { name: /send to owner/i }));
    expect(await screen.findByText(/I found your Black travel backpack/, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText('Live')).toBeInTheDocument();

    await ui.type(screen.getByLabelText('Message'), 'I am here now');
    await ui.click(screen.getByRole('button', { name: /^send$/i }));
    expect(await screen.findByText('I am here now')).toBeInTheDocument();
  }, 15000);

  it('gets a reply from the mock API after the finder writes', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.click(await screen.findByRole('button', { name: /send to owner/i }));
    expect(await screen.findByText(/thank you so much, you are a star/i, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 15000);

  describe('location', () => {
    const at = { coords: { latitude: 28.613939, longitude: 77.209021 } };
    const capture = () => {
      const bodies = [];
      server.use(http.post('/api/sendlocation', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ ok: true }, { status: 201 }); }));
      return bodies;
    };

    it('is never asked for when a page opens', async () => {
      const getCurrentPosition = vi.fn();
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
      try {
        const { unmount } = renderApp('/scanFoundQr');
        await screen.findByLabelText('Tag code');
        unmount();
        renderApp('/scanFoundQr/RV-000000002');
        await screen.findByRole('heading', { name: /black travel backpack/i });
        await scanSaved();
        expect(getCurrentPosition).not.toHaveBeenCalled();
      } finally { vi.unstubAllGlobals(); }
    });

    it('is asked for only when the finder presses Share my location, and goes with the report', async () => {
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok) => ok(at) } });
      const bodies = capture();
      try {
        const { ui } = renderApp('/scanFoundQr/RV-000000002');
        await ui.click(await screen.findByRole('button', { name: /share my location/i }));
        expect(await screen.findByText(/location added: near 28.6139, 77.2090/i)).toBeInTheDocument();
        await vi.waitFor(() => expect(bodies).toEqual([{ code: 'RV-000000002', lat: 28.6139, lng: 77.209 }]));
        await ui.click(screen.getByRole('button', { name: /send to owner/i }));
        await vi.waitFor(async () => {
          const events = (await getTagsApi()).tags.find((t) => t.code === 'RV-000000002').events;
          expect(events.find((e) => e.type === 'message')).toMatchObject({ place: 'Near 28.6139, 77.2090' });
        });
      } finally { vi.unstubAllGlobals(); }
    });

    it('offers typing the place when the finder refuses, and sends no position', async () => {
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (_ok, no) => no({ code: 1 }) } });
      const bodies = capture();
      try {
        const { ui } = renderApp('/scanFoundQr/RV-000000002');
        await ui.click(await screen.findByRole('button', { name: /share my location/i }));
        expect(await screen.findByText(/type the place instead/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/or type the place/i)).toBeInTheDocument();
        expect(bodies).toEqual([]);
        await scanSaved();
      } finally { vi.unstubAllGlobals(); }
    });
  });

  it('records a scan only for strangers, not when the owner previews', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002', { user: PRIYA });
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByRole('link', { name: /my tags/i }));
    expect(await screen.findByRole('link', { name: /black travel backpack/i })).not.toHaveTextContent(/scanned/i);
  });
});

describe('QR Print Studio (/generateQR)', () => {
  const studio = (tab) => renderApp(`/generateQR${tab ? `?tab=${tab}` : ''}`, { user: ADMIN });
  const rowOf = (code) => within(screen.getByRole('table')).getByRole('checkbox', { name: `Select ${code}` }).closest('tr');

  it('starts with the setup guide: Next, Back, Replay and Skip', async () => {
    const { ui, router } = studio();
    expect(await screen.findByRole('heading', { name: /welcome to the qr print studio/i })).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { name: /choose products/i })).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: /welcome/i })).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Next' }));
    await ui.click(screen.getByRole('button', { name: 'Next' }));
    await ui.click(screen.getByRole('button', { name: 'Replay' }));
    expect(screen.getByRole('heading', { name: /welcome/i })).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: /skip guide/i }));
    expect(await screen.findByRole('heading', { name: /select products & configure batch/i })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=products');
  });

  it('generates a mixed batch: every code starts Inactive with its own 10-character short URL', async () => {
    const { ui } = studio('products');
    const keychain = await screen.findByRole('region', { name: 'Circular Keychain' });
    await ui.click(within(keychain).getByRole('radio', { name: '3 cm' }));
    await ui.clear(within(keychain).getByLabelText('Circular Keychain quantity'));
    await ui.type(within(keychain).getByLabelText('Circular Keychain quantity'), '2');
    await ui.click(within(keychain).getByRole('button', { name: 'Add to batch' }));
    const bagTag = screen.getByRole('region', { name: 'PVC Bag Tag' });
    await ui.clear(within(bagTag).getByLabelText('PVC Bag Tag quantity'));
    await ui.type(within(bagTag).getByLabelText('PVC Bag Tag quantity'), '1');
    await ui.click(within(bagTag).getByRole('button', { name: 'Add to batch' }));
    await ui.click(screen.getByRole('button', { name: /generate 3 qr codes/i }));

    expect(await screen.findByRole('heading', { name: 'QR Inventory' })).toBeInTheDocument();
    expect(screen.getByText(/3 QR codes generated · Batch B-/)).toBeInTheDocument(); // a clear confirmation
    expect(screen.getByRole('button', { name: /activate all 3/i })).toBeInTheDocument();
    expect(screen.getByRole('toolbar')).toHaveTextContent(/3 selected/);
    const table = screen.getByRole('table');
    expect(within(table).getAllByText('Inactive')).toHaveLength(3);
    const shortUrls = within(table).getAllByRole('button', { name: /^copy link for RV-/i });
    expect(shortUrls).toHaveLength(tagData.tags.length + 3);
    shortUrls.forEach((b) => expect(b.textContent).toMatch(/^RV-[2-9A-HJKMNP-Z]{7}$/));
  });

  it('activates, assigns and previews selected codes', async () => {
    const { tags } = await generateTagsApi([{ size: 'sticker-circle-2.5', qty: 2 }], 'a1');
    const { ui } = studio('inventory');
    await screen.findByRole('table');
    await ui.click(within(rowOf(tags[0].code)).getByRole('checkbox'));
    await ui.click(within(rowOf(tags[1].code)).getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /^assign to item/i })).toBeDisabled(); // one code protects one item

    await ui.click(screen.getByRole('button', { name: /^activate \(/i }));
    expect((await screen.findAllByText('2 codes activated.')).length).toBeGreaterThan(0);
    expect(within(rowOf(tags[0].code)).getByText('Ready')).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: /^activate \(/i }));
    expect((await screen.findAllByText(/nothing to activate/i)).length).toBeGreaterThan(0);

    await ui.click(within(rowOf(tags[1].code)).getByRole('checkbox'));
    await ui.click(screen.getByRole('button', { name: /^assign to item/i }));
    const dialog = screen.getByRole('dialog', { name: /assign rv-/i });
    await ui.click(within(dialog).getByRole('radio', { name: 'Yes' }));
    await ui.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText(/choose the item/i)).toBeInTheDocument();
    await ui.selectOptions(within(dialog).getByLabelText('Item'), 'Keys');
    await ui.click(within(dialog).getByRole('radio', { name: 'End User' }));
    await ui.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(rowOf(tags[0].code)).findByText('Keys · End User')).toBeInTheDocument();

    await ui.click(screen.getByRole('button', { name: /^preview \(/i }));
    const preview = screen.getByRole('dialog', { name: /preview rv-/i });
    expect(within(preview).getAllByTitle(/QR code for RV-/)).toHaveLength(1); // a sticker has a front only
  });

  it('prints a mixed selection: auto-arranged front and back sheets, and a warning when more sheets are needed', async () => {
    const { tags } = await generateTagsApi([{ size: 'keychain-4', qty: 3 }, { size: 'sticker-square-4', qty: 2 }], 'a1');
    const { ui } = studio('inventory');
    await screen.findByRole('table');
    for (const t of tags) await ui.click(within(rowOf(t.code)).getByRole('checkbox'));
    await ui.click(screen.getByRole('button', { name: /^print \(/i }));

    expect(await screen.findByRole('heading', { name: 'Print Setup' })).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.textContent === '5 items in this job')).toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: /auto arrange selected items/i }));
    expect(await screen.findByText(/all 5 items fit on one sheet/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Sheet 1 · front' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Sheet 1 · back' })).toBeInTheDocument(); // keychains are double-sided

    const copies = screen.getByLabelText(/copies of each keychain/i);
    await ui.clear(copies);
    await ui.type(copies, '20');
    expect(await screen.findByText(/needs \d+ sheets/i)).toBeInTheDocument();
  });

  it('keeps a typed number and its slider in sync, and refuses values out of range', async () => {
    const { tags } = await generateTagsApi([{ size: 'bagtag-card', qty: 1 }], 'a1');
    const { ui } = studio('inventory');
    await screen.findByRole('table');
    await ui.click(within(rowOf(tags[0].code)).getByRole('checkbox'));
    await ui.click(screen.getByRole('button', { name: /^print \(/i }));
    const box = await screen.findByLabelText('Page margin');
    await ui.clear(box);
    await ui.type(box, '25');
    expect(screen.getByRole('slider', { name: 'Page margin slider' })).toHaveValue('25');
    await ui.clear(box);
    await ui.type(box, '99'); // "9" is valid on the way, "99" is not
    expect(screen.getByText('Use 0 to 30 mm.')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Page margin slider' })).toHaveValue('9');
    await ui.tab(); // leaving the box shows the value in use again
    expect(box).toHaveValue('9');
    expect(screen.queryByText('Use 0 to 30 mm.')).not.toBeInTheDocument();
  });

  it('Design Studio warns when a QR is too small to scan reliably', async () => {
    const { ui } = studio('design');
    await ui.selectOptions(await screen.findByLabelText('QR grid size'), '1');
    expect(await screen.findByText(/may not scan reliably/i)).toBeInTheDocument();
  });

  it('Lost & Found changes reach the finder page', async () => {
    const { ui, unmount } = studio('lostfound');
    const title = await screen.findByLabelText('Thank-you heading');
    await ui.clear(title);
    await ui.type(title, 'You are a hero!');
    await ui.click(screen.getByRole('button', { name: /save lost & found/i }));
    expect(await screen.findByText(/lost & found saved/i)).toBeInTheDocument();
    unmount();

    sessionStorage.clear();
    renderApp('/scanFoundQr/RV-000000002');
    expect(await screen.findByRole('heading', { name: 'You are a hero!' })).toBeInTheDocument();
    await scanSaved();
  });

  it('sends the admin to log in again when the server has ended the session, then back to the same tab', async () => {
    server.use(http.post('/api/tags/generate', () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }), { once: true }));
    server.use(http.post('/api/login', () => HttpResponse.json({ user: { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', role: 'admin' } })));
    const { ui, router } = studio('products');
    await ui.click(within(await screen.findByRole('region', { name: 'QR Code Sticker' })).getByRole('button', { name: 'Add to batch' }));
    await ui.click(screen.getByRole('button', { name: /generate 100 qr codes/i }));

    expect(await screen.findByText(/your session has ended/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await ui.type(screen.getByLabelText('Email'), 'admin@reunivo.app');
    await ui.type(screen.getByLabelText('Password'), 'admin123');
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /select products & configure batch/i })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=products');
  });

  it('shows the error popup when the server refuses to generate', async () => {
    server.use(http.post('/api/tags/generate', () => HttpResponse.json({ code: 'FORBIDDEN' }, { status: 403 })));
    const { ui } = studio('products');
    await ui.click(within(await screen.findByRole('region', { name: 'QR Code Sticker' })).getByRole('button', { name: 'Add to batch' }));
    await ui.click(screen.getByRole('button', { name: /generate 100 qr codes/i }));
    expect(await popup()).toHaveTextContent(/don't have permission/i);
  });
});
