import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useChat } from '../../chat/useChat';
import { ChatStatus, MessageComposer, MessageList } from '../chat';

// The finder's side of the chat: one anonymous thread with the owner of this tag.
// (Owners chat from their Messages inbox: src/features/messages.)
export default function ChatPanel({ code, finderId, finderName, initialMessage }) {
  const { t } = useTranslation();
  const { messages, mode, send } = useChat({ code, role: 'finder', finderId });
  const ready = mode === 'live';

  // The finder's first note (from the form) goes out as the opening message, once.
  const opened = useRef(false);
  useEffect(() => {
    if (ready && initialMessage && !opened.current) { opened.current = true; send({ text: initialMessage, name: finderName }); }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="chat" aria-label={t('app.chatPanel.label')}>
      <ChatStatus mode={mode} other="owner" />
      <MessageList messages={messages} me="finder" whoOf={() => t('app.chatPanel.owner')} empty={t('app.chatPanel.empty')} />
      <MessageComposer disabled={!ready} onSend={(text) => send({ text, name: finderName })} />
    </div>
  );
}
