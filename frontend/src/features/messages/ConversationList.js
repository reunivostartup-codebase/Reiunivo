import { useTranslation } from 'react-i18next';
import ConversationItem from './ConversationItem';

// The list of conversations. linkTo(conversation) gives each row's URL; activeKey highlights the open one.
export default function ConversationList({ conversations, activeKey, linkTo, empty }) {
  const { t } = useTranslation();
  if (!conversations.length) return <p className="muted small inbox-empty">{empty}</p>;
  return (
    <ul className="convo-list" aria-label={t('owner.conversations.listLabel')}>
      {conversations.map((c, i) => <ConversationItem key={c.key} index={i} conversation={c} to={linkTo(c)} active={c.key === activeKey} />)}
    </ul>
  );
}
