import { describe, expect, it } from 'vitest';
import { getMockLocations } from '../mocks/handlers';
import { sendLocationApi } from './apiCalls';

const status = (p) => p.then(() => 200, (e) => e.status);

describe('POST /api/sendlocation (mock)', () => {
  it('stores a valid position, with or without a tag code', async () => {
    await sendLocationApi({ code: 'RV-000000001', lat: 28.61, lng: 77.21 });
    await sendLocationApi({ code: null, lat: -33.87, lng: 151.21 });
    expect(getMockLocations()).toMatchObject([{ code: 'RV-000000001', lat: 28.61, lng: 77.21 }, { code: null, lat: -33.87, lng: 151.21 }]);
  });

  it('rejects an impossible position or a malformed code with INVALID_LOCATION', async () => {
    for (const bad of [{ code: null, lat: 200, lng: 10 }, { code: null, lat: 10, lng: -181 }, { code: null, lat: 'x', lng: 1 }, { code: 'RV-12', lat: 1, lng: 1 }]) {
      const err = await sendLocationApi(bad).catch((e) => e);
      expect(err.status).toBe(400);
      expect(err.code).toBe('INVALID_LOCATION');
    }
    expect(await status(sendLocationApi({ code: null, lat: 0, lng: 0 }))).toBe(200);
    expect(getMockLocations()).toHaveLength(1);
  });
});
