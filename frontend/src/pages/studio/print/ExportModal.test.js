import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import ExportModal from './ExportModal';

const tag = (n, shortUrl) => ({ code: `RV-00000000${n}`, shortCode: `K7M2QX${n}`, shortUrl, size: 'sticker-square-2', status: 'inactive' });
const links = (missing, more) => ({ missing, busy: false, done: 0, total: missing.length, failed: false, retry: vi.fn(), ...more });

describe('Print / Download', () => {
  it('won\'t print or download while some codes have no short URL, and offers to try again', () => {
    const waiting = [tag(3, null), tag(4, null)];
    const state = links(waiting, { failed: true });
    render(<ExportModal open tags={[tag(2, 'x.gd/k7m2qx'), ...waiting]} onClose={() => {}} onPdf={() => {}} links={state} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/2 codes don't have their short URL yet, so they can't be printed/);
    expect(screen.getByRole('button', { name: /open print/i })).toBeDisabled();
    screen.getByRole('button', { name: /try again/i }).click();
    expect(state.retry).toHaveBeenCalled();
  });
  it('shows progress while the short URLs are being made', () => {
    render(<ExportModal open tags={[tag(3, null)]} onClose={() => {}} onPdf={() => {}} links={links([tag(3, null)], { busy: true })} />);
    expect(screen.getByRole('status')).toHaveTextContent(/making the short urls/i);
  });
  it('prints when every code has its short URL', () => {
    render(<ExportModal open tags={[tag(2, 'x.gd/k7m2qx')]} onClose={() => {}} onPdf={() => {}} links={links([])} />);
    expect(screen.getByRole('button', { name: /open print/i })).toBeEnabled();
  });
});
