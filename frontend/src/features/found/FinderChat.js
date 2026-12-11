import { useTranslation } from 'react-i18next';
import { Button, Card, ChatPanel } from '../../components/common';
import { ROUTES } from '../../constants/routes';
import { getFinderId } from '../../chat/chatClient';

// The finder's chat with the owner. Right after sending (first = that message) it opens with a "sent" confirmation.
export default function FinderChat({ code, name, first }) {
  const { t } = useTranslation();
  return (
    <Card className="stack">
      {first ? (
        <div className="center stack">
          <span className="big-check" aria-hidden="true">✓</span>
          <h2>{t('finder.found.sentTitle')}</h2>
          <p className="muted">{t('finder.found.sentText')}</p>
        </div>
      ) : <h2>{t('finder.found.chatTitle')}</h2>}
      <ChatPanel code={code} finderId={getFinderId()} finderName={name} initialMessage={first} />
      <Button to={ROUTES.HOME} variant="ghost">{t('finder.found.backHome')}</Button>
    </Card>
  );
}
