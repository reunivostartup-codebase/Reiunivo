import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/common';
import { messagesPath } from '../../constants/routes';
import ConversationList from './ConversationList';
import { useInbox } from './InboxProvider';

// On an item's page: who has written about this item (latest 3), and the way into the full Messages inbox.
export default function ItemMessagesCard({ tag }) {
  const { t } = useTranslation();
  const { forItem } = useInbox();
  const convos = forItem(tag.code);
  const unread = convos.reduce((n, c) => n + c.unread, 0);

  return (
    <Card className="stack">
      <div className="split split--between">
        <div>
          <h2 className="h3">{t('owner.itemMessages.title')}</h2>
          <p className="muted small">
            {convos.length ? t('owner.itemMessages.written', { count: convos.length, extra: unread ? t('owner.itemMessages.newSuffix', { n: unread }) : '' }) : t('owner.itemMessages.nobody')}
          </p>
        </div>
        <Button to={messagesPath({ item: tag.code })} variant={unread ? 'primary' : 'ghost'}>
          {unread ? t('owner.itemMessages.openNew', { n: unread }) : t('owner.itemMessages.open')}
        </Button>
      </div>
      {convos.length > 0 && (
        <ConversationList conversations={convos.slice(0, 3)} linkTo={(c) => messagesPath({ item: tag.code, chat: c.key })} />
      )}
    </Card>
  );
}
