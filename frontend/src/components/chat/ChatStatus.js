import { useTranslation } from 'react-i18next';

// "● Live  🔒 Private chat…" bar above a conversation. mode: connecting | live | reconnecting (app.chat.<mode>).
// other: 'owner' | 'finder', named through app.chat.party.*.
export default function ChatStatus({ mode, other }) {
  const { t } = useTranslation();
  return (
    <div className="chat-bar">
      <span className={`chat-status chat-status--${mode}`}>{t(`app.chat.${mode}`)}</span>
      <span className="muted small">{t('app.chat.private', { other: t(`app.chat.party.${other}`, { defaultValue: other }) })}</span>
    </div>
  );
}
