import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { chatTime, dayLabel } from './time';

// How close to the bottom (px) still counts as "reading the newest messages".
const NEAR_BOTTOM = 80;
// Web links in a message (Report Found sends a map link). Only http(s), so no other kind of link can be made clickable.
const LINK = /(https?:\/\/[^\s<>"]+)/g;

// Message text with its web links made tappable (opened in a new tab, without giving that page access to ours).
function Text({ text }) {
  const parts = String(text).split(LINK);
  return parts.map((part, i) => (i % 2 === 1
    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
    : <Fragment key={i}>{part}</Fragment>));
}

// The scrolling list of bubbles. `me` is 'finder' or 'owner'; whoOf(message) names the other side.
// Shows new messages as they come, but doesn't jump to the bottom while someone is reading older ones
// (except for their own new message). Puts a day divider ("Today", "Yesterday", "3 Dec") between days.
// sentMark: shows a ✓ on your own messages (they are only listed once the server saved them).
export default function MessageList({ messages, me, whoOf, empty, className = '', sentMark = false }) {
  const { t } = useTranslation();
  const list = useRef(null);
  const nearBottom = useRef(true);
  const last = messages.at(-1);

  // Remember whether the reader is at the bottom before the list grows.
  useEffect(() => {
    const el = list.current;
    if (!el) return undefined;
    const onScroll = () => { nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM; };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  // Scroll only the list itself (scrollIntoView would also scroll the page).
  useLayoutEffect(() => {
    const el = list.current;
    if (el && (nearBottom.current || last?.from === me)) { el.scrollTop = el.scrollHeight; nearBottom.current = true; }
  }, [messages.length, last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
            <span className="chat-who">{mine ? t('app.chat.you') : whoOf(m)} · {chatTime(m.at)}
              {mine && sentMark && <span className="chat-sent" aria-label={t('app.chat.sent')}> ✓</span>}
            </span>
            <p><Text text={m.text} /></p>
          </li>,
        );
        return rows;
      })}
    </ul>
  );
}
