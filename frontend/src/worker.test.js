import { describe, expect, it, vi } from 'vitest';
import worker, { movedTo } from '../worker';

const env = { PUBLIC_URL: 'https://reunivo.app', REDIRECT_FROM: 'reunivo.reunivostartup.workers.dev, old.example.com', API_ORIGIN: 'https://api.example.com' };
const at = (href) => movedTo(new URL(href), env);

describe('moving to a new domain: printed QRs with the old address still work', () => {
  it('sends QR links on the old domain to the same path on the new one', () => {
    expect(at('https://reunivo.reunivostartup.workers.dev/s/K7M2QXP')).toBe('https://reunivo.app/s/K7M2QXP');
    expect(at('https://reunivo.reunivostartup.workers.dev/?qrId=RV-000000001')).toBe('https://reunivo.app/?qrId=RV-000000001');
    expect(at('https://OLD.example.com/scanFoundQr/RV-000000001')).toBe('https://reunivo.app/scanFoundQr/RV-000000001');
  });

  it('leaves the new domain, unlisted hosts (local runs, previews), the API and an unset PUBLIC_URL alone', () => {
    expect(at('https://reunivo.app/s/K7M2QXP')).toBeNull();
    expect(at('http://localhost:8787/s/K7M2QXP')).toBeNull();
    expect(at('https://abc123-reunivo.reunivostartup.workers.dev/s/K7M2QXP')).toBeNull();
    expect(at('https://reunivo.reunivostartup.workers.dev/api/s/K7M2QXP')).toBeNull();
    expect(movedTo(new URL('https://old.example.com/s/K7M2QXP'), { REDIRECT_FROM: 'old.example.com' })).toBeNull();
  });

  it('answers with a temporary redirect before anything else', async () => {
    const assets = { fetch: vi.fn() };
    const res = await worker.fetch(new Request('https://old.example.com/s/K7M2QXP'), { ...env, ASSETS: assets });
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://reunivo.app/s/K7M2QXP');
    expect(assets.fetch).not.toHaveBeenCalled();
  });
});
