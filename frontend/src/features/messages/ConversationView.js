import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { categoryIcon } from '../../constants/products';
import { tagPath } from '../../constants/routes';
import { ChatStatus, MessageComposer, MessageList } from '../../components/chat';
import LostBadge from '../lost/LostBadge';
import { useInbox } from './InboxProvider';

// One open conversation: who and which item, the messages, and the reply box.
// Opening it (and every new message while it is open) marks it read.
export default function ConversationView({ conversation: c, backTo }) {
  const { t } = useTranslation();
  const { mode, send, markRead } = useInbox();
  const item = c.tag?.item;

  useEffect(() => { markRead(c.key, new Date(c.last.at).getTime()); }, [c.key, c.last.at, markRead]);

  return (
    <div className="convo-view">
      <header className="convo-head">
        <Link to={backTo} className="convo-back" aria-label={t('owner.conversationView.back')}>←</Link>
        <span className="item-icon" aria-hidden="true">{categoryIcon(item?.category ?? 'Other')}</span>
        <div className="convo-head-text">
          <h2 className="h3">{c.label}</h2>
          <p className="muted small">{t('owner.conversationView.about')} <Link to={tagPath(c.code)}>{item?.name ?? c.code}</Link> <LostBadge tag={c.tag} /></p>
        </div>
        <Link to={tagPath(c.code)} className="btn btn--ghost convo-item-link">{t('owner.conversationView.viewItem')}</Link>
      </header>
      <ChatStatus mode={mode} other="finder" />
      <MessageList className="chat-log--fill" messages={c.messages} me="owner" whoOf={() => c.label} empty={t('owner.conversationView.empty')} />
      <MessageComposer disabled={mode === 'connecting'} placeholder={t('owner.conversationView.replyTo', { name: c.label })} onSend={(text) => send(c, text)} />
    </div>
  );
}
