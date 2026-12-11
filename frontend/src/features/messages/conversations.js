// Pure helpers that turn the owner's inbox (a flat list of messages) into conversations.
// A conversation is one finder talking about one of the owner's items: tag code + thread id.
import i18n from '../../i18n';

// The id of one conversation: tag code + thread id.
export const conversationKey = (code, threadId) => `${code}~${threadId}`;

const time = (iso) => new Date(iso).getTime();

/**
 * @param messages   oldest first, as GET /api/chats returns them. finderId is the thread id.
 * @param tagsByCode Map of the owner's tags, to attach the item to each conversation.
 * @param readAt     { [conversationKey]: ms } when the owner last read each conversation.
 * @returns conversations, newest activity first:
 *   { key, code, threadId, tag, messages, last, finderName, label, unread }
 */
export function groupConversations(messages, tagsByCode, readAt = {}) {
  const byKey = new Map();
  for (const m of messages) {
    const key = conversationKey(m.code, m.finderId);
    if (!byKey.has(key)) byKey.set(key, { key, code: m.code, threadId: m.finderId, messages: [] });
    byKey.get(key).messages.push(m);
  }

  const perTag = new Map(); // "Finder 1", "Finder 2", … per item, in the order they first wrote
  return [...byKey.values()]
    .map((c) => {
      const n = (perTag.get(c.code) ?? 0) + 1;
      perTag.set(c.code, n);
      const finderName = c.messages.findLast((m) => m.from === 'finder' && m.name)?.name ?? '';
      const seen = readAt[c.key] ?? 0;
      return {
        ...c,
        tag: tagsByCode.get(c.code) ?? null,
        last: c.messages.at(-1),
        finderName,
        label: finderName || i18n.t('owner.conversations.finderLabel', { n }),
        unread: c.messages.filter((m) => m.from === 'finder' && time(m.at) > seen).length,
      };
    })
    .sort((a, b) => time(b.last.at) - time(a.last.at));
}

/** Filters for the inbox: show = all | unread | lost, item = one tag code (optional). */
export function filterConversations(list, { show = 'all', item } = {}) {
  return list.filter((c) => (!item || c.code === item)
    && (show !== 'unread' || c.unread > 0)
    && (show !== 'lost' || Boolean(c.tag?.lostSince)));
}

/** A one-line preview of the last message, for the list. */
export const preview = (c) => `${c.last.from === 'owner' ? i18n.t('owner.conversations.youPrefix') : ''}${c.last.text}`;
