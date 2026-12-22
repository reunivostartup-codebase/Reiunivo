import { useCallback, useEffect, useRef, useState } from 'react';
import { useError } from '../components/common/ErrorDialog';
import { useApp } from '../context/AppContext';
import { openChat } from './chatClient';

// Subscribes a component to a tag's chat. `mode` is 'connecting' | 'live' | 'reconnecting'.
export function useChat({ code, role, finderId }) {
  const { user } = useApp();
  const showError = useError();
  const userId = role === 'owner' ? user?.id : undefined; // the owner proves who they are to the API
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('connecting');
  const chat = useRef(null);

  useEffect(() => {
    setMessages([]); setMode('connecting');
    const c = openChat({ code, role, finderId, userId });
    chat.current = c;
    const off = c.subscribe((e) => {
      if (e.type === 'status') setMode(e.mode);
      if (e.type === 'error') showError(e.error);
      if (e.type === 'history') setMessages(e.messages);
      if (e.type === 'message') setMessages((all) => (all.some((m) => m.id === e.message.id) ? all : [...all, e.message]));
    });
    return () => { off(); c.close(); chat.current = null; };
  }, [code, role, finderId, userId, showError]);

  // Resolves true once the server saved the message, false when it failed (the error popup is already shown).
  const send = useCallback((msg) => chat.current?.send(msg) ?? Promise.resolve(false), []);
  // A message saved through another call (Report Found): show it now, and look for replies at the fast rate.
  const add = useCallback((message) => {
    setMessages((all) => (all.some((m) => m.id === message.id) ? all : [...all, message]));
    chat.current?.refresh();
  }, []);
  return { messages, mode, send, add };
}
