import { describe, expect, it } from 'vitest';
import { conversationKey, filterConversations, groupConversations } from './conversations';

const msg = (id, code, thread, from, at, extra = {}) => ({ id, code, finderId: thread, from, name: '', text: `m${id}`, at, ...extra });
const tags = new Map([
  ['RV-1', { code: 'RV-1', item: { name: 'Keys' }, lostSince: '2026-12-01T10:00:00Z' }],
  ['RV-2', { code: 'RV-2', item: { name: 'Bag' }, lostSince: null }],
]);
const messages = [
  msg(1, 'RV-1', 't-a', 'finder', '2026-12-10T10:00:00Z', { name: 'Meera' }),
  msg(2, 'RV-2', 't-b', 'finder', '2026-12-10T11:00:00Z'),
  msg(3, 'RV-1', 't-a', 'owner', '2026-12-10T12:00:00Z'),
  msg(4, 'RV-1', 't-c', 'finder', '2026-12-10T09:00:00Z'),
];

describe('inbox conversations', () => {
  it('groups by item + finder, newest activity first, with names and items attached', () => {
    const list = groupConversations(messages, tags);
    expect(list.map((c) => c.key)).toEqual([conversationKey('RV-1', 't-a'), conversationKey('RV-2', 't-b'), conversationKey('RV-1', 't-c')]);
    expect(list[0]).toMatchObject({ label: 'Meera', unread: 1, tag: { item: { name: 'Keys' } } });
    expect(list[0].messages.map((m) => m.id)).toEqual([1, 3]);
    expect(list[1].label).toBe('Finder 1'); // no name given: numbered per item
    expect(list[2].label).toBe('Finder 2');
  });

  it('counts only finder messages newer than when the owner last read', () => {
    const readAt = { [conversationKey('RV-1', 't-a')]: Date.parse('2026-12-10T10:30:00Z') };
    expect(groupConversations(messages, tags, readAt)[0].unread).toBe(0);
  });

  it('filters by unread, lost items and one item', () => {
    const list = groupConversations(messages, tags, { [conversationKey('RV-2', 't-b')]: Date.now() });
    expect(filterConversations(list, { show: 'lost' }).every((c) => c.code === 'RV-1')).toBe(true);
    expect(filterConversations(list, { show: 'unread' }).map((c) => c.code)).toEqual(['RV-1', 'RV-1']);
    expect(filterConversations(list, { item: 'RV-2' })).toHaveLength(1);
  });
});
