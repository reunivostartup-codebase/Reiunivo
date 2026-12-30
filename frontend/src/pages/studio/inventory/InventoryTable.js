import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../../../components/studio/Icon';
import InventoryRow from './InventoryRow';

const COLUMNS = ['qr', 'qrId', 'shortUrl', 'product', 'status', 'assigned', 'userName', 'createdAt', 'batch']; // studio.inventory.columns

// A header checkbox for one group of codes (all rows, or one batch): checked/indeterminate/unchecked.
function GroupCheckbox({ codes, selected, setSelected, label }) {
  const ref = useRef(null);
  const all = codes.length > 0 && codes.every((c) => selected.includes(c));
  const some = codes.some((c) => selected.includes(c));
  useEffect(() => { if (ref.current) ref.current.indeterminate = some && !all; }, [some, all]);
  const toggle = () => setSelected(all ? selected.filter((c) => !codes.includes(c)) : [...new Set([...selected, ...codes])]);
  return <input ref={ref} type="checkbox" aria-label={label} checked={all} onChange={toggle} disabled={!codes.length} />;
}

// The QR Inventory table of the codes that pass the filters (`rows`), grouped by generation batch with a
// collapsible header per batch. The header checkbox (and each batch's own) selects or clears its codes.
export default function InventoryTable({ rows, selected, setSelected, design, act }) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(() => new Set());
  const visible = rows.map((tag) => tag.code);
  const toggle = (tag) => setSelected(selected.includes(tag.code) ? selected.filter((c) => c !== tag.code) : [...selected, tag.code]);

  const groups = useMemo(() => {
    const byBatch = new Map();
    for (const tag of rows) {
      const key = tag.batch || t('studio.inventory.noBatch');
      if (!byBatch.has(key)) byBatch.set(key, []);
      byBatch.get(key).push(tag);
    }
    return [...byBatch.entries()];
  }, [rows, t]);

  const toggleCollapsed = (batch) => setCollapsed((s) => {
    const next = new Set(s);
    if (next.has(batch)) next.delete(batch); else next.add(batch);
    return next;
  });

  return (
    <div className="table-wrap">
      <table className="inventory">
        <thead>
          <tr>
            <th>
              <label className="select-all">
                <GroupCheckbox codes={visible} selected={selected} setSelected={setSelected} label={t('studio.inventory.selectAll')} />
                <span className="select-all-text" aria-hidden="true">{t('studio.inventory.selectAll')}</span>
              </label>
            </th>
            {COLUMNS.map((c) => <th key={c}>{t(`studio.inventory.columns.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {groups.map(([batch, tags]) => {
            const isCollapsed = collapsed.has(batch);
            const codes = tags.map((tag) => tag.code);
            return (
              <Fragment key={batch}>
                <tr className="batch-group-row">
                  <td colSpan={COLUMNS.length + 1}>
                    <div className="batch-group-head">
                      <button type="button" className={`batch-chevron ${isCollapsed ? 'collapsed' : ''}`}
                        aria-expanded={!isCollapsed} aria-label={t('studio.inventory.toggleBatch', { batch })}
                        onClick={() => toggleCollapsed(batch)}>
                        <Icon name="chevron" size={16} />
                      </button>
                      <GroupCheckbox codes={codes} selected={selected} setSelected={setSelected} label={t('studio.inventory.selectBatch', { batch })} />
                      <span>{t('studio.inventory.batchHeading', { batch, count: tags.length })}</span>
                    </div>
                  </td>
                </tr>
                {!isCollapsed && tags.map((tag) => (
                  <InventoryRow key={tag.code} tag={tag} checked={selected.includes(tag.code)} design={design} act={{ ...act, toggle }} />
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
