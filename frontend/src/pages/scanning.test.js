import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getTagsApi } from '../services/apiCalls';
import { PRIYA, renderApp } from '../test/renderApp';
import { codeFromScan, finderUrl, shortLink } from '../utils/qr';

// The camera can't run here: this stand-in "scans" whatever QR text the test sets, exactly as QrScanner hands it on.
const camera = vi.hoisted(() => ({ text: '' }));
vi.mock('../components/common/QrScanner', () => ({
  default: ({ onCode }) => <button type="button" onClick={() => onCode(codeFromScan(camera.text))}>Fake scan</button>,
}));
vi.mock('../push/pushClient', () => ({
  pushState: async () => 'on', relinkPush: async () => {}, enablePush: async () => 'on', registerAlertsWorker: () => {},
}));

const shortOf = async (code) => (await getTagsApi()).tags.find((t) => t.code === code).shortCode;
// Every address the app went through, so a test can see the short link was followed.
const track = (router) => {
  const seen = [router.state.location.pathname + router.state.location.search];
  router.subscribe(({ location }) => seen.push(location.pathname + location.search));
  return seen;
};

describe('a finder scanning in the app follows the QR link to the tag\'s chat', () => {
  it.each([
    ['a new QR (short link)', async () => shortLink(await shortOf('RV-000000002'))],
    ['a printed QR (old ?qrId= link)', async () => finderUrl('RV-000000002')],
  ])('%s', async (_, qrText) => {
    camera.text = await qrText();
    const short = await shortOf('RV-000000002');
    const { ui, router } = renderApp('/scanFoundQr');
    const seen = track(router);
    await ui.click(await screen.findByRole('button', { name: 'Fake scan' }));
    expect(await screen.findByRole('heading', { name: /black travel backpack/i })).toBeInTheDocument();
    expect(seen).toContain(`/s/${short}`);
    expect(router.state.location.pathname).toBe('/scanFoundQr/RV-000000002');
  });
});

describe('an owner scanning a tag to register it goes straight to activation', () => {
  it.each([
    ['a new QR (short link)', async () => shortLink(await shortOf('RV-000000005'))],
    ['a printed QR (old ?qrId= link)', async () => finderUrl('RV-000000005')],
  ])('%s: the short link goes in the address bar and the activation form opens', async (_, qrText) => {
    camera.text = await qrText();
    const short = await shortOf('RV-000000005');
    const { ui, router } = renderApp('/scanQR', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Fake scan' }));
    expect(await screen.findByLabelText('What is it?')).toBeInTheDocument(); // no Continue press needed
    expect(router.state.location.pathname + router.state.location.search).toBe(`/scanQR?s=${short}`);
  });

  it('opening /scanQR?s=<short code> directly (e.g. after logging in) also opens activation', async () => {
    const short = await shortOf('RV-000000005');
    renderApp(`/scanQR?s=${short}`, { user: PRIYA });
    expect(await screen.findByLabelText('What is it?')).toBeInTheDocument();
  });

  it('a tag that is already linked shows the error, and scanning it again shows it again', async () => {
    camera.text = shortLink(await shortOf('RV-000000001'));
    const { ui } = renderApp('/scanQR', { user: PRIYA });
    await ui.click(await screen.findByRole('button', { name: 'Fake scan' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/already linked/i);
    await ui.click(screen.getByRole('button', { name: 'Close' }));
    await ui.click(screen.getByRole('button', { name: 'Fake scan' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/already linked/i);
  });
});
