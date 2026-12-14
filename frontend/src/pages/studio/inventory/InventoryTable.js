import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import InventoryRow from './InventoryRow';

const COLUMNS = ['qr', 'qrId', 'shortUrl', 'product', 'status', 'assigned', 'batch', 'actions']; // studio.inventory.columns

// The QR Inventory table of the codes that pass the filters (`rows`). The header checkbox selects or clears
// every visible code, and shows a dash when only some are selected. `act` is passed on to each row.
export default function InventoryTable({ rows, selected, setSelected, design, act }) {
  const { t } = useTranslation();
  const visible = rows.map((tag) => tag.code);
  const allVisible = visible.length > 0 && visible.every((c) => selected.includes(c));
  const someVisible = visible.some((c) => selected.includes(c));
  const headBox = useRef(null);
  useEffect(() => { if (headBox.current) headBox.current.indeterminate = someVisible && !allVisible; }, [someVisible, allVisible]);

  const toggle = (tag) => setSelected(selected.includes(tag.code) ? selected.filter((c) => c !== tag.code) : [...selected, tag.code]);
  const toggleAll = () => setSelected(allVisible
    ? selected.filter((c) => !visible.includes(c))
    : [...new Set([...selected, ...visible])]);

  return (
    <div className="table-wrap">
      <table className="inventory">
        <thead>
          <tr>
            <th>
              <label className="select-all">
                <input ref={headBox} type="checkbox" aria-label={t('studio.inventory.selectAll')} checked={allVisible} onChange={toggleAll} disabled={!rows.length} />
                <span className="select-all-text" aria-hidden="true">{t('studio.inventory.selectAll')}</span>
              </label>
            </th>
            {COLUMNS.map((c) => <th key={c}>{t(`studio.inventory.columns.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((tag) => (
            <InventoryRow key={tag.code} tag={tag} checked={selected.includes(tag.code)} design={design} act={{ ...act, toggle }} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
