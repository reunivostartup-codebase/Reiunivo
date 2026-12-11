import { Trans, useTranslation } from 'react-i18next';
import ProductIcon from '../../../components/studio/ProductIcon';
import { parseSize, sizeLabel } from '../../../constants/products';
import { MAX_COPIES } from './usePrintJob';

// "Selected products": each product size in the job, its copies per code, and ✕ to drop it from the job.
export default function JobLines({ job, onRemove }) {
  const { t } = useTranslation();
  return (
    <section className="card stack" aria-label={t('studio.print.selectedProducts')}>
      <h2 className="h3">{t('studio.print.selectedProducts')}</h2>
      <ul className="job-lines">
        {job.lines.map((l) => {
          const { product, shape } = parseSize(l.size);
          const label = sizeLabel(l.size);
          return (
            <li key={l.size}>
              <ProductIcon product={product} shape={shape} size={34} />
              <span className="job-line-name"><b>{label}</b><small className="muted">{t('studio.print.lineCounts', { codes: l.tags.length, items: l.tags.length * job.copiesOf(l.size) })}</small></span>
              <label className="copies">{t('studio.print.copies')}
                <input className="qty-input" type="number" min={1} max={MAX_COPIES} value={job.copiesOf(l.size)} aria-label={t('studio.print.copiesOf', { label })}
                  onChange={(e) => job.setCopiesOf(l.size, e.target.value)} />
              </label>
              <button type="button" className="link-btn" onClick={() => onRemove(l)} aria-label={t('studio.print.remove', { label })}>✕</button>
            </li>
          );
        })}
      </ul>
      <p className="small"><Trans i18nKey="studio.print.itemsInJob" values={{ n: job.items.length }} components={{ b: <b /> }} /></p>
    </section>
  );
}
