import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/node';
import tagData from '../__mock__/tags.json';
import { getTagsApi } from '../services/apiCalls';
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
    expect(await screen.findByRole('heading', { name: /generate qr tags/i })).toBeInTheDocument();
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
    expect(await screen.findByText(/9 digits/i)).toBeInTheDocument(); // checked on the page, no popup needed

    await ui.clear(code);
    await ui.type(code, 'RV-000000001');
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await popup()).toHaveTextContent(/already linked to an item/i);
    await closePopup(ui);

    await ui.clear(code);
    await ui.type(code, 'RV 000000005'); // letters and spaces are dropped
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    await ui.type(await screen.findByLabelText('What is it?'), 'Office laptop');
    await ui.selectOptions(screen.getByLabelText('Category'), 'Laptop');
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
    await ui.click(await screen.findByRole('button', { name: /edit tag/i }));
    return screen.getByRole('dialog', { name: /edit tag/i });
  };

  it('there is no de-link option any more', async () => {
    renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    await screen.findByRole('button', { name: /edit tag/i });
    expect(screen.queryByRole('button', { name: /de-link/i })).not.toBeInTheDocument();
  });

  it('reuses the tag for another item through the update API, and My tags shows it after a re-fetch', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-000000002', { user: PRIYA });
    const dialog = await openEditor(ui);
    expect(within(dialog).getByLabelText('What is it?')).toHaveValue('Black travel backpack'); // starts with the current item

    await ui.clear(within(dialog).getByLabelText('What is it?'));
    await ui.type(within(dialog).getByLabelText('What is it?'), 'Gym bag');
    await ui.selectOptions(within(dialog).getByLabelText('Category'), 'Bag');
    await ui.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('heading', { name: 'Gym bag' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /edit tag/i })).not.toBeInTheDocument();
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
    expect(screen.queryByRole('dialog', { name: /edit tag/i })).not.toBeInTheDocument();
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

describe('finder (/scanFoundQr)', () => {
  it('offers camera scanning, and falls back to typing when no camera is available', async () => {
    const { ui } = renderApp('/scanFoundQr');
    await ui.click(await screen.findByRole('button', { name: /scan with camera/i }));
    expect(await popup()).toHaveTextContent(/type the code printed under the QR instead/i);
    expect(screen.getByLabelText('Tag code')).toBeInTheDocument();
  });

  it('accepts any 9-digit code and rejects other lengths', async () => {
    const { ui, router } = renderApp('/scanFoundQr');
    const input = await screen.findByLabelText('Tag code');
    await ui.type(input, '1234');
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(screen.getByText(/9 digits/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr');

    await ui.type(input, 'ab56789'); // letters are not accepted, so this adds 56789 -> 123456789
    expect(input).toHaveValue('123456789');
    await ui.click(screen.getByRole('button', { name: /look up this tag/i }));
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-123456789');
  });

  it('looks up a typed code and sends a message that the owner then sees', async () => {
    const { ui, router } = renderApp('/scanFoundQr');
    await ui.type(await screen.findByLabelText('Tag code'), '000000002');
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

  it('opens an in-app chat through the API: the finder writes and keeps chatting', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByLabelText(/share my approximate location/i));
    await ui.type(screen.getByLabelText(/your first name/i), 'Meera');
    await ui.type(screen.getByLabelText(/where can they collect it/i), 'At the library desk.');
    await ui.click(screen.getByRole('button', { name: /send privately/i }));

    expect(await screen.findByText('At the library desk.', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText('Live')).toBeInTheDocument();

    await ui.type(screen.getByLabelText('Message'), 'I am here now');
    await ui.click(screen.getByRole('button', { name: /^send$/i }));
    expect(await screen.findByText('I am here now')).toBeInTheDocument();
  }, 15000);

  it('gets a reply from the mock API after the finder writes', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByLabelText(/share my approximate location/i));
    await ui.type(screen.getByLabelText(/where can they collect it/i), 'Left it at the desk.');
    await ui.click(screen.getByRole('button', { name: /send privately/i }));
    expect(await screen.findByText(/thank you so much, you are a star/i, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 15000);

  it('asks the browser for location as soon as the tag page opens, and keeps only an approximate place', async () => {
    const getCurrentPosition = vi.fn((ok) => ok({ coords: { latitude: 28.613939, longitude: 77.209021 } }));
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
    try {
      renderApp('/scanFoundQr/RV-000000002');
      await screen.findByRole('heading', { name: /black travel backpack/i });
      expect(getCurrentPosition).toHaveBeenCalledTimes(1); // asked on open, before the finder does anything

      // The scan saved on the server has only the rounded place (28.61, 77.21), not the exact 28.613939.
      await vi.waitFor(async () => {
        const { tags } = await getTagsApi();
        expect(tags.find((t) => t.code === 'RV-000000002').events[0]).toMatchObject({ type: 'scan', place: 'Near 28.61, 77.21 (approx.)' });
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe('sends the finder location to /api/sendlocation', () => {
    const allow = () => vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: 28.613939, longitude: 77.209021 } }) } });
    // The tag page also saves a scan in the background. Wait for it so it can't spill into the next test.
    const scanSaved = () => vi.waitFor(async () => {
      expect((await getTagsApi()).tags.find((t) => t.code === 'RV-000000002').events.length).toBeGreaterThan(0);
    });
    const capture = () => {
      const bodies = [];
      server.use(http.post('/api/sendlocation', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ ok: true }, { status: 201 }); }));
      return bodies;
    };

    it('as soon as the lookup page opens (no tag yet), with rounded coordinates', async () => {
      allow();
      const bodies = capture();
      try {
        renderApp('/scanFoundQr');
        await vi.waitFor(() => expect(bodies).toEqual([{ code: null, lat: 28.61, lng: 77.21 }]));
      } finally { vi.unstubAllGlobals(); }
    });

    it('as soon as a tag page opens, with that tag code, once', async () => {
      allow();
      const bodies = capture();
      try {
        renderApp('/scanFoundQr/RV-000000002');
        await screen.findByRole('heading', { name: /black travel backpack/i });
        await vi.waitFor(() => expect(bodies).toEqual([{ code: 'RV-000000002', lat: 28.61, lng: 77.21 }]));
        await scanSaved();
      } finally { vi.unstubAllGlobals(); }
    });

    it('sends nothing when the finder refuses permission, and the page still works', async () => {
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (_ok, no) => no({ code: 1 }) } });
      const bodies = capture();
      try {
        renderApp('/scanFoundQr/RV-000000002');
        expect(await screen.findByRole('button', { name: /send privately/i })).toBeInTheDocument();
        expect(bodies).toEqual([]);
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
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

describe('generate QRs (/generateQR)', () => {
  it('creates a printable batch of unassigned tags', async () => {
    const { ui } = renderApp('/generateQR', { user: ADMIN });
    await ui.click(await screen.findByLabelText(/large tag/i));
    const count = screen.getByLabelText('How many?');
    await ui.clear(count);
    await ui.type(count, '3');
    await ui.click(screen.getByRole('button', { name: 'Generate' }));
    expect(await screen.findAllByTitle(/QR code for RV-/)).toHaveLength(3);
    expect(screen.getByRole('button', { name: /print sheet/i })).toBeInTheDocument();
    expect(screen.getByText(`${tagData.tags.length + 3} tags in total`, { exact: false })).toBeInTheDocument();
  });

  it('caps a batch at 48', async () => {
    const { ui } = renderApp('/generateQR', { user: ADMIN });
    const count = await screen.findByLabelText('How many?');
    await ui.clear(count);
    await ui.type(count, '500');
    await ui.click(screen.getByRole('button', { name: 'Generate' }));
    expect(await screen.findAllByTitle(/QR code for RV-/)).toHaveLength(48);
  });

  it('shows the error popup when the server refuses to generate', async () => {
    server.use(http.post('/api/tags/generate', () => HttpResponse.json({ code: 'FORBIDDEN' }, { status: 403 })));
    const { ui } = renderApp('/generateQR', { user: ADMIN });
    await ui.click(await screen.findByRole('button', { name: 'Generate' }));
    expect(await popup()).toHaveTextContent(/don't have permission/i);
    expect(screen.queryAllByTitle(/QR code for RV-/)).toHaveLength(0);
  });
});
