import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import { shortSizeLabel } from '../../../constants/products';

// Confirms a just-generated batch (`batch`: its tags) and offers the next steps: activate the Inactive ones, print them all.
// `codes` are all current tags, so statuses stay fresh after activating.
export default function BatchBanner({ batch, codes, onActivate, onPrint, onDismiss }) {
  const { t } = useTranslation();
  const ids = batch.map((tag) => tag.code);
  const inactive = codes.filter((tag) => ids.includes(tag.code) && tag.status === 'inactive');
  const counts = batch.reduce((m, tag) => ({ ...m, [tag.size]: (m[tag.size] ?? 0) + 1 }), {});
  const sizes = Object.entries(counts).map(([size, n]) => t('studio.inventory.bySizeItem', { n, label: shortSizeLabel(size) })).join(', ');
  return (
    <div className="success-banner" role="status">
      <span className="success-icon" aria-hidden="true"><Icon name="check" size={22} /></span>
      <div className="success-text">
        <b>{t('studio.inventory.bannerTitle', { count: batch.length, batch: batch[0]?.batch })}</b>
        <small>{inactive.length ? t('studio.inventory.bannerInactive', { sizes, n: inactive.length }) : t('studio.inventory.bannerAllActive', { sizes })}</small>
      </div>
      {inactive.length > 0 && <button type="button" className="act act--turquoise" onClick={() => onActivate(inactive)}><Icon name="power" size={18} /> {t('studio.inventory.activateAll', { n: inactive.length })}</button>}
      <button type="button" className="act act--lavender" onClick={() => onPrint(ids)}><Icon name="print" size={18} /> {t('studio.inventory.printThese')}</button>
      <button type="button" className="link-btn" onClick={onDismiss}>{t('studio.inventory.dismiss')}</button>
    </div>
  );
}
