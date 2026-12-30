import { useTranslation } from 'react-i18next';
import { Menu } from '../../../components/common';
import TagArt from '../../../components/studio/TagArt';
import { STATUS_LABELS, qrFaceOf, shortSizeLabel, sizeLabel } from '../../../constants/products';
import { formatDate, printedCode } from '../../../utils/qr';
import { assignedText, savedFace, unclaimed } from './tags';

// One code in the QR Inventory table: checkbox, QR thumbnail, details and a kebab menu of actions.
// `act` holds the row's handlers: { toggle, copyLink, preview, print, assign, remove }, each given the tag.
export default function InventoryRow({ tag, checked, design, act }) {
  const { t } = useTranslation();
  const code = printedCode(tag);
  const label = (c) => t(`studio.inventory.columns.${c}`); // shown beside each value when the table becomes cards
  const assigned = assignedText(tag);
  const deletable = unclaimed(tag);
  return (
    <tr className={checked ? 'is-selected' : ''}>
      <td className="inv-check"><input type="checkbox" aria-label={t('studio.inventory.select', { code: tag.code })} checked={checked} onChange={() => act.toggle(tag)} /></td>
      <td className="qr-thumb inv-thumb"><TagArt tag={tag} sizeKey={tag.size} face={qrFaceOf(tag.size)} saved={savedFace(design, tag)} width={38} showCut={false} title={t('studio.inventory.qrFor', { code })} /></td>
      <td className="mono inv-id" data-label={label('qrId')}>{tag.code}</td>
      <td className="inv-url" data-label={label('shortUrl')}><button type="button" className="url-pill mono" onClick={() => act.copyLink(tag)} aria-label={t('studio.inventory.copyLinkFor', { code })} title={t('studio.inventory.copyLink')}>{code}</button></td>
      <td data-label={label('product')} title={sizeLabel(tag.size)}>{shortSizeLabel(tag.size)}</td>
      <td data-label={label('status')}><span className={`status-pill status-pill--${tag.status}`}>{STATUS_LABELS[tag.status] ?? tag.status}</span></td>
      <td data-label={label('assigned')}>{assigned ?? <span className="muted">—</span>}</td>
      <td className="muted" data-label={label('userName')}>{tag.item?.name ?? tag.assignment?.item ?? <span className="muted">—</span>}</td>
      <td className="muted" data-label={label('createdAt')}>{tag.createdAt ? formatDate(tag.createdAt) : <span className="muted">—</span>}</td>
      <td className="muted" data-label={label('batch')}>{tag.batch}</td>
      <td className="inv-actions">
        <Menu label={t('studio.inventory.rowActions', { code: tag.code })} items={[
          { key: 'preview', icon: 'eye', label: t('studio.inventory.preview'), onSelect: () => act.preview(tag) },
          { key: 'print', icon: 'print', label: t('studio.inventory.print'), onSelect: () => act.print(tag) },
          { key: 'assign', icon: 'tag', label: assigned ? t('studio.inventory.updateAssignment') : t('studio.inventory.assignToItem'), onSelect: () => act.assign(tag) },
          deletable && { key: 'delete', icon: 'trash', label: t('studio.inventory.delete'), danger: true, onSelect: () => act.remove(tag) },
        ]} />
      </td>
    </tr>
  );
}
