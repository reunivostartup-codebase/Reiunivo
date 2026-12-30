import { useTranslation } from 'react-i18next';

// The brand's four corner colours, plus black and white; shown as a palette of round swatches.
export const BRAND_COLORS = ['#FF6F61', '#B8A1D9', '#D72638', '#40C4C4', '#302039', '#FFFFFF'];

// A row of colour swatches (the app's existing palette) and a custom colour picker, used to colour selected
// shapes/text in Design Studio. `value` highlights the current colour when every selection shares one.
export default function ColorSwatches({ value, onPick, label }) {
  const { t } = useTranslation();
  return (
    <div className="color-swatches" role="group" aria-label={label ?? t('studio.design.color')}>
      {BRAND_COLORS.map((c) => (
        <button key={c} type="button" className={`swatch ${value === c ? 'on' : ''}`} style={{ background: c }}
          aria-label={c} aria-pressed={value === c} onClick={() => onPick(c)} />
      ))}
      <label className="swatch swatch--custom" style={{ background: value && !BRAND_COLORS.includes(value) ? value : undefined }}>
        <input type="color" value={value && !BRAND_COLORS.includes(value) ? value : '#302039'} onChange={(e) => onPick(e.target.value)}
          aria-label={t('studio.design.customColor')} />
      </label>
    </div>
  );
}
