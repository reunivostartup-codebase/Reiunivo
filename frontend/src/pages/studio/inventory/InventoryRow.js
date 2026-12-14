import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import TagArt from '../../../components/studio/TagArt';
import { STATUS_LABELS, qrFaceOf, shortSizeLabel, sizeLabel } from '../../../constants/products';
import { printedCode } from '../../../utils/qr';
import { assignedText, savedFace } from './tags';

// One code in the QR Inventory table: checkbox, QR thumbnail, details and quick actions.
// `act` holds the row's handlers: { toggle, copyLink, preview, activate, print, assign }, each given the tag.
export default function InventoryRow({ tag, checked, design, act }) {
  const { t } = useTranslation();
  const code = printedCode(tag);
  const label = (c) => t(`studio.inventory.columns.${c}`); // shown beside each value when the table becomes cards
  return (
    <tr className={checked ? 'is-selected' : ''}>
      <td className="inv-check"><input type="checkbox" aria-label={t('studio.inventory.select', { code: tag.code })} checked={checked} onChange={() => act.toggle(tag)} /></td>
      <td className="qr-thumb inv-thumb"><TagArt tag={tag} sizeKey={tag.size} face={qrFaceOf(tag.size)} saved={savedFace(design, tag)} width={38} showCut={false} title={t('studio.inventory.qrFor', { code })} /></td>
      <td className="mono inv-id" data-label={label('qrId')}>{tag.code}</td>
      <td className="inv-url" data-label={label('shortUrl')}><button type="button" className="url-pill mono" onClick={() => act.copyLink(tag)} aria-label={t('studio.inventory.copyLinkFor', { code })} title={t('studio.inventory.copyLink')}>{code}</button></td>
      <td data-label={label('product')} title={sizeLabel(tag.size)}>{shortSizeLabel(tag.size)}</td>
      <td data-label={label('status')}><span className={`status-pill status-pill--${tag.status}`}>{STATUS_LABELS[tag.status] ?? tag.status}</span></td>
      <td data-label={label('assigned')}>{assignedText(tag) ?? <span className="muted">—</span>}</td>
      <td className="muted" data-label={label('batch')}>{tag.batch}</td>
      <td className="inv-actions">
        <span className="row-actions">
          <button type="button" aria-label={t('studio.inventory.previewCode', { code: tag.code })} title={t('studio.inventory.preview')} onClick={() => act.preview(tag)}><Icon name="eye" size={18} /></button>
          <button type="button" aria-label={t('studio.inventory.activateCode', { code: tag.code })} title={t('studio.inventory.activate')} onClick={() => act.activate(tag)} disabled={tag.status !== 'inactive'}><Icon name="power" size={18} /></button>
          <button type="button" aria-label={t('studio.inventory.printCode', { code: tag.code })} title={t('studio.inventory.print')} onClick={() => act.print(tag)}><Icon name="print" size={18} /></button>
          <button type="button" aria-label={t('studio.inventory.assignCode', { code: tag.code })} title={t('studio.inventory.assignToItem')} onClick={() => act.assign(tag)}><Icon name="tag" size={18} /></button>
        </span>
      </td>
    </tr>
  );
}
