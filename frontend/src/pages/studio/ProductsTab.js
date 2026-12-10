import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Button, useError, useToast } from '../../components/common';
import ProductIcon from '../../components/studio/ProductIcon';
import StudioHeader from '../../components/studio/StudioHeader';
import Icon from '../../components/studio/Icon';
import TagArt from '../../components/studio/TagArt';
import { PRODUCTS, faceGeometry, parseSize, shortSizeLabel, sizeKey, sizeLabel } from '../../constants/products';
import { SAMPLE_TAG } from '../../constants/studioDefaults';
import { checkFace, resolveElements } from '../../utils/artwork';

const MAX_BATCH = 500;
const mm = (n) => `${Number(n.toFixed(1))} mm`;
const START = { sticker: { shape: 'square', size: 2, qty: 100 }, bagtag: { shape: 'card', size: 'card', qty: 50 }, keychain: { shape: 'disc', size: 3, qty: 25 } };
const BLOB = { sticker: 'lavender', bagtag: 'turquoise', keychain: 'coral' };

// Choose products, sizes and quantities, review the mixed batch, then generate its QR codes.
export default function ProductsTab({ go, onGenerated }) {
  const { generate } = useApp();
  const toast = useToast();
  const showError = useError();
  const [cfg, setCfg] = useState(START);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((n, l) => n + l.qty, 0);

  const set = (product, patch) => setCfg((c) => ({ ...c, [product]: { ...c[product], ...patch } }));

  const add = (product) => {
    const c = cfg[product];
    const n = Number(c.qty);
    if (!Number.isInteger(n) || n < 1) return setError(`${PRODUCTS[product].label}: enter a whole number, 1 or more.`);
    if (total + n > MAX_BATCH) return setError(`One batch can hold up to ${MAX_BATCH} codes. ${MAX_BATCH - total} left.`);
    setError('');
    const key = sizeKey(product, c.size, c.shape);
    setLines((all) => (all.some((l) => l.size === key)
      ? all.map((l) => (l.size === key ? { ...l, qty: l.qty + n } : l))
      : [...all, { size: key, qty: n }]));
  };

  const setLineQty = (k, value) => {
    const n = Math.max(1, Math.min(MAX_BATCH, Math.floor(Number(value) || 1)));
    setLines((all) => all.map((l) => (l.size === k ? { ...l, qty: n } : l)));
  };

  const run = async () => {
    if (total > MAX_BATCH) return setError(`One batch can hold up to ${MAX_BATCH} codes.`);
    setBusy(true);
    try {
      const tags = await generate(lines);
      toast(`${tags.length} QR codes generated. They are Inactive until you activate them.`);
      setLines([]);
      onGenerated(tags);
    } catch (err) {
      if (err.status === 401) return; // the login ended: the app is already taking them to the login page
      showError(err, { onRetry: run });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <StudioHeader icon="products" tone="lavender" title="Select Products &" accent="Configure Batch" step="products" go={go}
        sub="Choose your Reunivo products, set sizes, variants and quantities to generate dynamic QR codes and a print-ready batch." />

      <div className="product-grid">
        {Object.entries(PRODUCTS).map(([product, p]) => {
          const c = cfg[product];
          const key = sizeKey(product, c.size, c.shape);
          const geo = faceGeometry(key);
          const qrFace = p.faces.includes('back') ? 'back' : 'front';
          const warnings = checkFace(key, qrFace, resolveElements(key, qrFace)).filter((w) => /scan|read/.test(w));
          return (
            <section key={product} className="product-panel" aria-label={p.label}>
              <header>
                <h2 className="h3">{p.label}</h2>
                <p className="muted small">{p.hint}</p>
              </header>
              <div className={`product-art blob--${BLOB[product]}`}>
                <TagArt tag={SAMPLE_TAG} sizeKey={key} face={qrFace} width={product === 'bagtag' ? 110 : 150} showCut={false} title={`${p.label} preview`} />
              </div>
              {product === 'sticker' && (
                <fieldset className="chips">
                  <legend>Shape / Variant</legend>
                  {Object.entries(p.shapes).map(([k, label]) => (
                    <label key={k} className={`chip ${c.shape === k ? 'on' : ''}`}>
                      <input type="radio" name={`${product}-shape`} value={k} checked={c.shape === k} onChange={() => set(product, { shape: k })} /> {label}
                    </label>
                  ))}
                </fieldset>
              )}
              {product === 'bagtag' ? (
                <fieldset className="chips">
                  <legend>Size / Format</legend>
                  <span className="chip on">Standard ATM card (8.56 x 5.4 cm)</span>
                </fieldset>
              ) : (
                <fieldset className="chips chips--sizes">
                  <legend>{product === 'sticker' ? 'QR size (cm)' : 'Diameter (cm)'}</legend>
                  {p.sizes.map((cm) => (
                    <label key={cm} className={`chip ${c.size === cm ? 'on' : ''}`}>
                      <input type="radio" name={`${product}-size`} value={cm} checked={c.size === cm} onChange={() => set(product, { size: cm })} aria-label={`${cm} cm`} />
                      {cm}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="qty-row">
                <span className="qty-label">Quantity</span>
                <span className="stepper">
                  <button type="button" aria-label={`Fewer ${p.label}`} onClick={() => set(product, { qty: Math.max(1, Number(c.qty) - 1) })}>−</button>
                  <input type="number" min={1} max={MAX_BATCH} value={c.qty} aria-label={`${p.label} quantity`} onChange={(e) => set(product, { qty: e.target.value })} />
                  <button type="button" aria-label={`More ${p.label}`} onClick={() => set(product, { qty: Number(c.qty) + 1 })}>+</button>
                </span>
              </div>
              <p className="muted small">Cut size {mm(geo.w)} x {mm(geo.h)}</p>
              {warnings.map((w) => <p key={w} className="warn small">⚠️ {w}</p>)}
              <Button variant="ghost" block onClick={() => add(product)}>Add to batch</Button>
            </section>
          );
        })}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}

      <section className="batch-bar" aria-label="Current batch">
        <div className="batch-title">
          <span className="icon-tile icon-tile--lavender icon-tile--sm"><Icon name="layers" /></span>
          <span><b>Current Batch</b><small className="muted">{lines.length} {lines.length === 1 ? 'product' : 'products'} selected</small></span>
        </div>
        <ul className="batch-lines">
          {lines.length === 0 && <li className="muted small">Nothing yet. Press Add to batch on a product.</li>}
          {lines.map((l) => {
            const lp = parseSize(l.size);
            return (
              <li key={l.size} title={sizeLabel(l.size)}>
                <ProductIcon product={lp.product} shape={lp.shape} size={28} />
                <span>{shortSizeLabel(l.size)}</span>
                <input className="qty-input" type="number" min={1} max={MAX_BATCH} value={l.qty} aria-label={`Quantity of ${sizeLabel(l.size)}`}
                  onChange={(e) => setLineQty(l.size, e.target.value)} />
                <button type="button" className="link-btn" onClick={() => setLines((all) => all.filter((x) => x.size !== l.size))} aria-label={`Remove ${sizeLabel(l.size)}`}>✕</button>
              </li>
            );
          })}
        </ul>
        <div className="batch-total"><small className="muted">Total Quantity</small><b>{total} pcs</b></div>
        <Button variant="gold" onClick={run} disabled={busy || !lines.length || total > MAX_BATCH}>
          {busy ? 'Generating…' : `Generate ${total} QR ${total === 1 ? 'code' : 'codes'}`} →
        </Button>
      </section>
    </div>
  );
}
