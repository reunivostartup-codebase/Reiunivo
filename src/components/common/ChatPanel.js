import { useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '../../chat/useChat';
import Button from './Button';

const STATUS = {
  connecting: 'Connecting…',
  live: 'Live',
  demo: 'Demo chat',
  reconnecting: 'Reconnecting…',
};

const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

// In-app chat. role="finder": one anonymous thread. role="owner": every finder's thread for this tag.
export default function ChatPanel({ code, role, finderId, finderName, initialMessage }) {
  const { messages, mode, send } = useChat({ code, role, finderId });
  const [draft, setDraft] = useState('');
  const [picked, setPicked] = useState(null);
  const endRef = useRef(null);

  // Owner: group messages by finder so each person gets their own conversation.
  const threads = useMemo(() => {
    const map = new Map();
    for (const m of messages) map.set(m.finderId, [...(map.get(m.finderId) ?? []), m]);
    return [...map.entries()].map(([id, list], i) => ({ id, list, label: [...list].reverse().find((m) => m.from === 'finder' && m.name)?.name || `Finder ${i + 1}` }));
  }, [messages]);

  const active = role === 'owner' ? threads.find((t) => t.id === picked) ?? threads[0] : null;
  const shown = role === 'owner' ? active?.list ?? [] : messages;

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [shown.length]);

  const ready = mode === 'live' || mode === 'demo';

  // The finder's first note (from the form) goes out as the opening message, once.
  const opened = useRef(false);
  useEffect(() => {
    if (ready && initialMessage && !opened.current) { opened.current = true; send({ text: initialMessage, name: finderName }); }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !ready || (role === 'owner' && !active)) return;
    send({ text, name: role === 'finder' ? finderName : '', to: active?.id });
    setDraft('');
  };

  const mine = (m) => m.from === role;

  return (
    <div className="chat" aria-label="Chat">
      <div className="chat-bar">
        <span className={`chat-status chat-status--${mode}`}>{STATUS[mode]}</span>
        {mode === 'demo' && <span className="muted small">Messages stay in this browser and sync across your tabs.</span>}
      </div>

      {role === 'owner' && threads.length > 1 && (
        <div className="demo" role="tablist" aria-label="Conversations">
          {threads.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === active?.id} className="chip" onClick={() => setPicked(t.id)}>{t.label}</button>
          ))}
        </div>
      )}

      <ul className="chat-log" aria-live="polite">
        {shown.length === 0 && <li className="chat-empty muted">{role === 'owner' ? 'No messages yet. When someone finds this item, you can chat here.' : 'Say hello. The owner will see this straight away.'}</li>}
        {shown.map((m) => (
          <li key={m.id} className={`chat-msg ${mine(m) ? 'chat-msg--me' : 'chat-msg--them'}`}>
            <span className="chat-who">{mine(m) ? 'You' : m.from === 'owner' ? 'Owner' : m.name || active?.label || 'Finder'} · {time(m.at)}</span>
            <p>{m.text}</p>
          </li>
        ))}
        <li ref={endRef} aria-hidden="true" />
      </ul>

      <form className="chat-form" onSubmit={submit}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={role === 'owner' && !active ? 'Waiting for a finder…' : 'Type a message'}
          aria-label="Message" maxLength={1000} disabled={!ready || (role === 'owner' && !active)} />
        <Button type="submit" variant="gold" disabled={!ready || !draft.trim()}>Send</Button>
      </form>
    </div>
  );
}
