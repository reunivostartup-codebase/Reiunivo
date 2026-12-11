import { useTranslation } from 'react-i18next';
import { shortSizeLabel } from '../../../constants/products';

// A labelled on/off switch.
function Switch({ label, checked, onChange }) {
  return (
    <label className="switch-row">{label}
      <span className="switch"><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span aria-hidden="true" /></span>
    </label>
  );
}

// Print Setup's right column: the cut line and margin switches, and the item and page totals.
export default function PrintOptions({ job, cfg, onChange, showMargin, onShowMargin }) {
  const { t } = useTranslation();
  const { lines, items, layout, twoSided } = job;
  const pages = layout ? layout.pages.length * (twoSided ? 2 : 1) : '—';
  return (
    <div className="stack no-print">
      <section className="card stack" aria-label={t('studio.print.settingsLabel')}>
        <h2 className="h3">{t('studio.print.settingsTitle')}</h2>
        <Switch label={t('studio.print.cutLines')} checked={cfg.cutLines} onChange={(cutLines) => onChange({ cutLines })} />
        <Switch label={t('studio.print.showMargin')} checked={showMargin} onChange={onShowMargin} />
      </section>
      <section className="card stack" aria-label={t('studio.print.summaryLabel')}>
        <h2 className="h3">{t('studio.print.summaryTitle')}</h2>
        <dl className="facts">
          {lines.map((l) => (
            <div key={l.size} className="fact-row"><dt>{shortSizeLabel(l.size)}</dt><dd>{l.tags.length * job.copiesOf(l.size)}</dd></div>
          ))}
          <div className="fact-row total"><dt>{t('studio.print.totalItems')}</dt><dd>{items.length}</dd></div>
          <div className="fact-row total"><dt>{t('studio.print.sheetPages')}</dt><dd>{pages}</dd></div>
        </dl>
      </section>
    </div>
  );
}
