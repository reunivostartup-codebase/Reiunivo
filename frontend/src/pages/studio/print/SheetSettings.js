import { useTranslation } from 'react-i18next';
import { Field, NumberSlider } from '../../../components/common';
import { SHEETS } from '../../../constants/studioDefaults';

const ORIENTATIONS = ['portrait', 'landscape'];

// "Sheet layout": paper size, orientation, page margin, gap between items and bleed. onChange(patch) updates `cfg`.
export default function SheetSettings({ cfg, onChange }) {
  const { t } = useTranslation();
  const slider = (key) => ({ value: cfg[key], onChange: (n) => onChange({ [key]: n }) });
  return (
    <section className="card stack" aria-label={t('studio.print.layoutLabel')}>
      <h2 className="h3">{t('studio.print.layoutTitle')}</h2>
      <Field as="select" label={t('studio.print.sheetSize')} value={cfg.sheet} onChange={(e) => onChange({ sheet: e.target.value })}>
        {Object.entries(SHEETS).map(([k, sh]) => <option key={k} value={k}>{sh.label}</option>)}
      </Field>
      <fieldset className="chips">
        <legend>{t('studio.print.orientation')}</legend>
        {ORIENTATIONS.map((o) => (
          <label key={o} className={`chip ${cfg.orientation === o ? 'on' : ''}`}>
            <input type="radio" name="orientation" value={o} checked={cfg.orientation === o} onChange={() => onChange({ orientation: o })} /> {t(`studio.print.orientations.${o}`)}
          </label>
        ))}
      </fieldset>
      <NumberSlider label={t('studio.print.pageMargin')} min={0} max={30} step={0.5} {...slider('margin')} hint={t('studio.print.pageMarginHint')} />
      <NumberSlider label={t('studio.print.gap')} min={0} max={20} step={0.5} {...slider('gap')} />
      <NumberSlider label={t('studio.print.bleed')} min={0} max={5} step={0.5} {...slider('bleed')} hint={t('studio.print.bleedHint')} />
    </section>
  );
}
