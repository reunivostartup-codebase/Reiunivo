import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../../components/common';
import { printedCode } from '../../../utils/qr';
import { unclaimed } from './tags';

// "Delete N codes?" for `tags` (null when closed). Deleting can't be undone, and the numbers are never reused,
// so printed copies stay harmless. Codes already linked to an item are listed as kept.
export default function DeleteModal({ tags, onClose, onConfirm }) {
  const { t } = useTranslation();
  const list = tags ?? [];
  const deletable = list.filter(unclaimed);
  const n = deletable.length;
  const linked = list.length - n;
  return (
    <Modal open={!!tags} title={n ? t('studio.inventory.deleteTitle', { count: n, code: n === 1 ? printedCode(deletable[0]) : undefined }) : t('studio.inventory.nothingToDelete')} onClose={onClose}>
      {n > 0 && <p className="muted">{t('studio.inventory.deleteBody', { count: n })}</p>}
      {linked > 0 && <p className="warn">{t('studio.inventory.linkedKept', { count: linked })}</p>}
      <div className="row-btns">
        <Button variant="ghost" onClick={onClose}>{n ? t('studio.inventory.cancel') : t('studio.inventory.ok')}</Button>
        {n > 0 && <Button variant="danger" onClick={onConfirm}>{t('studio.inventory.deleteButton', { count: n })}</Button>}
      </div>
    </Modal>
  );
}
