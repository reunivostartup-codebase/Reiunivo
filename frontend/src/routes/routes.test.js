import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';
import { getTagsApi } from '../services/apiCalls';

const heading = (name) => screen.findByRole('heading', { level: 1, name });

describe('public routes', () => {
  it('/ goes straight to the login page, which still offers finders a way in', async () => {
    const { router } = renderApp('/');
    expect(await heading(/log in to reunivo/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByRole('link', { name: /enter its code/i })).toHaveAttribute('href', '/scanFoundQr');
  });
  it('/ sends a logged-in person on to their own home', async () => {
    const { router } = renderApp('/', { user: PRIYA });
    expect(await heading('My tags')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });
  it('/scanFoundQr asks for a code', async () => {
    renderApp('/scanFoundQr');
    expect(await heading(/let's get it home/i)).toBeInTheDocument();
  });
  it('/scanFoundQr/:code shows an active tag without login', async () => {
    renderApp('/scanFoundQr/RV-000000001');
    expect(await heading('House keys')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /report found/i })).toBeInTheDocument();
  });
  it.each(['/?qrId=RV-000000001', '/?qrId=000000001', '/scanFoundQr?qrId=rv-000000001', '/qrId=RV-000000001'])('a scanned link %s opens that tag', async (url) => {
    const { router } = renderApp(url);
    expect(await screen.findByRole('heading', { name: 'House keys' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-000000001');
  });

  it('a printed short link /s/<code> opens that tag, and an unknown one says so', async () => {
    const { tags } = await getTagsApi();
    const { router, unmount } = renderApp(`/s/${tags.find((t) => t.code === 'RV-000000001').shortCode}`);
    expect(await screen.findByRole('heading', { name: 'House keys' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-000000001');
    unmount();

    renderApp('/s/AAAAAAA');
    expect(await screen.findByRole('heading', { name: /couldn't find this tag/i })).toBeInTheDocument();
  });

  it('a QR printed before short links (/?qrId=) goes through the tag\'s short link', async () => {
    const { tags } = await getTagsApi();
    const short = tags.find((t) => t.code === 'RV-000000001').shortCode;
    const { router } = renderApp('/?qrId=RV-000000001');
    const visited = [];
    router.subscribe(({ location }) => visited.push(location.pathname));
    expect(await screen.findByRole('heading', { name: 'House keys' })).toBeInTheDocument();
    expect(visited).toContain(`/s/${short}`);
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-000000001');
  });

  it('an old qrId whose short code can\'t be looked up still opens the tag directly', async () => {
    const { router } = renderApp('/?qrId=RV-123456789'); // valid, but no saved tag, so /api/qr answers 404
    const visited = [];
    router.subscribe(({ location }) => visited.push(location.pathname));
    expect(await screen.findByRole('button', { name: /report found/i })).toBeInTheDocument();
    expect(visited.some((p) => p.startsWith('/s/'))).toBe(false);
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-123456789');
  });

  it('a malformed qrId falls back to the type-your-code page', async () => {
    const { router } = renderApp('/?qrId=RV-12');
    expect(await screen.findByLabelText('Tag code')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr');
  });

  it('/scanFoundQr/:code opens any valid code, and only rejects a malformed one', async () => {
    const { unmount } = renderApp('/scanFoundQr/RV-123456789'); // not in the mock data, still accepted
    expect(await screen.findByRole('button', { name: /report found/i })).toBeInTheDocument();
    expect(screen.queryByText(/isn't linked to anyone yet/i)).not.toBeInTheDocument();
    unmount();

    renderApp('/scanFoundQr/RV-12');
    expect(await screen.findByText(/isn't linked to anyone yet/i)).toBeInTheDocument();
  });
  it('/login renders', async () => {
    renderApp('/login');
    expect(await heading(/log in to reunivo/i)).toBeInTheDocument();
  });
  it('unknown paths show the 404 page', async () => {
    renderApp('/nope');
    expect(await screen.findByText(/this page got lost/i)).toBeInTheDocument();
  });
});

describe('protected routes', () => {
  it.each(['/scanQR', '/allQRsListed', '/allQRsListed/RV-000000001', '/generateQR'])('%s sends logged-out visitors to /login', async (path) => {
    const { router } = renderApp(path);
    expect(await heading(/log in to reunivo/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('users can open their pages', async () => {
    renderApp('/allQRsListed', { user: PRIYA });
    expect(await heading('My tags')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /house keys|backpack|bruno/i })).toHaveLength(3);
  });
  it('/allQRsListed/:code shows the tag detail', async () => {
    renderApp('/allQRsListed/RV-000000001', { user: PRIYA });
    expect(await heading('House keys')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rename or edit item/i })).toBeInTheDocument();
  });
  it("users can't open another user's tag", async () => {
    const { router } = renderApp('/allQRsListed/RV-000000004', { user: PRIYA });
    expect(await heading('My tags')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });
  it('users are kept out of the admin page', async () => {
    const { router } = renderApp('/generateQR', { user: PRIYA });
    expect(await heading('My tags')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/allQRsListed');
  });
  it('admins use the same user pages as everyone, and can open /generateQR', async () => {
    const { router } = renderApp('/allQRsListed', { user: ADMIN });
    expect(await heading('My tags')).toBeInTheDocument();
    await router.navigate('/generateQR');
    expect(await heading(/from blank tag to printed sheet/i)).toBeInTheDocument(); // first visit opens the Setup Guide
  });
});
