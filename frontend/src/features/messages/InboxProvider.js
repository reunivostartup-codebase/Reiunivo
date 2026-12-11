import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useError } from '../../components/common/ErrorDialog';
import { createPoller, messagesKey } from '../../chat/poller';
import { getInboxApi, sendChatApi } from '../../services/apiCalls';
import { groupConversations } from './conversations';
import useReadState from './useReadState';

// The owner's inbox, loaded once for the whole app (the nav badge, My tags, an item page and Messages all read it).
// One request covers every conversation on every item, and polling backs off while nothing changes (chat/poller.js).
const InboxContext = createContext(null);

const EMPTY = { conversations: [], unread: 0, mode: 'connecting', send: async () => {}, markRead: () => {}, forItem: () => [] };

// Loads and polls the logged-in owner's inbox and shares it with everything below.
export function InboxProvider({ children }) {
  const { user, myTags } = useApp();
  const showError = useError();
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('connecting');
  const [readAt, markRead] = useReadState(user.id);
  const poller = useRef(null);

  useEffect(() => {
    const p = createPoller({
      load: () => getInboxApi(user.id),
      key: messagesKey,
      onData: ({ messages: list }) => setMessages(list),
      onStatus: setMode,
    });
    poller.current = p;
    return () => { p.close(); poller.current = null; };
  }, [user.id]);

  const tagsByCode = useMemo(() => new Map(myTags.map((t) => [t.code, t])), [myTags]);
  const conversations = useMemo(() => groupConversations(messages, tagsByCode, readAt), [messages, tagsByCode, readAt]);

  // Reply into one conversation. Shows the message straight away; the popup explains any failure.
  const send = useCallback(async (conversation, text) => {
    try {
      const { message } = await sendChatApi(conversation.code, { from: 'owner', to: conversation.threadId, text }, user.id);
      const saved = { ...message, code: message.code ?? conversation.code };
      setMessages((all) => (all.some((m) => m.id === saved.id) ? all : [...all, saved]));
      markRead(conversation.key, new Date(saved.at).getTime());
      poller.current?.bump(); // the finder may answer soon
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  }, [user.id, showError, markRead]);

  const value = useMemo(() => ({
    conversations,
    unread: conversations.reduce((n, c) => n + c.unread, 0),
    mode,
    send,
    markRead,
    forItem: (code) => conversations.filter((c) => c.code === code),
  }), [conversations, mode, send, markRead]);

  return <InboxContext.Provider value={value}>{children}</InboxContext.Provider>;
}

/** The inbox, or an empty one outside the provider (visitors and admins have no inbox). */
export const useInbox = () => useContext(InboxContext) ?? EMPTY;
