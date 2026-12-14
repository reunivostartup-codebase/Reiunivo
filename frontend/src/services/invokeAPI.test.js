import { describe, expect, it } from 'vitest';
import { delay, http, HttpResponse } from 'msw';
import { server } from '../mocks/node';
import invokeAPI, { API_TIMEOUT_MS } from './invokeAPI';

describe('invokeAPI time limit', () => {
  it('gives up on a server that never answers with SERVER_TIMEOUT, instead of waiting forever', async () => {
    server.use(http.get('/api/slow', async () => { await delay('infinite'); return HttpResponse.json({}); }));
    await expect(invokeAPI({ url: '/api/slow', timeoutMs: 50 })).rejects.toMatchObject({ code: 'SERVER_TIMEOUT', status: 0 });
  });

  it('waits out a slow answer that arrives within the limit', async () => {
    server.use(http.get('/api/slow', async () => { await delay(120); return HttpResponse.json({ ok: true }); }));
    await expect(invokeAPI({ url: '/api/slow', timeoutMs: 2000 })).resolves.toEqual({ ok: true });
  });

  it('allows long enough for an idle backend to wake up (seen taking about 100 s)', () => {
    expect(API_TIMEOUT_MS).toBeGreaterThanOrEqual(150_000);
  });
});
