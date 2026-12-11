import { useTranslation } from 'react-i18next';

// Small red "Lost" pill for an item the owner reported missing. Renders nothing for a safe item.
export default function LostBadge({ tag }) {
  const { t } = useTranslation();
  if (!tag?.lostSince) return null;
  return <span className="badge badge--lost">{t('owner.lost.badge')}</span>;
}
