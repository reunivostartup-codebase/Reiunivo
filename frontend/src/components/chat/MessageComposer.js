import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';

const MAX = 1000;

// Text box + Send. Enter sends, Shift+Enter adds a new line. onSend(text) gets the trimmed text.
// When onSend returns a promise that resolves false (the send failed), the text is put back so nothing typed is lost.
// While a send is pending the button is disabled, so a double tap can't send twice.
// The default placeholder is app.chat.placeholder. sendContent replaces the "Send" label (e.g. an icon).
export default function MessageComposer({ onSend, disabled, placeholder, className = '', sendContent }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const text = draft.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!text || disabled || pending) return;
    setDraft('');
    setPending(true);
    try {
      const sent = await onSend(text);
      if (sent === false) setDraft((now) => now || text); // keep the unsent text, unless they already typed more
    } finally {
      setPending(false);
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form className={`chat-form ${className}`.trim()} onSubmit={submit}>
      <textarea rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder ?? t('app.chat.placeholder')}
        aria-label={t('app.chat.message')} maxLength={MAX} disabled={disabled} enterKeyHint="send" />
      <Button type="submit" variant="gold" disabled={disabled || pending || !text} aria-label={sendContent ? t('app.chat.send') : undefined}>
        {sendContent ?? t('app.chat.send')}
      </Button>
    </form>
  );
}
