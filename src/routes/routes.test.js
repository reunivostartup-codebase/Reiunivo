import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, PRIYA, renderApp } from '../test/renderApp';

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
    renderApp('/scanFoundQr/RV-7K2M9Q');
    expect(await heading('House keys')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send privately/i })).toBeInTheDocument();
  });
  it('/scanFoundQr/:code handles unknown and unactivated codes', async () => {
    renderApp('/scanFoundQr/RV-DEMO03');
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
  it.each(['/scanQR', '/allQRsListed', '/allQRsListed/RV-7K2M9Q', '/generateQR'])('%s sends logged-out visitors to /login', async (path) => {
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
    renderApp('/allQRsListed/RV-7K2M9Q', { user: PRIYA });
    expect(await heading('House keys')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /de-link tag/i })).toBeInTheDocument();
  });
  it("users can't open another user's tag", async () => {
    const { router } = renderApp('/allQRsListed/RV-9QZ2NB', { user: PRIYA });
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
    expect(await heading(/generate qr tags/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/generateQR');
  });
});
