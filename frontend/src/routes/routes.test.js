import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';
import { getTagsApi } from '../services/apiCalls';

const heading = (name) => screen.findByRole('heading', { level: 1, name });

describe('public routes', () => {
  it('/ shows both entry points from the diagram', async () => {
    renderApp('/');
    expect(await heading(/every lost thing/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /i found something/i })).toHaveAttribute('href', '/scanFoundQr');
    expect(screen.getByRole('link', { name: /i have reunivo tags/i })).toHaveAttribute('href', '/login');
  });
  it('/scanFoundQr asks for a code', async () => {
    renderApp('/scanFoundQr');
    expect(await heading(/let's get it home/i)).toBeInTheDocument();
  });
  it('/scanFoundQr/:code shows an active tag without login', async () => {
    renderApp('/scanFoundQr/RV-000000001');
    expect(await heading('House keys')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send to owner/i })).toBeInTheDocument();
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

  it('a malformed qrId falls back to the type-your-code page', async () => {
    const { router } = renderApp('/?qrId=RV-12');
    expect(await screen.findByLabelText('Tag code')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/scanFoundQr');
  });

  it('/scanFoundQr/:code opens any valid code, and only rejects a malformed one', async () => {
    const { unmount } = renderApp('/scanFoundQr/RV-123456789'); // not in the mock data, still accepted
    expect(await screen.findByRole('button', { name: /send to owner/i })).toBeInTheDocument();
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
  it('admins can open /generateQR but not user pages', async () => {
    const { router } = renderApp('/allQRsListed', { user: ADMIN });
    expect(await heading(/from blank tag to printed sheet/i)).toBeInTheDocument(); // first visit opens the Setup Guide
    expect(router.state.location.pathname).toBe('/generateQR');
  });
});
