import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import { shortSizeLabel } from '../../../constants/products';

// Confirms a just-generated batch (`batch`: its tags, already active and ready to use) and offers to print them.
export default function BatchBanner({ batch, onPrint, onDismiss }) {
  const { t } = useTranslation();
  const ids = batch.map((tag) => tag.code);
  const counts = batch.reduce((m, tag) => ({ ...m, [tag.size]: (m[tag.size] ?? 0) + 1 }), {});
  const sizes = Object.entries(counts).map(([size, n]) => t('studio.inventory.bySizeItem', { n, label: shortSizeLabel(size) })).join(', ');
  return (
    <div className="success-banner" role="status">
      <span className="success-icon" aria-hidden="true"><Icon name="check" size={22} /></span>
      <div className="success-text">
        <b>{t('studio.inventory.bannerTitle', { count: batch.length, batch: batch[0]?.batch })}</b>
        <small>{t('studio.inventory.bannerAllActive', { sizes })}</small>
      </div>
      <button type="button" className="act act--lavender" onClick={() => onPrint(ids)}><Icon name="print" size={18} /> {t('studio.inventory.printThese')}</button>
      <button type="button" className="link-btn" onClick={onDismiss}>{t('studio.inventory.dismiss')}</button>
    </div>
  );
}
