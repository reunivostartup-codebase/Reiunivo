import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { chatTime, dayLabel } from './time';

// The scrolling list of bubbles. `me` is 'finder' or 'owner'; whoOf(message) names the other side.
// Keeps the newest message in view, and puts a day divider ("Today", "Yesterday", "3 Dec") between days.
export default function MessageList({ messages, me, whoOf, empty, className = '' }) {
  const { t } = useTranslation();
  const list = useRef(null);
  // Scroll only the list itself (scrollIntoView would also scroll the page).
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [messages.length]);

  let lastDay = '';
  return (
    <ul ref={list} className={`chat-log ${className}`.trim()} aria-live="polite">
      {messages.length === 0 && <li className="chat-empty muted">{empty}</li>}
      {messages.flatMap((m) => {
        const day = dayLabel(m.at);
        const mine = m.from === me;
        const rows = [];
        if (day !== lastDay) { lastDay = day; rows.push(<li key={`day-${m.id}`} className="chat-day" aria-hidden="true"><span>{day}</span></li>); }
        rows.push(
          <li key={m.id} className={`chat-msg ${mine ? 'chat-msg--me' : 'chat-msg--them'}`}>
            <span className="chat-who">{mine ? t('app.chat.you') : whoOf(m)} · {chatTime(m.at)}</span>
            <p>{m.text}</p>
          </li>,
        );
        return rows;
      })}
    </ul>
  );
}
