import { describe, expect, it } from 'vitest';
import { updateTagApi } from './apiCalls';

const code = (p) => p.then(() => 'ok', (e) => e.code);
const item = { name: 'Gym bag', category: 'Bag', note: 'Thanks!' };

describe('POST /api/tags/:code/update (mock)', () => {
  it('lets the owner change the item, and cleans the values', async () => {
    const { tag } = await updateTagApi('RV-000000002', { name: '  Gym bag  ', category: 'Nonsense', note: 'a\u0000b' }, 'u1');
    expect(tag.item).toEqual({ name: 'Gym bag', category: 'Other', note: 'a b' }); // unknown category -> Other, control chars removed
    expect(tag.status).toBe('active');
    expect(tag.ownerId).toBe('u1');
  });

  it('only the owner can update, and only an active tag that exists', async () => {
    expect(await code(updateTagApi('RV-000000002', item, 'u2'))).toBe('FORBIDDEN'); // someone else's tag
    expect(await code(updateTagApi('RV-000000002', item, undefined))).toBe('FORBIDDEN'); // no identity
    expect(await code(updateTagApi('RV-000000005', item, 'u1'))).toBe('TAG_NOT_ACTIVE'); // not activated yet
    expect(await code(updateTagApi('RV-000000999', item, 'u1'))).toBe('TAG_NOT_FOUND');
  });

  it('needs an item name', async () => {
    expect(await code(updateTagApi('RV-000000002', { name: '   ', category: 'Bag' }, 'u1'))).toBe('INVALID_ITEM_NAME');
  });
});
