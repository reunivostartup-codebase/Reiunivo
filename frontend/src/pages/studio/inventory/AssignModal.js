import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Modal } from '../../../components/common';
import { ASSIGN_CONTEXTS, ASSIGN_CONTEXT_LABELS, ITEM_CATEGORIES } from '../../../constants/products';
import { printedCode } from '../../../utils/qr';

// "Assign to Item": No clears any assignment; Yes needs an item name and who it is for (Admin Test or End User).
// The item is pre-selected when a customer activates the code. `tag` is the code being assigned, or null when closed.
// onSave gets { assign: false } or { assign: true, item, context }.
export default function AssignModal({ tag, onClose, onSave }) {
  const { t } = useTranslation();
  const [yes, setYes] = useState(false);
  const [item, setItem] = useState('');
  const [context, setContext] = useState('');
  const [errors, setErrors] = useState({});
  useEffect(() => {
    setYes(!!tag?.assignment?.item);
    setItem(tag?.assignment?.item ?? '');
    setContext(tag?.assignment?.context ?? '');
    setErrors({});
  }, [tag]);

  const submit = (e) => {
    e.preventDefault();
    if (!yes) return onSave({ assign: false });
    const found = {
      ...(!item && { item: t('studio.inventory.chooseItem') }),
      ...(!context && { context: t('studio.inventory.chooseContext') }),
    };
    setErrors(found);
    if (!Object.keys(found).length) onSave({ assign: true, item, context });
  };

  return (
    <Modal open={!!tag} title={tag ? t('studio.inventory.assignTitle', { code: printedCode(tag) }) : ''} onClose={onClose}>
      {tag && (
        <form className="stack" onSubmit={submit} noValidate>
          {tag.item && <p className="muted small">{t('studio.inventory.ownerUses', { name: tag.item.name })}</p>}
          <fieldset className="chips">
            <legend>{t('studio.inventory.assignQuestion')}</legend>
            {[false, true].map((v) => (
              <label key={String(v)} className={`chip ${yes === v ? 'on' : ''}`}>
                <input type="radio" name="assign-yes" checked={yes === v} onChange={() => setYes(v)} />
                {v ? t('studio.inventory.yes') : t('studio.inventory.no')}
              </label>
            ))}
          </fieldset>
          {yes && (
            <>
              <Field as="select" label={t('studio.inventory.item')} value={item} error={errors.item}
                onChange={(e) => setItem(e.target.value)} hint={t('studio.inventory.itemHint')}>
                <option value="">{t('studio.inventory.pickItem')}</option>
                {Object.entries(ITEM_CATEGORIES).map(([name, icon]) => <option key={name} value={name}>{icon} {name}</option>)}
              </Field>
              <fieldset className="chips" aria-describedby={errors.context ? 'assign-context-error' : undefined}>
                <legend>{t('studio.inventory.context')}</legend>
                {ASSIGN_CONTEXTS.map((c) => (
                  <label key={c} className={`chip ${context === c ? 'on' : ''}`}>
                    <input type="radio" name="assign-context" value={c} checked={context === c} onChange={() => setContext(c)} />
                    {ASSIGN_CONTEXT_LABELS[c]}
                  </label>
                ))}
              </fieldset>
              {errors.context && <small id="assign-context-error" className="field-error">{errors.context}</small>}
            </>
          )}
          <div className="row-btns">
            <Button variant="ghost" onClick={onClose}>{t('studio.inventory.cancel')}</Button>
            <Button type="submit">{t('studio.inventory.save')}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
