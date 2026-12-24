import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const makeShortLinks = vi.fn();
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ makeShortLinks }) }));
const { default: useShortLinks } = await import('./useShortLinks');

const tag = (n, shortUrl = null) => ({ code: `RV-0000000${String(n).padStart(2, '0')}`, shortUrl });

describe('short URLs for a print job', () => {
  it('makes the missing ones right away, 10 codes per request, and nothing for tags that have one', async () => {
    makeShortLinks.mockReset().mockImplementation(async (codes) => codes.map((code) => ({ code, shortUrl: 'is.gd/abcde' })));
    const tags = [tag(1, 'is.gd/zzzzz'), ...Array.from({ length: 12 }, (_, i) => tag(i + 2))];
    const { result } = renderHook(() => useShortLinks(tags));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(makeShortLinks).toHaveBeenCalledTimes(2);
    expect(makeShortLinks.mock.calls[0][0]).toHaveLength(10);
    expect(makeShortLinks.mock.calls.flat(2)).not.toContain('RV-000000001');
    expect(result.current.failed).toBe(false);
  });

  it('reports a refusal once (no retry loop) and tries again when asked', async () => {
    makeShortLinks.mockReset().mockImplementation(async (codes) => codes.map((code) => ({ code, shortUrl: null })));
    const tags = [tag(1), tag(2)];
    const { result, rerender } = renderHook(() => useShortLinks(tags));
    await waitFor(() => expect(result.current.failed).toBe(true));
    rerender();
    expect(makeShortLinks).toHaveBeenCalledTimes(1);
    await act(() => result.current.retry());
    expect(makeShortLinks).toHaveBeenCalledTimes(2);
  });
});
