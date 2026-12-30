import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';
import TagArt from '../../../components/studio/TagArt';
import { MAX_CUSTOM_MM, MIN_CUSTOM_MM, PRODUCTS, faceGeometry, isCustomSize, qrFaceOf, sizeKey } from '../../../constants/products';
import { SAMPLE_TAG } from '../../../constants/studioDefaults';
import { faceProblems, resolveElements } from '../../../utils/artwork';
import { MAX_BATCH } from './useBatch';

const clampMm = (n) => Math.min(MAX_CUSTOM_MM, Math.max(MIN_CUSTOM_MM, Math.round(Number(n) || MIN_CUSTOM_MM)));

const BLOB = { sticker: 'lavender', bagtag: 'turquoise', keychain: 'coral' }; // background colour behind the preview
const SCAN_PROBLEMS = ['qrSmall', 'urlSmall']; // the only artwork problems worth showing before design
const mm = (n) => Number(n.toFixed(1)); // millimetres, one decimal at most

// One product card on the Products tab: a preview, its shape/size/quantity pickers and "Add to batch".
// `choice` is { shape, size, qty }; onChange(patch) updates it.
export default function ProductPanel({ product, choice: c, onChange, onAdd }) {
  const { t } = useTranslation();
  const [ratioLocked, setRatioLocked] = useState(true);
  const p = PRODUCTS[product];
  const key = sizeKey(product, c.size, c.shape);
  const geo = faceGeometry(key);
  const qrFace = qrFaceOf(key);
  const warnings = faceProblems(key, qrFace, resolveElements(key, qrFace)).filter((w) => SCAN_PROBLEMS.includes(w.code));
  const custom = isCustomSize(c.size) ? c.size : null;

  // Width/height edits for the custom size; when the ratio is locked, the other dimension scales to match.
  const setCustomDim = (dim, value) => {
    const w0 = custom?.w ?? 40;
    const h0 = custom?.h ?? 40;
    const next = clampMm(value);
    if (!ratioLocked) { onChange({ size: { w: dim === 'w' ? next : w0, h: dim === 'h' ? next : h0 } }); return; }
    const ratio = h0 / w0;
    if (dim === 'w') onChange({ size: { w: next, h: clampMm(next * ratio) } });
    else onChange({ size: { w: clampMm(ratio ? next / ratio : next), h: next } });
  };

  return (
    <section className="product-panel" aria-label={p.label}>
      <header>
        <h2 className="h3">{p.label}</h2>
        <p className="muted small">{p.hint}</p>
      </header>
      <div className={`product-art blob--${BLOB[product]}`}>
        <TagArt tag={SAMPLE_TAG} sizeKey={key} face={qrFace} width={product === 'bagtag' ? 110 : 150} showCut={false} title={t('studio.products.preview', { product: p.label })} />
      </div>
      {product === 'sticker' && (
        <fieldset className="chips">
          <legend>{t('studio.products.shapeLegend')}</legend>
          {Object.entries(p.shapes).map(([k, label]) => (
            <label key={k} className={`chip ${c.shape === k ? 'on' : ''}`}>
              <input type="radio" name={`${product}-shape`} value={k} checked={c.shape === k} onChange={() => onChange({ shape: k })} /> {label}
            </label>
          ))}
        </fieldset>
      )}
      {product === 'bagtag' ? (
        <fieldset className="chips">
          <legend>{t('studio.products.formatLegend')}</legend>
          <span className="chip on">{t('studio.products.atmCard')}</span>
        </fieldset>
      ) : (
        <fieldset className="chips chips--sizes">
          <legend>{product === 'sticker' ? t('studio.products.qrSizeLegend') : t('studio.products.diameterLegend')}</legend>
          {p.sizes.map((cm) => (
            <label key={cm} className={`chip ${c.size === cm ? 'on' : ''}`}>
              <input type="radio" name={`${product}-size`} value={cm} checked={c.size === cm} onChange={() => onChange({ size: cm })} aria-label={t('studio.products.cm', { cm })} />
              {cm}
            </label>
          ))}
          <label className={`chip ${custom ? 'on' : ''}`}>
            <input type="radio" name={`${product}-size`} value="custom" checked={!!custom} onChange={() => onChange({ size: { w: custom?.w ?? 40, h: custom?.h ?? 40 } })} />
            {t('studio.products.customSize')}
          </label>
        </fieldset>
      )}
      {custom && (
        <div className="custom-size-row">
          <label className="custom-size-field">
            {t('studio.products.width')}
            <input type="number" min={MIN_CUSTOM_MM} max={MAX_CUSTOM_MM} value={custom.w}
              onChange={(e) => setCustomDim('w', e.target.value)} aria-label={t('studio.products.widthMm')} /> mm
          </label>
          <button type="button" className={`ratio-lock ${ratioLocked ? 'on' : ''}`} aria-pressed={ratioLocked}
            aria-label={t('studio.products.lockRatio')} onClick={() => setRatioLocked((v) => !v)} title={t('studio.products.lockRatio')}>
            {ratioLocked ? '🔒' : '🔓'}
          </button>
          <label className="custom-size-field">
            {t('studio.products.height')}
            <input type="number" min={MIN_CUSTOM_MM} max={MAX_CUSTOM_MM} value={custom.h}
              onChange={(e) => setCustomDim('h', e.target.value)} aria-label={t('studio.products.heightMm')} /> mm
          </label>
        </div>
      )}
      <div className="qty-row">
        <span className="qty-label">{t('studio.products.quantity')}</span>
        <span className="stepper">
          <button type="button" aria-label={t('studio.products.fewer', { product: p.label })} onClick={() => onChange({ qty: Math.max(1, Number(c.qty) - 1) })}>−</button>
          <input type="number" min={1} max={MAX_BATCH} value={c.qty} aria-label={t('studio.products.quantityOf', { product: p.label })} onChange={(e) => onChange({ qty: e.target.value })} />
          <button type="button" aria-label={t('studio.products.more', { product: p.label })} onClick={() => onChange({ qty: Number(c.qty) + 1 })}>+</button>
        </span>
      </div>
      <p className="muted small">{t('studio.products.cutSize', { w: mm(geo.w), h: mm(geo.h) })}</p>
      {warnings.map((w) => <p key={w.code} className="warn small">⚠️ {w.text}</p>)}
      <Button variant="ghost" block onClick={onAdd}>{t('studio.products.addToBatch')}</Button>
    </section>
  );
}
