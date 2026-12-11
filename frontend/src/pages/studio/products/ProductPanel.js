import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';
import TagArt from '../../../components/studio/TagArt';
import { PRODUCTS, faceGeometry, qrFaceOf, sizeKey } from '../../../constants/products';
import { SAMPLE_TAG } from '../../../constants/studioDefaults';
import { faceProblems, resolveElements } from '../../../utils/artwork';
import { MAX_BATCH } from './useBatch';

const BLOB = { sticker: 'lavender', bagtag: 'turquoise', keychain: 'coral' }; // background colour behind the preview
const SCAN_PROBLEMS = ['qrSmall', 'urlSmall']; // the only artwork problems worth showing before design
const mm = (n) => Number(n.toFixed(1)); // millimetres, one decimal at most

// One product card on the Products tab: a preview, its shape/size/quantity pickers and "Add to batch".
// `choice` is { shape, size, qty }; onChange(patch) updates it.
export default function ProductPanel({ product, choice: c, onChange, onAdd }) {
  const { t } = useTranslation();
  const p = PRODUCTS[product];
  const key = sizeKey(product, c.size, c.shape);
  const geo = faceGeometry(key);
  const qrFace = qrFaceOf(key);
  const warnings = faceProblems(key, qrFace, resolveElements(key, qrFace)).filter((w) => SCAN_PROBLEMS.includes(w.code));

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
        </fieldset>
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
