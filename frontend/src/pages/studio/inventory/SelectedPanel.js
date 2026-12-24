import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import TagArt from '../../../components/studio/TagArt';
import { STATUS_LABELS, qrFaceOf, sizeLabel } from '../../../constants/products';
import { formatDate, printedLink } from '../../../utils/qr';
import { assignedText, lastScanAt, savedFace, unclaimed } from './tags';

// The side panel shown when exactly one code is selected: a large preview, its details and its actions.
// `act` is { preview, activate, print, assign, remove, close }, each given the tag.
export default function SelectedPanel({ tag, design, lostFound, act }) {
  const { t } = useTranslation();
  const scanned = lastScanAt(tag);
  const deletable = unclaimed(tag);
  return (
    <aside className="card selected-panel stack" aria-label={t('studio.inventory.selectedLabel')}>
      <div className="split split--between"><h2 className="h3">{t('studio.inventory.selectedTitle')}</h2>
        <button type="button" className="link-btn" onClick={act.close} aria-label={t('studio.inventory.closeSelected')}>✕</button></div>
      <div className="center"><TagArt tag={tag} sizeKey={tag.size} face={qrFaceOf(tag.size)} saved={savedFace(design, tag)} lostFound={lostFound} width={170} /></div>
      <dl className="facts">
        <dt>{t('studio.inventory.columns.qrId')}</dt><dd className="mono">{tag.code}</dd>
        <dt>{t('studio.inventory.columns.shortUrl')}</dt><dd className="mono">{printedLink(tag)}</dd>
        <dt>{t('studio.inventory.columns.status')}</dt><dd><span className={`status-pill status-pill--${tag.status}`}>{STATUS_LABELS[tag.status]}</span></dd>
        <dt>{t('studio.inventory.columns.product')}</dt><dd>{sizeLabel(tag.size)}</dd>
        <dt>{t('studio.inventory.columns.assigned')}</dt><dd>{assignedText(tag) ?? '—'}</dd>
        <dt>{t('studio.inventory.columns.batch')}</dt><dd>{tag.batch}</dd>
        <dt>{t('studio.inventory.lastScan')}</dt><dd>{scanned ? formatDate(scanned, true) : '—'}</dd>
      </dl>
      <div className="panel-actions">
        <button type="button" className="act act--lavender" onClick={() => act.preview(tag)}><Icon name="eye" size={18} /> {t('studio.inventory.preview')}</button>
        <button type="button" className="act act--turquoise" onClick={() => act.activate(tag)} disabled={tag.status !== 'inactive'}
          title={tag.status !== 'inactive' ? t('studio.inventory.alreadyActiveHint') : undefined}><Icon name="power" size={18} /> {t('studio.inventory.activate')}</button>
        <button type="button" className="act act--lavender" onClick={() => act.print(tag)}><Icon name="print" size={18} /> {t('studio.inventory.print')}</button>
        <button type="button" className="act act--coral" onClick={() => act.assign(tag)}><Icon name="tag" size={18} /> {t('studio.inventory.assign')}</button>
        <button type="button" className="act act--danger" onClick={() => act.remove(tag)} disabled={!deletable}
          title={deletable ? undefined : t('studio.inventory.linkedNoDelete')}><Icon name="trash" size={18} /> {t('studio.inventory.delete')}</button>
      </div>
    </aside>
  );
}
