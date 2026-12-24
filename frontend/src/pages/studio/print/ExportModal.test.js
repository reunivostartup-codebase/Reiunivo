import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../../i18n';
import ExportModal from './ExportModal';

const tag = (n, shortUrl) => ({ code: `RV-00000000${n}`, shortCode: `K7M2QX${n}`, shortUrl, size: 'sticker-square-2', status: 'inactive' });

describe('Print / Download', () => {
  it('warns when some codes would print RV-… because their short URL isn\'t made yet', () => {
    render(<ExportModal open tags={[tag(2, 'v.gd/k7m2q'), tag(3, null), tag(4, null)]} onClose={() => {}} onPdf={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent(/2 of these 3 codes don't have their short URL/);
  });
  it('says nothing when every code has its short URL', () => {
    render(<ExportModal open tags={[tag(2, 'v.gd/k7m2q')]} onClose={() => {}} onPdf={() => {}} />);
    expect(screen.queryByText(/don't have their short URL|doesn't have its short URL/)).not.toBeInTheDocument();
  });
});
