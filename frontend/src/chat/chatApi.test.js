import { describe, expect, it } from 'vitest';
import { getChatApi, sendChatApi } from '../services/apiCalls';

const CODE = 'RV-000000001'; // active tag owned by u1
const FINDER = 'finder-aaaa-1111';
const OTHER = 'finder-bbbb-2222';
const status = (p) => p.then(() => 200, (e) => e.status);

describe('chat API rules', () => {
  it('a finder only sees their own thread, the owner sees all, and never the finder id', async () => {
    await sendChatApi(CODE, { from: 'finder', finderId: FINDER, name: 'Meera', text: 'Found it' });
    await sendChatApi(CODE, { from: 'finder', finderId: OTHER, text: 'Hello' });

    const mine = await getChatApi(CODE, { finderId: FINDER });
    expect(mine.messages.map((m) => m.text)).toEqual(['Found it']);

    const owner = await getChatApi(CODE, { userId: 'u1' });
    expect(owner.messages).toHaveLength(2);
    expect(JSON.stringify(owner)).not.toContain(FINDER);
    expect(JSON.stringify(owner)).not.toContain(OTHER);
  });

  it('only the owner can read all threads or reply, and only into an existing thread', async () => {
    await sendChatApi(CODE, { from: 'finder', finderId: FINDER, text: 'Found it' });
    expect(await status(getChatApi(CODE))).toBe(403); // no identity
    expect(await status(getChatApi(CODE, { userId: 'u2' }))).toBe(403); // someone else's tag
    expect(await status(sendChatApi(CODE, { from: 'owner', to: 'x', text: 'hi' }, 'u2'))).toBe(403);

    const [first] = (await getChatApi(CODE, { userId: 'u1' })).messages;
    expect(await status(sendChatApi(CODE, { from: 'owner', to: 'nope', text: 'hi' }, 'u1'))).toBe(400);
    const { message } = await sendChatApi(CODE, { from: 'owner', to: first.finderId, text: 'On my way' }, 'u1');
    expect(message.from).toBe('owner');
    expect((await getChatApi(CODE, { finderId: FINDER })).messages.map((m) => m.text)).toEqual(['Found it', 'On my way']);
  });

  it('validates text and ignores fields the browser should not control', async () => {
    expect(await status(sendChatApi(CODE, { from: 'finder', finderId: FINDER, text: '   ' }))).toBe(400);
    expect(await status(sendChatApi(CODE, { from: 'finder', finderId: FINDER, text: 'x'.repeat(1001) }))).toBe(400);
    expect(await status(sendChatApi(CODE, { from: 'finder', finderId: 'short', text: 'hi' }))).toBe(400);
    expect(await status(sendChatApi(CODE, { from: 'admin', finderId: FINDER, text: 'hi' }))).toBe(400);
    expect(await status(sendChatApi('RV-12', { from: 'finder', finderId: FINDER, text: 'hi' }))).toBe(404); // malformed code

    const { message } = await sendChatApi(CODE, { from: 'finder', finderId: FINDER, text: 'ok\u0000\u0007 text', id: 'forged', at: '1999-01-01' });
    expect(message.id).not.toBe('forged');
    expect(message.at).not.toBe('1999-01-01');
    expect(message.text).toBe('ok   text');
  });
});
