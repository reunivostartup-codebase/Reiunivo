import { describe, expect, it } from 'vitest';
import { server } from './node';
import { devHandlers } from './handlers';
import { activateTagApi, generateTagsApi, getFoundTagApi, getTagApi, loginApi, markReadyApi, resolveShortApi, saveSettingsApi, sendChatApi, sendLocationApi, signupApi, updateTagApi } from '../services/apiCalls';

// The browser worker for local runs answers 200 to any input; the strict handlers (used by every other test) don't.
describe('devHandlers (local mock worker)', () => {
  it('answers 200 with usable data where the strict mock would refuse', async () => {
    server.use(...devHandlers);
    await expect(loginApi({ email: 'not-an-email', password: '' })).resolves.toHaveProperty('user.id', 'u1');
    await expect(signupApi({})).resolves.toHaveProperty('user');
    await expect(getTagApi('nonsense')).resolves.toHaveProperty('tag.code', 'nonsense');
    await expect(getFoundTagApi('nonsense')).resolves.toHaveProperty('tag.status', 'active');
    await expect(resolveShortApi('???')).resolves.toHaveProperty('code');
    await expect(activateTagApi('RV-000000001', { name: 'Keys' }, 'u1')).resolves.toHaveProperty('tag.status', 'active'); // already linked
    await expect(getTagApi('RV-000000001')).resolves.toHaveProperty('tag.status', 'unassigned'); // linked, but offered as free locally
    await expect(updateTagApi('RV-000000009', {}, 'someone-else')).resolves.toHaveProperty('tag.item.name', 'Item');
    await expect(generateTagsApi([{ size: 'huge', qty: -3 }])).resolves.toMatchObject({ tags: [{ size: 'sticker-square-2', status: 'unassigned' }] });
    await expect(markReadyApi(['bad'])).resolves.toHaveProperty('tags');
    await expect(saveSettingsApi('nope', null)).resolves.toEqual({ value: null });
    await expect(sendChatApi('RV-000000001', { from: 'nobody', text: '' })).resolves.toHaveProperty('message.id');
    await expect(sendLocationApi({ code: 'x', lat: 999, lng: 0 })).resolves.toEqual({ ok: true });
  });

  it('keeps the normal answers when the input is fine', async () => {
    server.use(...devHandlers);
    const { tags } = await generateTagsApi([{ size: 'keychain-2', qty: 2 }], 'a1');
    expect(tags.map((t) => t.size)).toEqual(['keychain-2', 'keychain-2']);
  });
});
