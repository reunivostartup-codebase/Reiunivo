import { useTranslation } from 'react-i18next';
import { Field } from '../../../components/common';
import { PRODUCTS, STATUS_LABELS } from '../../../constants/products';

const STATUS_TABS = ['all', 'active', 'unassigned', 'inactive']; // 'all', then the STATUS_LABELS keys

// QR Inventory's filters: status pills (with counts), a search box, a product picker and an assignment filter.
// `filters` is { q, status, product, assigned }; onChange(patch) updates it.
export default function InventoryFilters({ filters, onChange, count }) {
  const { t } = useTranslation();
  const { q, status, product, assigned } = filters;
  return (
    <>
      <div className="pill-tabs" role="group" aria-label={t('studio.inventory.filterStatus')}>
        {STATUS_TABS.map((k) => (
          <button key={k} type="button" className="pill-tab" aria-pressed={status === k} onClick={() => onChange({ status: k })}>
            {t('studio.inventory.tabCount', { label: k === 'all' ? t('studio.inventory.all') : STATUS_LABELS[k], n: count(k) })}
          </button>
        ))}
      </div>
      <div className="inventory-filters">
        <input className="search" type="search" placeholder={t('studio.inventory.search')} aria-label={t('studio.inventory.searchLabel')} value={q} onChange={(e) => onChange({ q: e.target.value })} />
        <Field as="select" label={t('studio.inventory.product')} value={product} onChange={(e) => onChange({ product: e.target.value })}>
          <option value="all">{t('studio.inventory.allProducts')}</option>
          {Object.entries(PRODUCTS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
        </Field>
        <Field as="select" label={t('studio.inventory.assignmentFilter')} value={assigned ?? 'all'} onChange={(e) => onChange({ assigned: e.target.value })}>
          <option value="all">{t('studio.inventory.allAssignment')}</option>
          <option value="assigned">{t('studio.inventory.assignedOnly')}</option>
          <option value="unassigned">{t('studio.inventory.unassignedOnly')}</option>
        </Field>
      </div>
    </>
  );
}
