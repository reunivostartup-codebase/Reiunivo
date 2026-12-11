import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { categoryIcon } from '../../constants/products';
import { shortWhen } from '../../components/chat';
import LostBadge from '../lost/LostBadge';
import { preview } from './conversations';

// One row in the inbox: item icon, who wrote and about what, the last message, when, and how many are new.
// index staggers the rows' entrance animation (global.css, "Motion").
export default function ConversationItem({ conversation: c, to, active, index = 0 }) {
  const { t } = useTranslation();
  const item = c.tag?.item;
  return (
    <li style={{ '--i': index }}>
      <Link to={to} className={`convo${active ? ' is-active' : ''}${c.unread ? ' is-unread' : ''}`} aria-current={active ? 'true' : undefined}>
        <span className="item-icon" aria-hidden="true">{categoryIcon(item?.category ?? 'Other')}</span>
        <span className="convo-body">
          <span className="convo-top">
            <strong>{c.label}</strong>
            <time dateTime={c.last.at}>{shortWhen(c.last.at)}</time>
          </span>
          <span className="convo-item">{item?.name ?? c.code} <LostBadge tag={c.tag} /></span>
          <span className="convo-preview">{preview(c)}</span>
        </span>
        {c.unread > 0 && <span key={c.unread} className="unread-count" aria-label={t('owner.conversations.unreadLabel', { n: c.unread })}>{c.unread}</span>}
      </Link>
    </li>
  );
}
