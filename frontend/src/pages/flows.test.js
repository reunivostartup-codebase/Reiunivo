import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/node';
import { changePerson } from '../mocks/team';
import tagData from '../__mock__/tags.json';
import { generateTagsApi, getTagsApi, sendChatApi } from '../services/apiCalls';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';

// Scan alerts are mandatory when activating a tag. The browser here can't get pushes, so its state is set per test.
const phone = vi.hoisted(() => ({ state: 'unsupported' }));
vi.mock('../push/pushClient', () => ({
  pushState: async () => phone.state,
  relinkPush: async () => {},
  enablePush: async () => { phone.state = 'on'; return 'on'; },
  registerAlertsWorker: () => {},
}));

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
    const dialog = await popup(); // the popup shows the translated wording for INVALID_PASSWORD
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

  it('admins start in the same user view as everyone, and switch to the admin view and back', async () => {
    const { ui, router } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Admin' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');

    const toggle = screen.getByRole('switch', { name: 'Admin view' });
    expect(toggle).not.toBeChecked();
    await ui.click(toggle);
    expect(router.state.location.pathname).toBe('/generateQR');
    const back = await screen.findByRole('switch', { name: 'Admin view' });
    expect(back).toBeChecked();
    await ui.click(back);
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });

  it('the mock admin logs in with isAdmin and superAdmin switched on, so the Print Studio and Team open', async () => {
    const { ui } = renderApp('/login');
    await ui.click(await screen.findByRole('button', { name: 'Admin' }));
    await ui.click(screen.getByRole('button', { name: 'Log in' }));
    await ui.click(await screen.findByRole('switch', { name: 'Admin view' }));
    const nav = await screen.findByRole('navigation', { name: 'Print Studio' });
    expect(within(nav).getByRole('button', { name: 'Team' })).toBeInTheDocument(); // super admin only
    expect(JSON.parse(localStorage.getItem('rv-user'))).toMatchObject({ isAdmin: true, superAdmin: true });
  });

  it('the Admin view follows isAdmin from the backend, not the role name', async () => {
    server.use(http.get('/api/me', () => HttpResponse.json({ user: { ...ADMIN, isAdmin: false, superAdmin: false } })));
    const { router } = renderApp('/generateQR', { user: { ...ADMIN, isAdmin: false } });
    expect(await screen.findByRole('heading', { name: 'My tags' })).toBeInTheDocument(); // sent back to the user view
    expect(router.state.location.pathname).toBe('/allQRsListed');
    expect(screen.queryByRole('switch', { name: 'Admin view' })).not.toBeInTheDocument();
  });

  it('users see no Admin view switch', async () => {
    renderApp('/allQRsListed', { user: PRIYA });
    await screen.findByRole('heading', { name: 'My tags' });
    expect(screen.queryByRole('switch', { name: 'Admin view' })).not.toBeInTheDocument();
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
    expect(localStorage.getItem('rv-user')).not.toBeNull(); // still logged in
    expect(router.state.location.pathname).toBe('/allQRsListed');

    await ui.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(localStorage.getItem('rv-user')).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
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

describe('login errors in the popup', () => {
  const unauthorized = () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 });

  it('closing the popup logs the user out and opens the login page', async () => {
    server.use(http.get('/api/tags', unauthorized));
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    const dialog = await popup();
    expect(dialog).toHaveTextContent(/session has expired/i);
    expect(within(dialog).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument(); // retrying can't help
    await closePopup(ui);
    expect(router.state.location.pathname).toBe('/login');
    expect(await screen.findByText(/your session has ended/i)).toBeInTheDocument();
    expect(localStorage.getItem('rv-user')).toBeNull();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('opening the app with a login the server no longer knows goes straight to the login page, without a popup', async () => {
    server.use(http.get('/api/me', unauthorized), http.get('/api/chats', unauthorized));
    const { router } = renderApp('/allQRsListed', { user: PRIYA });
    expect(await screen.findByText(/your session has ended/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText('Password')).toBeInTheDocument(); // asks for the credentials
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('rv-user')).toBeNull();
  });

  it('never asks for a login on a finder page: an expired login there is just forgotten', async () => {
    server.use(http.get('/api/tags', unauthorized), http.get('/api/me', unauthorized));
    for (const page of ['/scanFoundQr', '/scanFoundQr/RV-000000001']) {
      localStorage.setItem('rv-user', JSON.stringify(PRIYA));
      const { router, unmount } = renderApp(page, { user: PRIYA });
      await waitFor(() => expect(localStorage.getItem('rv-user')).toBeNull());
      expect(router.state.location.pathname).toBe(page);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      unmount();
    }
  });

  it('closing the popup with Escape also logs out and opens the login page', async () => {
    server.use(http.get('/api/tags', unauthorized));
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await popup();
    await ui.keyboard('{Escape}');
    expect(router.state.location.pathname).toBe('/login');
    expect(localStorage.getItem('rv-user')).toBeNull();
  });

  it('a plain 401 with no code counts as a login error too', async () => {
    server.use(http.get('/api/tags', () => HttpResponse.json({}, { status: 401 })));
    const { ui, router } = renderApp('/', { user: PRIYA });
    await popup();
    await closePopup(ui);
    expect(router.state.location.pathname).toBe('/login');
    expect(localStorage.getItem('rv-user')).toBeNull();
  });

  it('other errors close normally and leave the user where they are', async () => {
    server.use(http.get('/api/tags', () => HttpResponse.json({ code: 'FORBIDDEN' }, { status: 403 })));
    const { ui, router } = renderApp('/scanFoundQr', { user: PRIYA });
    await popup();
    await closePopup(ui);
    expect(router.state.location.pathname).toBe('/scanFoundQr');
    expect(localStorage.getItem('rv-user')).not.toBeNull();
  });
});

describe('lost items and the Messages inbox', () => {
  const finderWrites = (code, finderId, name, text) => sendChatApi(code, { from: 'finder', finderId, name, text });

  it('the item page has no chat box any more: it shows who wrote and links to Messages', async () => {
    await finderWrites('RV-000000001', 'finder-aaaa1111', 'Meera', 'I found your keys at the cafe');
    const { ui, router } = renderApp('/allQRsListed/RV-000000001', { user: PRIYA });
    expect(await screen.findByText(/1 person has written about this item · 1 new/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
    await ui.click(screen.getByRole('link', { name: /open messages \(1 new\)/i }));
    expect(router.state.location.pathname).toBe('/messages');
    expect(router.state.location.search).toBe('?item=RV-000000001');
    expect(await screen.findByRole('heading', { name: 'Messages about House keys' })).toBeInTheDocument();
  });

  it('the owner opens a conversation from the inbox, reads it and replies', async () => {
    await finderWrites('RV-000000001', 'finder-aaaa1111', 'Meera', 'I found your keys at the cafe');
    await finderWrites('RV-000000002', 'finder-bbbb2222', '', 'Is this your backpack?');
    const { ui, router } = renderApp('/messages', { user: PRIYA });

    const list = await screen.findByRole('list', { name: 'Conversations' });
    expect(within(list).getAllByRole('link')).toHaveLength(2);
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /messages, 2 new/i })).toBeInTheDocument();

    await ui.click(within(list).getByRole('link', { name: /meera/i }));
    expect(router.state.location.search).toMatch(/chat=RV-000000001/);
    expect(await screen.findByRole('heading', { name: 'Meera' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'House keys' })).toHaveAttribute('href', '/allQRsListed/RV-000000001'); // the item name links to its page
    expect(screen.getByText('I found your keys at the cafe', { selector: 'p' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /messages, 1 new/i })).toBeInTheDocument(); // read now

    await ui.type(screen.getByLabelText('Message'), 'Thank you! Can I pick them up at 5?{Enter}');
    expect(await screen.findByText('Thank you! Can I pick them up at 5?', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });

  it('marks an item lost, shows it to finders and in the Lost filter, then found again', async () => {
    const { ui, unmount } = renderApp('/allQRsListed/RV-000000003', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Mark as lost' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as lost' }));
    expect(await screen.findByRole('heading', { name: /marked as lost/i })).toBeInTheDocument();
    expect(screen.getAllByText('Lost').length).toBeGreaterThan(0);

    await ui.click(screen.getByRole('link', { name: '← My tags' }));
    await ui.click(await screen.findByRole('button', { name: 'Lost · 1' }));
    expect(screen.getAllByRole('link', { name: /bruno/i })).toHaveLength(1);
    expect(screen.queryByRole('link', { name: /house keys/i })).not.toBeInTheDocument();
    unmount();

    localStorage.removeItem('rv-user'); // logged out
    const finder = renderApp('/scanFoundQr/RV-000000003');
    expect(await screen.findByText(/the owner is looking for this/i)).toBeInTheDocument();
    finder.unmount();

    const again = renderApp('/allQRsListed/RV-000000003', { user: PRIYA });
    await again.ui.click(await screen.findByRole('button', { name: 'I found it' }));
    expect(await screen.findByRole('button', { name: 'Mark as lost' })).toBeInTheDocument();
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
    expect(router.state.location.pathname).toBe('/login');
    expect(localStorage.getItem('rv-user')).toBeNull();
  });
});

describe('logout from a protected page', () => {
  it('lands on /login, without the "session ended" notice or a way back to the page', async () => {
    const { ui, router } = renderApp('/allQRsListed/RV-000000001', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    expect(await screen.findByText(/you’ve been logged out/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /log in to reunivo/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByText(/your session has ended/i)).not.toBeInTheDocument();
  });

  it('logged-out visitors opening a protected page still go to /login', async () => {
    const { ui, router } = renderApp('/allQRsListed', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Log out' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }));
    await screen.findByText(/you’ve been logged out/i); // the logout has finished and landed on /login
    await router.navigate('/scanQR');
    await waitFor(() => expect(router.state.location.state?.from).toBe('/scanQR')); // the guard sent us to log in, to come back here
    expect(router.state.location.pathname).toBe('/login');
    expect(await screen.findByRole('heading', { name: /log in to reunivo/i })).toBeInTheDocument();
  });
});

describe('activate a tag (/scanQR)', () => {
  // Scan alerts are mandatory; this phone already has them on (see push/alerts.test.js for the other states).
  beforeEach(() => { phone.state = 'on'; });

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

    const { tags: [fresh] } = await generateTagsApi([{ size: 'keychain-2', qty: 1 }], 'a1');
    await ui.clear(code);
    await ui.type(code, fresh.code); // generated, but not activated by an admin yet
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await popup()).toHaveTextContent(/hasn't been activated/i);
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

  const introGone = () => waitFor(() => expect(screen.queryByText('Thank you for scanning!', { selector: 'h1' })).not.toBeInTheDocument(), { timeout: 4000 });

  it('shows an item-specific thank-you for about 2.5 s, then the chat by itself (no Continue button)', async () => {
    const { container } = renderApp('/scanFoundQr/RV-000000001'); // House keys
    expect(await screen.findByRole('heading', { name: 'Thank you for scanning!' })).toBeInTheDocument();
    expect(container.querySelector('.scan-intro .item-art--keys')).not.toBeNull(); // the keys illustration, not a generic one
    expect(within(container.querySelector('.scan-intro')).getByText('House keys')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continue/i })).not.toBeInTheDocument();
    // The chat page is already there underneath while the intro plays.
    expect(screen.getByRole('heading', { name: 'House keys' })).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toBeInTheDocument();

    const started = Date.now();
    await introGone();
    expect(Date.now() - started).toBeLessThan(3200);
    expect(await screen.findByText(/thank you so much for scanning my tag/i)).toBeInTheDocument(); // owner's automatic message
    expect(screen.getByRole('button', { name: /call \(masked\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /report found/i })).toHaveClass('btn-found--pulse');
    expect(screen.getByText(/your number is hidden/i)).toBeInTheDocument();
    await scanSaved('RV-000000001');
  }, 10000);

  it('uses the neutral tag illustration for items without their own', async () => {
    const { container } = renderApp('/scanFoundQr/RV-000000002'); // category "Bag"
    await screen.findByRole('heading', { name: 'Thank you for scanning!' });
    expect(container.querySelector('.scan-intro .item-art--tag')).not.toBeNull();
    await scanSaved();
  });

  it('sends a Quick Message with one tap, as a normal finder message, and the owner replies', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.click(await screen.findByRole('button', { name: /when can we meet\?/i }));
    expect(await screen.findByText('When can we meet?', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue(''); // sent, not copied into the box
    expect(await screen.findByText(/thank you so much, you are a star/i, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 15000);

  it('sends a typed message, and keeps the text when sending fails', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.type(await screen.findByLabelText('Message'), 'I am here now');
    await ui.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('I am here now', { selector: 'p' })).toBeInTheDocument();

    server.use(http.post('/api/chats/:code/messages', () => HttpResponse.json({ code: 'GENERIC_ERROR' }, { status: 500 }), { once: true }));
    await ui.type(screen.getByLabelText('Message'), 'Second try');
    await ui.click(screen.getByRole('button', { name: 'Send' }));
    await popup();
    await closePopup(ui);
    expect(screen.getByLabelText('Message')).toHaveValue('Second try');
  }, 10000);

  describe('Report Found', () => {
    const at = { coords: { latitude: 28.613939, longitude: 77.209021, accuracy: 18 } };

    it('asks for location only after the tap, sends it once, and tells the owner in the chat', async () => {
      const getCurrentPosition = vi.fn((ok) => ok(at));
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
      const bodies = [];
      server.events.on('request:start', async ({ request }) => { if (request.url.endsWith('/report')) bodies.push(await request.clone().json()); });
      try {
        const { ui } = renderApp('/scanFoundQr/RV-000000002');
        const button = await screen.findByRole('button', { name: /report found/i });
        await scanSaved();
        expect(getCurrentPosition).not.toHaveBeenCalled(); // never on page load
        await ui.click(button);
        expect(await screen.findByRole('button', { name: /owner notified/i })).not.toHaveClass('btn-found--pulse');
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);
        expect(bodies).toEqual([expect.objectContaining({ lat: 28.6139, lng: 77.209, accuracy: 18 })]);
        const link = await screen.findByRole('link', { name: 'https://maps.google.com/?q=28.6139,77.2090' });
        expect(link.closest('p')).toHaveTextContent('📍 I found your Black travel backpack. My current location:');
        await vi.waitFor(async () => {
          const events = (await getTagsApi()).tags.find((t) => t.code === 'RV-000000002').events;
          expect(events.find((e) => e.type === 'message')).toMatchObject({ place: 'Near 28.6139, 77.2090' });
        });
      } finally { vi.unstubAllGlobals(); server.events.removeAllListeners(); }
    });

    it('offers typing the place when location is refused, and sends no position', async () => {
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (_ok, no) => no({ code: 1 }) } });
      try {
        const { ui } = renderApp('/scanFoundQr/RV-000000002');
        await ui.click(await screen.findByRole('button', { name: /report found/i }));
        const sheet = await screen.findByRole('dialog', { name: 'Where is the item?' });
        await ui.type(within(sheet).getByLabelText('Place'), 'Library desk');
        await ui.click(within(sheet).getByRole('button', { name: 'Notify owner' }));
        expect(await screen.findByText(/I'm at: Library desk/)).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /owner notified/i })).toBeInTheDocument();
      } finally { vi.unstubAllGlobals(); }
    });
  });

  it('Call (Masked) asks for the finder\'s number, checks it, and connects without showing numbers', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.click(await screen.findByRole('button', { name: /call \(masked\)/i }));
    const sheet = screen.getByRole('dialog', { name: 'Call the owner' });
    await ui.type(within(sheet).getByLabelText('Your mobile number'), '12345');
    await ui.click(within(sheet).getByRole('button', { name: 'Call me now' }));
    expect(within(sheet).getByText(/10-digit/)).toBeInTheDocument();
    await ui.clear(within(sheet).getByLabelText('Your mobile number'));
    await ui.type(within(sheet).getByLabelText('Your mobile number'), '+91 98765 43210');
    await ui.click(within(sheet).getByRole('button', { name: 'Call me now' }));
    expect(await within(sheet).findByText(/your phone will ring/i)).toBeInTheDocument();
  });

  it('explains when calling is not available', async () => {
    const backpack = { code: 'RV-000000002', status: 'active', item: { name: 'Black travel backpack', category: 'Bag', note: '' }, events: [] };
    server.use(http.get('/api/found/:code', () => HttpResponse.json({ tag: backpack, visual: 'tag', canCall: false })));
    const { ui } = renderApp('/scanFoundQr/RV-000000002');
    await ui.click(await screen.findByRole('button', { name: /call \(masked\)/i }));
    expect(screen.getByRole('dialog', { name: 'Call the owner' })).toHaveTextContent(/calling isn't available/i);
  });

  it('records a scan only for strangers, not when the owner previews', async () => {
    const { ui } = renderApp('/scanFoundQr/RV-000000002', { user: PRIYA });
    await screen.findByRole('heading', { name: /black travel backpack/i });
    await ui.click(screen.getByText('⋮'));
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

  it('generates a mixed batch: every code starts Inactive, has its own 10-character short URL, and can be activated at once', async () => {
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
    expect(screen.getByRole('toolbar')).toHaveTextContent(/3 selected/);
    const table = screen.getByRole('table');
    expect(within(table).getAllByText('Inactive')).toHaveLength(3); // nobody can claim them yet
    await ui.click(screen.getByRole('button', { name: /activate all 3/i }));
    expect(await screen.findByText('3 codes activated.', { selector: 'p' })).toBeInTheDocument();
    expect(within(table).queryByText('Inactive')).not.toBeInTheDocument();
    const shortUrls = within(table).getAllByRole('button', { name: /^copy link for RV-/i });
    expect(shortUrls).toHaveLength(tagData.tags.length + 3);
    shortUrls.forEach((b) => expect(b.textContent).toMatch(/^RV-[2-9A-HJKMNP-Z]{7}$/));
  });

  it('activates only the selected codes, assigns one with No / Yes and a context, and previews them', async () => {
    const { tags } = await generateTagsApi([{ size: 'sticker-circle-2.5', qty: 2 }], 'a1');
    const { ui } = studio('inventory');
    await screen.findByRole('table');
    await ui.click(within(rowOf(tags[0].code)).getByRole('checkbox'));
    await ui.click(within(rowOf(tags[1].code)).getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /^assign to item/i })).toBeDisabled(); // one code protects one item

    expect(within(rowOf(tags[0].code)).getByText('Inactive')).toBeInTheDocument();
    await ui.click(within(rowOf(tags[1].code)).getByRole('checkbox'));
    await ui.click(screen.getByRole('button', { name: 'Activate (1)' })); // only the selected code
    expect(await screen.findByText('1 code activated.', { selector: 'p' })).toBeInTheDocument();
    expect(within(rowOf(tags[0].code)).getByText('Ready')).toBeInTheDocument();
    expect(within(rowOf(tags[1].code)).getByText('Inactive')).toBeInTheDocument(); // not silently activated

    await ui.click(screen.getByRole('button', { name: /^assign to item/i }));
    const dialog = screen.getByRole('dialog', { name: /assign rv-/i });
    expect(within(dialog).getByRole('radio', { name: 'No' })).toBeChecked();
    expect(within(dialog).queryByLabelText('Item')).not.toBeInTheDocument();
    await ui.click(within(dialog).getByRole('radio', { name: 'Yes' }));
    await ui.selectOptions(within(dialog).getByLabelText('Item'), 'Keys');
    await ui.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Choose Admin Test or End User.')).toBeInTheDocument(); // Yes needs a context
    expect(within(dialog).queryByRole('option', { name: '' })).not.toBeInTheDocument(); // no blank 20th category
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

  it('deletes codes generated by mistake, but keeps a code linked to an item', async () => {
    const { ui } = studio('inventory');
    await ui.click(await screen.findByRole('checkbox', { name: 'Select RV-000000005' })); // ready, nobody's
    await ui.click(screen.getByRole('checkbox', { name: 'Select RV-000000001' })); // Priya's house keys
    await ui.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Delete (2)' }));

    const dialog = screen.getByRole('dialog', { name: /delete RV-/i });
    expect(dialog).toHaveTextContent(/1 selected code is linked to someone's item and will be kept/i);
    await ui.click(within(dialog).getByRole('button', { name: 'Delete code' }));

    expect(await screen.findByText('1 code deleted. 1 linked to an item was kept.', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Select RV-000000005' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Select RV-000000001' })).toBeChecked(); // still there, still selected
  });

  it('cannot delete a linked code from the selected-code panel', async () => {
    const { ui } = studio('inventory');
    await ui.click(await screen.findByRole('checkbox', { name: 'Select RV-000000001' }));
    expect(within(screen.getByRole('complementary', { name: 'Selected QR code' })).getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it('the super admin makes a user an admin, switches their QR access off and back, and removes them', async () => {
    const { ui } = studio('team');
    const people = await screen.findByRole('list', { name: 'People' });
    const rahul = () => within(people).getByText('Rahul Verma').closest('li');
    await ui.click(within(rahul()).getByRole('button', { name: 'Make admin' }));
    expect(await screen.findByText('Rahul Verma is now an admin')).toBeInTheDocument();

    const access = within(rahul()).getByRole('switch', { name: 'Rahul Verma can generate QR codes' });
    expect(access).toBeChecked();
    await ui.click(access);
    await waitFor(() => expect(within(rahul()).getByRole('switch', { name: /can generate/i })).not.toBeChecked());

    await ui.click(within(rahul()).getByRole('button', { name: 'Remove admin' }));
    await ui.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove admin' }));
    expect(await within(rahul()).findByRole('button', { name: 'Make admin' })).toBeInTheDocument();
    expect(within(people).getByText('Reunivo Team').closest('li')).not.toHaveTextContent(/make admin|remove admin/i); // the super admin can't be changed
  });

  it('a user sees their profile, edits their details and changes their password', async () => {
    const { ui } = renderApp('/profile', { user: PRIYA });
    const card = await screen.findByRole('form', { name: 'Your details' });
    expect(card).toHaveTextContent('priya@demo.com');
    await ui.click(within(card).getByRole('button', { name: 'Edit details' }));
    await ui.clear(within(card).getByLabelText('Full name'));
    await ui.type(within(card).getByLabelText('Full name'), 'Priya S');
    await ui.clear(within(card).getByLabelText('Mobile number'));
    await ui.type(within(card).getByLabelText('Mobile number'), '9876500001'); // Rahul's
    await ui.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already registered|already used|in use/i)).toBeInTheDocument();
    await ui.click(screen.getAllByRole('button', { name: /close|ok|got it/i })[0]);
    await ui.clear(within(card).getByLabelText('Mobile number'));
    await ui.type(within(card).getByLabelText('Mobile number'), '9876511111');
    await ui.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Your details were saved')).toBeInTheDocument();
    expect(card).toHaveTextContent('Priya S');

    const pw = screen.getByRole('form', { name: 'Change password' });
    await ui.type(within(pw).getByLabelText('Current password'), 'nope');
    await ui.type(within(pw).getByLabelText('New password'), 'newpass1');
    await ui.type(within(pw).getByLabelText('Confirm password'), 'newpass1');
    await ui.click(within(pw).getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Your current password is wrong.')).toBeInTheDocument();
  });

  it('the super admin deletes a user after confirming, and can never delete themselves', async () => {
    const { ui } = studio('team');
    const people = await screen.findByRole('list', { name: 'People' });
    expect(within(people).getByText('Reunivo Team').closest('li')).not.toHaveTextContent(/delete user/i);
    await ui.click(within(people).getByRole('button', { name: 'Delete Rahul Verma' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Rahul Verma?' });
    await ui.click(within(dialog).getByRole('button', { name: 'Delete user' }));
    expect(await screen.findByText('Rahul Verma was deleted')).toBeInTheDocument();
    expect(within(people).queryByText('Rahul Verma')).not.toBeInTheDocument();
  });

  it('only the super admin has the Team section, and an admin without QR access is told why', async () => {
    changePerson('u2', { role: 'admin', canGenerate: false }, []); // on the (mock) server: an admin without QR access
    renderApp('/generateQR?tab=products', { user: { ...ADMIN, id: 'u2', name: 'Rahul Verma', superAdmin: false, canGenerate: false } });
    expect(await screen.findByText(/access to generate QR codes is switched off/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Team' })).not.toBeInTheDocument();
  });

  it('Lost & Found is its own tab: edits show in both live previews, and finders see the saved thank-you', async () => {
    const { ui, unmount } = studio('lostfound');
    const nav = await screen.findByRole('navigation', { name: 'Print Studio' });
    expect(within(nav).getByRole('button', { name: 'Lost & Found' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('button', { name: 'Design Studio' })).toBeInTheDocument(); // a separate tab

    const heading = screen.getByLabelText('Thank-you heading');
    await ui.clear(heading);
    await ui.type(heading, 'You are a star!');
    expect(within(screen.getByRole('region', { name: /live preview · finder/i })).getByText('You are a star!')).toBeInTheDocument();

    const qr = screen.getByLabelText('QR size'); // typed value and slider share one state
    await ui.clear(qr);
    await ui.type(qr, '40');
    expect(screen.getByRole('slider', { name: 'QR size slider' })).toHaveValue('40');
    await ui.clear(screen.getByLabelText('Graphic size'));
    await ui.type(screen.getByLabelText('Graphic size'), '25');
    expect(await screen.findByText(/past the cut line/i)).toBeInTheDocument(); // a warning, not silent clipping

    await ui.click(screen.getByRole('button', { name: 'Save Lost & Found' }));
    expect(await screen.findByText(/lost & found saved/i)).toBeInTheDocument();
    unmount();

    localStorage.removeItem('rv-user'); // logged out
    renderApp('/scanFoundQr/RV-000000002');
    expect(await screen.findByRole('heading', { name: 'You are a star!' })).toBeInTheDocument();
    await scanSaved();
  });

  it('sends the admin to log in again when the server has ended the session, then back to the same tab', async () => {
    server.use(http.post('/api/tags/generate', () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }), { once: true }));
    server.use(http.post('/api/login', () => HttpResponse.json({ user: { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', role: 'admin', isAdmin: true, superAdmin: true } })));
    const { ui, router } = studio('products');
    await ui.click(within(await screen.findByRole('region', { name: 'QR Code Sticker' })).getByRole('button', { name: 'Add to batch' }));
    await ui.click(screen.getByRole('button', { name: /generate 100 qr codes/i }));

    expect(await popup()).toHaveTextContent(/session has expired/i); // first the popup, on the same page
    expect(router.state.location.pathname).not.toBe('/login');
    await closePopup(ui);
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
