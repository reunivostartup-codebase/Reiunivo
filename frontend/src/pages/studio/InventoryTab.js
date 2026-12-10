import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Button, Field, Modal, useError, useToast } from '../../components/common';
import Icon from '../../components/studio/Icon';
import StudioHeader from '../../components/studio/StudioHeader';
import TagArt from '../../components/studio/TagArt';
import useSettings from '../../hooks/useSettings';
import { ASSIGN_CONTEXTS, ITEM_CATEGORIES, PRODUCTS, STATUS_LABELS, designKey, parseSize, shortSizeLabel, sizeLabel } from '../../constants/products';
import { formatDate, printedCode, qrValue } from '../../utils/qr';

const PREVIEW_MAX = 12;
const STATUS_TABS = [['all', 'All'], ['active', 'In use'], ['unassigned', 'Ready'], ['inactive', 'Inactive']];
const qrFaceOf = (t) => (PRODUCTS[parseSize(t.size).product].faces.includes('back') ? 'back' : 'front');
const assignedText = (t) => (t.item ? `${t.item.name} (owner)` : t.assignment ? `${t.assignment.item} · ${ASSIGN_CONTEXTS[t.assignment.context]}` : null);

// Every generated code. Select one or many, then Preview, Activate, Print or Assign to Item.
export default function InventoryTab({ go, lastBatch, clearBatch, selected, setSelected, onPrint }) {
  const { codes, markReady, assign } = useApp();
  const toast = useToast();
  const showError = useError();
  const { value: design } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [product, setProduct] = useState('all');
  const [previewing, setPreviewing] = useState(null); // codes being previewed
  const [assigning, setAssigning] = useState(null);
  const [result, setResult] = useState('');
  const closePreview = useCallback(() => setPreviewing(null), []);
  const closeAssign = useCallback(() => setAssigning(null), []);

  const count = (s) => codes.filter((t) => s === 'all' || t.status === s).length;
  const rows = useMemo(() => codes.filter((t) => {
    if (status !== 'all' && t.status !== status) return false;
    if (product !== 'all' && parseSize(t.size).product !== product) return false;
    const text = `${t.code} ${printedCode(t)} ${t.item?.name ?? ''} ${t.assignment?.item ?? ''} ${t.batch ?? ''}`.toLowerCase();
    return text.includes(q.trim().toLowerCase());
  }), [codes, q, status, product]);

  const picked = codes.filter((t) => selected.includes(t.code));
  const visibleCodes = rows.map((t) => t.code);
  const allVisible = visibleCodes.length > 0 && visibleCodes.every((c) => selected.includes(c));
  const someVisible = visibleCodes.some((c) => selected.includes(c));
  const headBox = useRef(null);
  useEffect(() => { if (headBox.current) headBox.current.indeterminate = someVisible && !allVisible; }, [someVisible, allVisible]);

  const toggle = (code) => setSelected(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code]);
  const toggleAll = () => setSelected(allVisible
    ? selected.filter((c) => !visibleCodes.includes(c))
    : [...new Set([...selected, ...visibleCodes])]);

  const report = (text) => { setResult(text); toast(text); };
  const designFor = (t) => design[designKey(t.size)]?.[qrFaceOf(t)];

  const activate = async (list) => {
    const inactive = list.filter((t) => t.status === 'inactive').map((t) => t.code);
    const already = list.length - inactive.length;
    if (!inactive.length) return report(`Nothing to activate: ${already === 1 ? 'that code is' : `all ${already} codes are`} already active.`);
    try {
      const done = await markReady(inactive);
      report(`${done.length} ${done.length === 1 ? 'code' : 'codes'} activated.${already ? ` ${already} ${already === 1 ? 'was' : 'were'} already active.` : ''}`);
    } catch (err) {
      setResult('Activation failed. Nothing was changed.');
      showError(err, { onRetry: () => activate(list) });
    }
  };

  const copyLink = async (t) => {
    try { await navigator.clipboard.writeText(qrValue(t)); toast(`Link for ${printedCode(t)} copied`); } catch { toast(qrValue(t)); }
  };

  const focus = picked.length === 1 ? picked[0] : null;
  const n = selected.length;

  return (
    <div className="stack">
      <StudioHeader icon="inventory" tone="lavender" title="QR Inventory" sub="Manage, preview, activate, print and assign your Reunivo QR codes.">
        <Button variant="gold" onClick={() => go('products')}>+ Generate QR Batch</Button>
      </StudioHeader>

      {lastBatch && <BatchBanner batch={lastBatch} codes={codes} onActivate={activate} onPrint={onPrint} onDismiss={clearBatch} />}

      <div className="stat-row">
        <Stat icon="inventory" tone="lavender" value={count('all')} label="Total QR Codes" />
        <Stat icon="check" tone="turquoise" value={count('active')} label="In use" />
        <Stat icon="layers" tone="lavender" value={count('unassigned')} label="Ready" />
        <Stat icon="alert" tone="red" value={count('inactive')} label="Inactive" />
      </div>

      <div className={`inventory-layout ${focus ? 'has-panel' : ''}`}>
        <div className="card inventory-card stack">
          <div className="pill-tabs" role="group" aria-label="Filter by status">
            {STATUS_TABS.map(([k, label]) => (
              <button key={k} type="button" className="pill-tab" aria-pressed={status === k} onClick={() => setStatus(k)}>{label} ({count(k)})</button>
            ))}
          </div>
          <div className="inventory-filters">
            <input className="search" type="search" placeholder="Search by QR ID, Short URL or assigned item…" aria-label="Search codes" value={q} onChange={(e) => setQ(e.target.value)} />
            <Field as="select" label="Product" value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="all">All products</option>
              {Object.entries(PRODUCTS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </Field>
          </div>

          <div className="table-wrap">
            <table className="inventory">
              <thead>
                <tr>
                  <th><input ref={headBox} type="checkbox" aria-label="Select all shown codes" checked={allVisible} onChange={toggleAll} disabled={!rows.length} /></th>
                  <th>QR</th><th>QR ID</th><th>Short URL</th><th>Product</th><th>Status</th><th>Assigned item</th><th>Batch</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.code} className={selected.includes(t.code) ? 'is-selected' : ''}>
                    <td><input type="checkbox" aria-label={`Select ${t.code}`} checked={selected.includes(t.code)} onChange={() => toggle(t.code)} /></td>
                    <td className="qr-thumb"><TagArt tag={t} sizeKey={t.size} face={qrFaceOf(t)} saved={designFor(t)} width={38} showCut={false} title={`QR for ${printedCode(t)}`} /></td>
                    <td className="mono">{t.code}</td>
                    <td><button type="button" className="url-pill mono" onClick={() => copyLink(t)} aria-label={`Copy link for ${printedCode(t)}`} title="Copy the QR link">{printedCode(t)}</button></td>
                    <td title={sizeLabel(t.size)}>{shortSizeLabel(t.size)}</td>
                    <td><span className={`status-pill status-pill--${t.status}`}>{STATUS_LABELS[t.status] ?? t.status}</span></td>
                    <td>{assignedText(t) ?? <span className="muted">—</span>}</td>
                    <td className="muted">{t.batch}</td>
                    <td>
                      <span className="row-actions">
                        <button type="button" aria-label={`Preview ${t.code}`} title="Preview" onClick={() => setPreviewing([t.code])}><Icon name="eye" size={18} /></button>
                        <button type="button" aria-label={`Activate ${t.code}`} title="Activate" onClick={() => activate([t])} disabled={t.status !== 'inactive'}><Icon name="power" size={18} /></button>
                        <button type="button" aria-label={`Print ${t.code}`} title="Print" onClick={() => onPrint([t.code])}><Icon name="print" size={18} /></button>
                        <button type="button" aria-label={`Assign ${t.code}`} title="Assign to Item" onClick={() => setAssigning(t)}><Icon name="tag" size={18} /></button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <p className="muted center">{codes.length ? 'No codes match these filters.' : 'No codes yet. Generate some in Products.'}</p>}

          <div className="action-bar" role="toolbar" aria-label="Actions for selected codes">
            <span className="muted"><b>{n}</b> selected · {codes.length} total</span>
            <button type="button" className="act act--lavender" onClick={() => setPreviewing(selected)} disabled={!n}><Icon name="eye" size={18} /> Preview ({n})</button>
            <button type="button" className="act act--turquoise" onClick={() => activate(picked)} disabled={!n}><Icon name="power" size={18} /> Activate ({n})</button>
            <button type="button" className="act act--lavender" onClick={() => onPrint(selected)} disabled={!n}><Icon name="print" size={18} /> Print ({n})</button>
            <button type="button" className="act act--coral" onClick={() => setAssigning(picked[0])} disabled={n !== 1}
              title={n > 1 ? 'A code can be assigned to one item only. Select a single code.' : undefined}><Icon name="tag" size={18} /> Assign to Item</button>
            <button type="button" className="link-btn" onClick={() => setSelected([])} disabled={!n}>Clear Selection</button>
          </div>
          <p className="muted small" role="status" aria-live="polite">{result}</p>
        </div>

        {focus && (
          <aside className="card selected-panel stack" aria-label="Selected QR code">
            <div className="split split--between"><h2 className="h3">Selected QR Code</h2>
              <button type="button" className="link-btn" onClick={() => setSelected([])} aria-label="Close selected code">✕</button></div>
            <div className="center"><TagArt tag={focus} sizeKey={focus.size} face={qrFaceOf(focus)} saved={designFor(focus)} lostFound={lostFound} width={170} /></div>
            <dl className="facts">
              <dt>QR ID</dt><dd className="mono">{focus.code}</dd>
              <dt>Short URL</dt><dd className="mono">{printedCode(focus)}</dd>
              <dt>Status</dt><dd><span className={`status-pill status-pill--${focus.status}`}>{STATUS_LABELS[focus.status]}</span></dd>
              <dt>Product</dt><dd>{sizeLabel(focus.size)}</dd>
              <dt>Assigned item</dt><dd>{assignedText(focus) ?? '—'}</dd>
              <dt>Batch</dt><dd>{focus.batch}</dd>
              <dt>Last scan</dt><dd>{focus.events?.find((e) => e.type === 'scan') ? formatDate(focus.events.find((e) => e.type === 'scan').at, true) : '—'}</dd>
            </dl>
            <div className="panel-actions">
              <button type="button" className="act act--lavender" onClick={() => setPreviewing([focus.code])}><Icon name="eye" size={18} /> Preview</button>
              <button type="button" className="act act--turquoise" onClick={() => activate([focus])}><Icon name="power" size={18} /> Activate</button>
              <button type="button" className="act act--lavender" onClick={() => onPrint([focus.code])}><Icon name="print" size={18} /> Print</button>
              <button type="button" className="act act--coral" onClick={() => setAssigning(focus)}><Icon name="tag" size={18} /> Assign</button>
            </div>
          </aside>
        )}
      </div>

      <PreviewModal codes={previewing} all={codes} design={design} lostFound={lostFound} onClose={closePreview} />

      <AssignModal tag={assigning} onClose={closeAssign} onSave={async (body) => {
        try {
          await assign(assigning.code, body);
        } catch (err) {
          return showError(err);
        }
        report(body.assign ? `${printedCode(assigning)} assigned to ${body.item} (${ASSIGN_CONTEXTS[body.context]}).` : `${printedCode(assigning)} is no longer assigned.`);
        setAssigning(null);
      }} />
    </div>
  );
}

// Confirms a generated batch and offers the next steps.
function BatchBanner({ batch, codes, onActivate, onPrint, onDismiss }) {
  const ids = batch.map((t) => t.code);
  const now = codes.filter((t) => ids.includes(t.code));
  const inactive = now.filter((t) => t.status === 'inactive');
  const bySize = Object.entries(batch.reduce((m, t) => ({ ...m, [t.size]: (m[t.size] ?? 0) + 1 }), {}))
    .map(([size, n]) => `${n} × ${shortSizeLabel(size)}`).join(', ');
  return (
    <div className="success-banner" role="status">
      <span className="success-icon" aria-hidden="true"><Icon name="check" size={22} /></span>
      <div className="success-text">
        <b>{batch.length} QR {batch.length === 1 ? 'code' : 'codes'} generated · Batch {batch[0]?.batch}</b>
        <small>{bySize}. {inactive.length ? `${inactive.length} still Inactive: activate them before they ship.` : 'All of them are active.'}</small>
      </div>
      {inactive.length > 0 && <button type="button" className="act act--turquoise" onClick={() => onActivate(inactive)}><Icon name="power" size={18} /> Activate all {inactive.length}</button>}
      <button type="button" className="act act--lavender" onClick={() => onPrint(ids)}><Icon name="print" size={18} /> Print these</button>
      <button type="button" className="link-btn" onClick={onDismiss}>Dismiss</button>
    </div>
  );
}

function Stat({ icon, tone, value, label }) {
  return (
    <div className="stat">
      <span className={`stat-icon stat-icon--${tone}`}><Icon name={icon} size={24} /></span>
      <span><b>{value.toLocaleString('en-IN')}</b><small>{label}</small></span>
    </div>
  );
}

function PreviewModal({ codes, all, design, lostFound, onClose }) {
  const list = codes ? all.filter((t) => codes.includes(t.code)) : [];
  return (
    <Modal open={!!codes} title={`Preview ${list.length === 1 ? printedCode(list[0]) : `${list.length} codes`}`} onClose={onClose}>
      <div className="preview-grid">
        {list.slice(0, PREVIEW_MAX).map((t) => (
          <figure key={t.code} className="face-fig">
            <div className="row-btns">
              {PRODUCTS[parseSize(t.size).product].faces.map((face) => (
                <TagArt key={face} tag={t} sizeKey={t.size} face={face} saved={design[designKey(t.size)]?.[face]} lostFound={lostFound} width={110} />
              ))}
            </div>
            <figcaption className="small"><b className="mono">{printedCode(t)}</b> · {shortSizeLabel(t.size)} · {STATUS_LABELS[t.status]}</figcaption>
          </figure>
        ))}
      </div>
      {list.length > PREVIEW_MAX && <p className="muted small">And {list.length - PREVIEW_MAX} more. Use Print to see the whole set on sheets.</p>}
      <div className="row-btns"><Button onClick={onClose}>Close</Button></div>
    </Modal>
  );
}

function AssignModal({ tag, onClose, onSave }) {
  const [choice, setChoice] = useState('no');
  const [item, setItem] = useState('');
  const [context, setContext] = useState('admin_test');
  const [error, setError] = useState('');
  useEffect(() => {
    setChoice(tag?.assignment ? 'yes' : 'no');
    setItem(tag?.assignment?.item ?? '');
    setContext(tag?.assignment?.context ?? 'admin_test');
    setError('');
  }, [tag]);

  const submit = (e) => {
    e.preventDefault();
    if (choice === 'no') return onSave({ assign: false });
    if (!item) return setError('Choose the item this code will protect.');
    onSave({ assign: true, item, context });
  };

  return (
    <Modal open={!!tag} title={tag ? `Assign ${printedCode(tag)} to an item` : ''} onClose={onClose}>
      {tag && (
        <form className="stack" onSubmit={submit} noValidate>
          {tag.item && <p className="muted small">The owner already uses this code for “{tag.item.name}”. One code protects one item; the owner can rename it in their app.</p>}
          <fieldset className="chips">
            <legend>Assign to an item?</legend>
            {[['no', 'No'], ['yes', 'Yes']].map(([k, label]) => (
              <label key={k} className={`chip ${choice === k ? 'on' : ''}`}>
                <input type="radio" name="assign" value={k} checked={choice === k} onChange={() => setChoice(k)} /> {label}
              </label>
            ))}
          </fieldset>
          {choice === 'yes' && (
            <>
              <Field as="select" label="Item" value={item} error={error} onChange={(e) => { setItem(e.target.value); setError(''); }}>
                <option value="">Choose an item…</option>
                {Object.entries(ITEM_CATEGORIES).map(([name, icon]) => <option key={name} value={name}>{icon} {name}</option>)}
              </Field>
              <fieldset className="chips">
                <legend>Context</legend>
                {Object.entries(ASSIGN_CONTEXTS).map(([k, label]) => (
                  <label key={k} className={`chip ${context === k ? 'on' : ''}`}>
                    <input type="radio" name="context" value={k} checked={context === k} onChange={() => setContext(k)} /> {label}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <div className="row-btns">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
