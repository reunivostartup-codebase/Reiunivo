import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';
import Icon from '../../../components/studio/Icon';
import ProductIcon from '../../../components/studio/ProductIcon';
import { parseSize, shortSizeLabel, sizeLabel } from '../../../constants/products';
import { MAX_BATCH } from './useBatch';

// The "Current batch" bar: each line with its quantity, the total, and the Generate button.
// `batch` is what useBatch() returns.
export default function BatchBar({ batch, allowed, busy, onGenerate }) {
  const { t } = useTranslation();
  const { lines, total } = batch;
  return (
    <section className="batch-bar" aria-label={t('studio.products.currentBatchLabel')}>
      <div className="batch-title">
        <span className="icon-tile icon-tile--lavender icon-tile--sm"><Icon name="layers" /></span>
        <span><b>{t('studio.products.currentBatch')}</b><small className="muted">{t('studio.products.selectedCount', { count: lines.length })}</small></span>
      </div>
      <ul className="batch-lines">
        {lines.length === 0 && <li className="muted small">{t('studio.products.emptyBatch')}</li>}
        {lines.map((l) => {
          const { product, shape } = parseSize(l.size);
          return (
            <li key={l.size} title={sizeLabel(l.size)}>
              <ProductIcon product={product} shape={shape} size={28} />
              <span>{shortSizeLabel(l.size)}</span>
              <input className="qty-input" type="number" min={1} max={MAX_BATCH} value={l.qty} aria-label={t('studio.products.lineQuantity', { label: sizeLabel(l.size) })}
                onChange={(e) => batch.setQty(l.size, e.target.value)} />
              <button type="button" className="link-btn" onClick={() => batch.remove(l.size)} aria-label={t('studio.products.remove', { label: sizeLabel(l.size) })}>✕</button>
            </li>
          );
        })}
      </ul>
      <div className="batch-total"><small className="muted">{t('studio.products.totalQuantity')}</small><b>{t('studio.products.pcs', { n: total })}</b></div>
      {!allowed && <p className="warn" role="note">{t('studio.products.noAccess')}</p>}
      <Button variant="gold" onClick={onGenerate} disabled={!allowed || busy || !lines.length || total > MAX_BATCH}>
        {busy ? t('studio.products.generating') : t('studio.products.generate', { count: total })}
      </Button>
    </section>
  );
}
