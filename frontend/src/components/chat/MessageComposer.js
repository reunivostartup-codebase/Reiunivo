import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';

const MAX = 1000;

// Text box + Send. Enter sends, Shift+Enter adds a new line. onSend(text) gets the trimmed text.
// The default placeholder is app.chat.placeholder.
export default function MessageComposer({ onSend, disabled, placeholder }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const text = draft.trim();

  const submit = (e) => {
    e.preventDefault();
    if (!text || disabled) return;
    onSend(text);
    setDraft('');
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form className="chat-form" onSubmit={submit}>
      <textarea rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder ?? t('app.chat.placeholder')}
        aria-label={t('app.chat.message')} maxLength={MAX} disabled={disabled} />
      <Button type="submit" variant="gold" disabled={disabled || !text}>{t('app.chat.send')}</Button>
    </form>
  );
}
