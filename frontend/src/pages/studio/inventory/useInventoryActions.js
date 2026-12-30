import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../../context/AppContext';
import { useError, useToast } from '../../../components/common';
import { printedCode, qrValue } from '../../../utils/qr';
import { unclaimed } from './tags';

// What QR Inventory can do to codes: delete, assign to an item and copy the link. Every code is active/ready
// as soon as it's generated, so there is no separate "activate" action. Each outcome is toasted and kept in
// `result` for the status line under the table.
export default function useInventoryActions({ selected, setSelected }) {
  const { t } = useTranslation();
  const { assign: saveAssignment, deleteTags } = useApp();
  const toast = useToast();
  const showError = useError();
  const [result, setResult] = useState('');
  const report = (text) => { setResult(text); toast(text); };
  const plus = (extra) => (extra ? ` ${extra}` : ''); // appends a second sentence when there is one

  // Only codes nobody has claimed can be deleted; ones linked to an item are kept (the server checks this too).
  const remove = async (list) => {
    const mine = list.filter(unclaimed).map((tag) => tag.code);
    try {
      const { deleted, kept } = await deleteTags(mine);
      setSelected(selected.filter((c) => !deleted.includes(c)));
      const linked = list.length - mine.length + kept.length;
      report(`${t('studio.inventory.deleted', { count: deleted.length })}${plus(linked && t('studio.inventory.keptLinked', { count: linked }))}`);
    } catch (err) {
      setResult(t('studio.inventory.deleteFailed'));
      showError(err, { onRetry: () => remove(list) });
    }
  };

  // Saves { assign, item } for one code. Returns true when saved.
  const assign = async (tag, body) => {
    try {
      await saveAssignment(tag.code, body);
    } catch (err) {
      showError(err);
      return false;
    }
    report(body.assign
      ? t('studio.inventory.assigned', { code: printedCode(tag), item: body.item })
      : t('studio.inventory.unassigned', { code: printedCode(tag) }));
    return true;
  };

  // Copies the code's link; if the clipboard is blocked, shows the link instead.
  const copyLink = async (tag) => {
    try { await navigator.clipboard.writeText(qrValue(tag)); toast(t('studio.inventory.linkCopied', { code: printedCode(tag) })); } catch { toast(qrValue(tag)); }
  };

  return { result, remove, assign, copyLink };
}
