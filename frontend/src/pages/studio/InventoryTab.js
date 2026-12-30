import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../context/AppContext';
import { Button } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import { parseSize } from '../../constants/products';
import { printedCode } from '../../utils/qr';
import { assignedText } from './inventory/tags';
import ActionBar from './inventory/ActionBar';
import AssignModal from './inventory/AssignModal';
import BatchBanner from './inventory/BatchBanner';
import DeleteModal from './inventory/DeleteModal';
import InventoryFilters from './inventory/InventoryFilters';
import InventoryTable from './inventory/InventoryTable';
import PreviewModal from './inventory/PreviewModal';
import SelectedPanel from './inventory/SelectedPanel';
import StatCards from './inventory/StatCards';
import useInventoryActions from './inventory/useInventoryActions';

// Whether a tag passes the status and product filters and contains the search text.
function matches(tag, { q, status, product, assigned }) {
  if (status !== 'all' && tag.status !== status) return false;
  if (product !== 'all' && parseSize(tag.size).product !== product) return false;
  if (assigned === 'assigned' && !assignedText(tag)) return false;
  if (assigned === 'unassigned' && assignedText(tag)) return false;
  const text = `${tag.code} ${printedCode(tag)} ${tag.shortUrl ?? ''} ${tag.item?.name ?? ''} ${tag.assignment?.item ?? ''} ${tag.batch ?? ''}`.toLowerCase();
  return text.includes(q.trim().toLowerCase());
}

// Every generated code. Select one or many, then Preview, Activate, Print, Assign to Item or Delete.
// The selection lives in Studio so it survives switching sections; onPrint(codes) sends codes to Print Setup.
export default function InventoryTab({ go, lastBatch, clearBatch, selected, setSelected, onPrint }) {
  const { t } = useTranslation();
  const { codes } = useApp();
  const { value: design } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const [filters, setFilters] = useState({ q: '', status: 'all', product: 'all', assigned: 'all' });
  const [previewing, setPreviewing] = useState(null); // codes being previewed
  const [assigning, setAssigning] = useState(null); // the tag in the Assign dialog
  const [deleting, setDeleting] = useState(null); // tags the admin asked to delete, waiting for confirmation
  const closePreview = useCallback(() => setPreviewing(null), []);
  const closeAssign = useCallback(() => setAssigning(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);
  const actions = useInventoryActions({ selected, setSelected });

  const count = (s) => codes.filter((tag) => s === 'all' || tag.status === s).length;
  const rows = useMemo(() => codes.filter((tag) => matches(tag, filters)), [codes, filters]);
  const picked = codes.filter((tag) => selected.includes(tag.code));
  const focus = picked.length === 1 ? picked[0] : null;
  const n = selected.length;

  // Handlers for one tag, shared by the table rows and the selected-code panel.
  const one = {
    preview: (tag) => setPreviewing([tag.code]),
    print: (tag) => onPrint([tag.code]),
    assign: setAssigning,
    remove: (tag) => setDeleting([tag]),
    copyLink: actions.copyLink,
    close: () => setSelected([]),
  };
  const many = {
    preview: () => setPreviewing(selected),
    print: () => onPrint(selected),
    assign: () => setAssigning(picked[0]),
    remove: () => setDeleting(picked),
    clear: () => setSelected([]),
  };
  const saveAssignment = async (body) => {
    if (await actions.assign(assigning, body)) setAssigning(null);
  };

  return (
    <div className="stack">
      <StudioHeader icon="inventory" tone="lavender" title={t('studio.inventory.title')} sub={t('studio.inventory.sub')}>
        <Button variant="gold" onClick={() => go('products')}>{t('studio.inventory.generateBatch')}</Button>
      </StudioHeader>

      {lastBatch && <BatchBanner batch={lastBatch} codes={codes} onPrint={onPrint} onDismiss={clearBatch} />}

      <StatCards count={count} />

      <div className={`inventory-layout ${focus ? 'has-panel' : ''}`}>
        <div className="card inventory-card stack">
          <InventoryFilters filters={filters} onChange={(patch) => setFilters({ ...filters, ...patch })} count={count} />
          <InventoryTable rows={rows} selected={selected} setSelected={setSelected} design={design} act={one} />
          {!rows.length && <p className="muted center">{codes.length ? t('studio.inventory.noMatch') : t('studio.inventory.noCodes')}</p>}
          <ActionBar n={n} total={codes.length} act={many} />
          <p className="muted small" role="status" aria-live="polite">{actions.result}</p>
        </div>

        {focus && <SelectedPanel tag={focus} design={design} lostFound={lostFound} act={one} />}
      </div>

      <DeleteModal tags={deleting} onClose={closeDelete} onConfirm={() => { setDeleting(null); actions.remove(deleting); }} />
      <PreviewModal codes={previewing} all={codes} design={design} lostFound={lostFound} onClose={closePreview} />
      <AssignModal tag={assigning} onClose={closeAssign} onSave={saveAssignment} />
    </div>
  );
}
