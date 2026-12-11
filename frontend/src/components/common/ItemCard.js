import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { tagPath } from '../../constants/routes';
import { categoryIcon, shortSizeLabel } from '../../constants/products';
import { printedCode } from '../../utils/qr';
import LostBadge from '../../features/lost/LostBadge';

// unread: new messages about this item (from the inbox), shown as a count.
export default function ItemCard({ tag, unread = 0 }) {
  const { t } = useTranslation();
  const last = tag.events[0];
  return (
    <Link to={tagPath(tag.code)} className="card item-card">
      <span className="item-icon" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
      <span className="item-body">
        <strong>{tag.item.name} <LostBadge tag={tag} /></strong>
        <small>{printedCode(tag)} · {tag.item.category}</small>
      </span>
      {unread > 0
        ? <span className="unread-count" aria-label={t('app.itemCard.newMessages', { count: unread })}>{unread}</span>
        : last ? <span className="pulse-dot" title={t('app.itemCard.recentlyScanned')}>{t('app.itemCard.scanned')}</span> : <span className="badge">{shortSizeLabel(tag.size)}</span>}
    </Link>
  );
}
