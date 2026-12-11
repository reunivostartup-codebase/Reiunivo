import { useTranslation } from 'react-i18next';
import { categoryIcon } from '../../constants/products';

// Filter values; each one's label is owner.inboxFilter.<value>.
const SHOW = ['all', 'unread', 'lost'];

// "All | Unread | Lost items" plus a picker for one item. Calls onChange({ show, item }).
export default function InboxFilter({ show, item, items, counts, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="inbox-filter">
      <div className="demo" role="group" aria-label={t('owner.inboxFilter.showGroup')}>
        {SHOW.map((value) => (
          <button key={value} type="button" className="chip" aria-pressed={show === value} onClick={() => onChange({ show: value, item })}>
            {counts[value] ? t('owner.inboxFilter.count', { label: t(`owner.inboxFilter.${value}`), n: counts[value] }) : t(`owner.inboxFilter.${value}`)}
          </button>
        ))}
      </div>
      {items.length > 1 && (
        <select className="inbox-item-select" aria-label={t('owner.inboxFilter.itemLabel')} value={item ?? ''} onChange={(e) => onChange({ show, item: e.target.value || null })}>
          <option value="">{t('owner.inboxFilter.allItems')}</option>
          {items.map((tag) => <option key={tag.code} value={tag.code}>{categoryIcon(tag.item.category)} {tag.item.name}{tag.lostSince ? t('owner.inboxFilter.lostSuffix') : ''}</option>)}
        </select>
      )}
    </div>
  );
}
