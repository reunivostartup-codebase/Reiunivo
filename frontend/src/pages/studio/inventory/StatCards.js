import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import { STATUS_LABELS } from '../../../constants/products';

// One number with an icon and a label.
function Stat({ icon, tone, value, label }) {
  return (
    <div className="stat">
      <span className={`stat-icon stat-icon--${tone}`}><Icon name={icon} size={24} /></span>
      <span><b>{value.toLocaleString('en-IN')}</b><small>{label}</small></span>
    </div>
  );
}

// The totals above QR Inventory: all codes, then how many are Active, Ready and Inactive.
// count(status) returns how many codes have that status ('all' for every code).
export default function StatCards({ count }) {
  const { t } = useTranslation();
  return (
    <div className="stat-row">
      <Stat icon="inventory" tone="lavender" value={count('all')} label={t('studio.inventory.totalCodes')} />
      <Stat icon="check" tone="turquoise" value={count('active')} label={STATUS_LABELS.active} />
      <Stat icon="layers" tone="lavender" value={count('unassigned')} label={STATUS_LABELS.unassigned} />
      <Stat icon="alert" tone="red" value={count('inactive')} label={STATUS_LABELS.inactive} />
    </div>
  );
}
