import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Modal } from '../../../components/common';
import { ITEM_CATEGORIES } from '../../../constants/products';
import { printedCode } from '../../../utils/qr';

// Pick the item this code will protect before it ships (pre-selected when a customer activates it). "No item" clears it.
// `tag` is the code being assigned, or null when closed. onSave gets { assign: true, item } or { assign: false }.
export default function AssignModal({ tag, onClose, onSave }) {
  const { t } = useTranslation();
  const [item, setItem] = useState('');
  useEffect(() => { setItem(tag?.assignment?.item ?? ''); }, [tag]);

  const submit = (e) => {
    e.preventDefault();
    onSave(item ? { assign: true, item } : { assign: false });
  };

  return (
    <Modal open={!!tag} title={tag ? t('studio.inventory.assignTitle', { code: printedCode(tag) }) : ''} onClose={onClose}>
      {tag && (
        <form className="stack" onSubmit={submit} noValidate>
          {tag.item && <p className="muted small">{t('studio.inventory.ownerUses', { name: tag.item.name })}</p>}
          <Field as="select" label={t('studio.inventory.item')} value={item} onChange={(e) => setItem(e.target.value)}
            hint={t('studio.inventory.itemHint')}>
            <option value="">{t('studio.inventory.noItem')}</option>
            {Object.entries(ITEM_CATEGORIES).map(([name, icon]) => <option key={name} value={name}>{icon} {name}</option>)}
          </Field>
          <div className="row-btns">
            <Button variant="ghost" onClick={onClose}>{t('studio.inventory.cancel')}</Button>
            <Button type="submit">{t('studio.inventory.save')}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
