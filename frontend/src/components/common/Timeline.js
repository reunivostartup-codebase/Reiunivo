import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/qr';

// texts: app.timeline.*
export default function Timeline({ events }) {
  const { t } = useTranslation();
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i} className={`timeline-${e.type}`}>
          <strong>{e.type === 'message' ? t('app.timeline.message', { finder: e.finder || t('app.timeline.aFinder') }) : t('app.timeline.scanned')}</strong>
          <small>{formatDate(e.at, true)}{e.place && ` · ${e.place}`}</small>
          {e.text && <blockquote>{t('app.timeline.quote', { text: e.text })}</blockquote>}
        </li>
      ))}
    </ol>
  );
}
