import { useTranslation } from 'react-i18next';
import { Button, NumberSlider } from '../../../components/common';
import Icon from '../../../components/studio/Icon';
import { ELEMENT_LABELS } from '../../../constants/products';
import { DECO_STYLES, defaultDecoSize, elementBox, isBrandFace } from '../../../utils/artwork';

// Smallest and largest size per element, in mm (null: capped by the face width).
const SIZE_RANGE = { qr: [5, null], url: [1, 8], brand: [1.4, 20], scan: [0.8, 6], alert: [1.4, 6], graphic: [3, 25] };
const ALIGNS = ['left', 'center', 'right', 'top', 'middle', 'bottom'];
const EDGE = 1; // mm kept clear of the face edge when aligning
const mm = (n) => Number(n.toFixed(1)); // one decimal for the sliders

// The new centre for an element pushed to one side of face `g` (below the tag opening, if there is one).
function alignedPosition(where, id, elements, g, alertMessage) {
  const b = elementBox(id, elements[id], { w: g.w, h: g.h, shape: g.shape, alertMessage, withMark: isBrandFace(elements) });
  const halfW = (b.x1 - b.x0) / 2;
  const halfH = (b.y1 - b.y0) / 2;
  const top = g.slot ? g.slot.top + g.slot.h + 1.5 : EDGE;
  return {
    left: { x: EDGE + halfW }, center: { x: g.w / 2 }, right: { x: g.w - EDGE - halfW },
    top: { y: top + halfH }, middle: { y: g.h / 2 }, bottom: { y: g.h - EDGE - halfH },
  }[where];
}

// Size, position and alignment of the selected element, or a hint when nothing is selected.
export default function PropertiesPanel({ selected: sel, elements, g, alertMessage, onChange, onArrange }) {
  const { t } = useTranslation();
  if (!sel) {
    return (
      <section className="card stack" aria-label={t('studio.design.properties')}>
        <h2 className="h3">{t('studio.design.properties')}</h2>
        <p className="muted">{t('studio.design.propertiesHint')}</p>
      </section>
    );
  }
  const e = elements[sel];
  if (sel === 'deco') return <DecoPanel e={e} g={g} onChange={(patch) => onChange('deco', patch)} onArrange={onArrange} />;
  const [minS, maxS] = SIZE_RANGE[sel];
  return (
    <section className="card stack" aria-label={t('studio.design.properties')}>
      <h2 className="h3"><Icon name="design" size={18} /> {ELEMENT_LABELS[sel]}</h2>
      <NumberSlider label={sel === 'qr' ? t('studio.design.qrSize') : sel === 'graphic' ? t('studio.lostfound.graphicSize') : t('studio.design.textSize')} min={minS}
        max={mm(maxS ?? g.w)} step={0.1} value={mm(e.s)} onChange={(s) => onChange(sel, { s })} />
      <NumberSlider label={sel === 'scan' ? t('studio.design.edgeDistance') : t('studio.design.positionX')} min={0} max={mm(g.w)} step={0.1} value={mm(e.x)} onChange={(x) => onChange(sel, { x })} />
      <NumberSlider label={t('studio.design.positionY')} min={0} max={mm(g.h)} step={0.1} value={mm(e.y)} onChange={(y) => onChange(sel, { y })} />
      <p className="field-label">{t('studio.design.alignment')}</p>
      <div className="align-btns" role="group" aria-label={t('studio.design.alignLabel')}>
        {ALIGNS.map((a) => (
          <Button key={a} variant="ghost" onClick={() => onChange(sel, alignedPosition(a, sel, elements, g, alertMessage))}>{t(`studio.design.align.${a}`)}</Button>
        ))}
      </div>
    </section>
  );
}

// The decorative shapes: always printed, but their size, which corners have one and the colour order can change.
function DecoPanel({ e, g, onChange, onArrange }) {
  const { t } = useTranslation();
  const disc = g.shape === 'circle';
  const max = defaultDecoSize(g) * 1.5;
  return (
    <section className="card stack" aria-label={t('studio.design.properties')}>
      <h2 className="h3"><Icon name="design" size={18} /> {ELEMENT_LABELS.deco}</h2>
      <p className="muted small">{t('studio.design.deco.hint')}</p>
      <NumberSlider label={disc ? t('studio.design.deco.thickness') : t('studio.design.deco.size')} min={0.5} max={mm(max)} step={0.1}
        value={mm(e.s)} onChange={(s) => onChange({ s })} />
      <fieldset className="chips">
        <legend>{t('studio.design.deco.style')}</legend>
        {DECO_STYLES.map((style) => (
          <label key={style} className={`chip ${(e.style ?? 'corners') === style ? 'on' : ''}`}>
            <input type="radio" name="deco-style" value={style} checked={(e.style ?? 'corners') === style} onChange={() => onChange({ style })} />
            {t(`studio.design.deco.styles.${style}`)}
          </label>
        ))}
      </fieldset>
      <div className="row-btns">
        <Button variant="ghost" onClick={() => onChange({ turn: ((e.turn ?? 0) + 1) % 4 })}>{t('studio.design.deco.rotate')}</Button>
        <Button variant="ghost" onClick={onArrange}>{t('studio.design.arrange')}</Button>
      </div>
    </section>
  );
}
