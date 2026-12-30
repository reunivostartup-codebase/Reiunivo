import { useTranslation } from 'react-i18next';
import { Field, NumberSlider } from '../../../components/common';
import Icon from '../../../components/studio/Icon';
import { SHEETS } from '../../../constants/studioDefaults';

const ORIENTATIONS = ['portrait', 'landscape'];
const MM_PER_IN = 25.4;
const UNITS = ['mm', 'cm', 'in'];
// A value in mm, shown in the chosen unit (one decimal for mm/cm, two for inches).
const fromMm = (mm, unit) => (unit === 'in' ? Number((mm / MM_PER_IN).toFixed(2)) : unit === 'cm' ? Number((mm / 10).toFixed(1)) : Number(mm.toFixed(1)));
const toMm = (value, unit) => (unit === 'in' ? value * MM_PER_IN : unit === 'cm' ? value * 10 : value);

// "Sheet layout": paper size (preset or custom, with a measurement unit), orientation, page margin, gap, bleed and
// the print canvas's grid/ruler guides. onChange(patch) updates `cfg`.
export default function SheetSettings({ cfg, onChange }) {
  const { t } = useTranslation();
  const slider = (key) => ({ value: cfg[key], onChange: (n) => onChange({ [key]: n }) });
  const custom = cfg.sheet === 'Custom';
  const unit = cfg.customUnit === 'in' ? 'in' : 'mm'; // the custom page size is only entered in mm or in
  const setCustomDim = (dim, value) => onChange({ [dim]: toMm(Number(value) || 0, unit) });

  return (
    <section className="card stack" aria-label={t('studio.print.layoutLabel')}>
      <h2 className="h3">{t('studio.print.layoutTitle')}</h2>
      <Field as="select" label={t('studio.print.sheetSize')} value={cfg.sheet} onChange={(e) => onChange({ sheet: e.target.value })}>
        {Object.entries(SHEETS).map(([k, sh]) => <option key={k} value={k}>{sh.label}</option>)}
        <option value="Custom">{t('finder.sheets.custom')}</option>
      </Field>
      {custom && (
        <div className="custom-size-row">
          <label className="custom-size-field">
            {t('studio.print.customWidth')}
            <input type="number" min={10} step={unit === 'in' ? 0.1 : 1} value={fromMm(cfg.customW, unit)} onChange={(e) => setCustomDim('customW', e.target.value)} />
          </label>
          <label className="custom-size-field">
            {t('studio.print.customHeight')}
            <input type="number" min={10} step={unit === 'in' ? 0.1 : 1} value={fromMm(cfg.customH, unit)} onChange={(e) => setCustomDim('customH', e.target.value)} />
          </label>
          <Field as="select" label={t('studio.print.unit')} value={unit} onChange={(e) => onChange({ customUnit: e.target.value })}>
            <option value="mm">{t('studio.print.units.mm')}</option>
            <option value="in">{t('studio.print.units.in')}</option>
          </Field>
        </div>
      )}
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
      <p className="field-label">{t('studio.print.grid')}</p>
      <div className="grid-stepper">
        <button type="button" aria-label={t('studio.print.fewerGrid')} onClick={() => onChange({ gridDivisions: Math.max(0, cfg.gridDivisions - 1) })}>−</button>
        <span>{cfg.gridDivisions === 0 ? t('studio.print.gridOff') : t('studio.print.gridN', { n: cfg.gridDivisions })}</span>
        <button type="button" aria-label={t('studio.print.moreGrid')} onClick={() => onChange({ gridDivisions: Math.min(20, cfg.gridDivisions + 1) })}>+</button>
      </div>
      <Field as="select" label={t('studio.print.rulerUnit')} value={cfg.rulerUnit ?? 'mm'} onChange={(e) => onChange({ rulerUnit: e.target.value })}>
        {UNITS.map((u) => <option key={u} value={u}>{t(`studio.print.units.${u}`)}</option>)}
      </Field>
      <p className="muted small"><Icon name="layers" size={14} /> {t('studio.print.gridHint')}</p>
    </section>
  );
}
