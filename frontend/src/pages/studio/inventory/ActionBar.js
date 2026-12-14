import { Trans, useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';

// The toolbar under the table, acting on every selected code. Assign works on one code at a time.
// `act` is { preview, activate, print, assign, remove, clear }.
export default function ActionBar({ n, total, act }) {
  const { t } = useTranslation();
  return (
    <div className="action-bar" role="toolbar" aria-label={t('studio.inventory.actionsLabel')}>
      <span className="muted"><Trans i18nKey="studio.inventory.selectedSummary" values={{ n, total }} components={{ b: <b /> }} /></span>
      <button type="button" className="act act--lavender" onClick={act.preview} disabled={!n}><Icon name="eye" size={18} /> {t('studio.inventory.previewN', { n })}</button>
      <button type="button" className="act act--turquoise" onClick={act.activate} disabled={!n}><Icon name="power" size={18} /> {t('studio.inventory.activateN', { n })}</button>
      <button type="button" className="act act--lavender" onClick={act.print} disabled={!n}><Icon name="print" size={18} /> {t('studio.inventory.printN', { n })}</button>
      <button type="button" className="act act--coral" onClick={act.assign} disabled={n !== 1}
        title={n > 1 ? t('studio.inventory.assignOne') : undefined}><Icon name="tag" size={18} /> {t('studio.inventory.assignToItem')}</button>
      <button type="button" className="act act--danger" onClick={act.remove} disabled={!n}><Icon name="trash" size={18} /> {t('studio.inventory.deleteN', { n })}</button>
      <button type="button" className="link-btn" onClick={act.clear} disabled={!n}>{t('studio.inventory.clearSelection')}</button>
    </div>
  );
}
