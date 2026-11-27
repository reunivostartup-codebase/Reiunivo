import { useCallback, useEffect, useRef, useState } from 'react';
import { openChat } from './chatClient';

// Subscribes a component to a tag's chat. `mode` is 'connecting' | 'live' | 'demo' | 'reconnecting'.
export function useChat({ code, role, finderId }) {
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('connecting');
  const chat = useRef(null);

  useEffect(() => {
    setMessages([]); setMode('connecting');
    const c = openChat({ code, role, finderId });
    chat.current = c;
    const off = c.subscribe((e) => {
      if (e.type === 'status') setMode(e.mode);
      if (e.type === 'history') setMessages(e.messages);
      if (e.type === 'message') setMessages((all) => (all.some((m) => m.id === e.message.id) ? all : [...all, e.message]));
    });
    return () => { off(); c.close(); chat.current = null; };
  }, [code, role, finderId]);

  const send = useCallback((msg) => chat.current?.send(msg), []);
  return { messages, mode, send };
}
