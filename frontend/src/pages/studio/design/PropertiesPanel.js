import { useTranslation } from 'react-i18next';
import { Button, ColorSwatches, NumberSlider } from '../../../components/common';
import Icon from '../../../components/studio/Icon';
import { ELEMENT_LABELS, SCAN_FONTS } from '../../../constants/products';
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

// A colourable element/corner's current colour, so the swatches can highlight it when every selection shares one.
function commonColor(sel, elements) {
  const colorOf = (id) => (id.startsWith('deco:') ? elements.deco?.colors?.[Number(id.split(':')[1])] : elements[id]?.color);
  const colors = sel.map(colorOf);
  return colors.every((c) => c === colors[0]) ? colors[0] : undefined;
}

// Size, position, alignment and colour of the selected element(s) (one or many, including deco corners),
// or a hint when nothing is selected.
export default function PropertiesPanel({ selected: sel, elements, g, alertMessage, onChange, onChangeColor, onArrange }) {
  const { t } = useTranslation();
  if (!sel.length) {
    return (
      <section className="card stack" aria-label={t('studio.design.properties')}>
        <h2 className="h3">{t('studio.design.properties')}</h2>
        <p className="muted">{t('studio.design.propertiesHint')}</p>
      </section>
    );
  }
  const decoCount = sel.filter((id) => id.startsWith('deco:')).length;
  const plain = sel.filter((id) => !id.startsWith('deco:'));
  // Only deco corners selected (one, several or all four): the full deco panel, plus a colour control for just those corners.
  if (decoCount > 0 && plain.length === 0) {
    return <DecoPanel e={elements.deco} g={g} onChange={(patch) => onChange('deco', patch)} onArrange={onArrange}
      color={commonColor(sel, elements)} onColor={onChangeColor} count={sel.length} />;
  }
  // Multiple shapes (deco corners and/or other elements) selected together: just the shared colour control.
  if (sel.length > 1 || decoCount) {
    return (
      <section className="card stack" aria-label={t('studio.design.properties')}>
        <h2 className="h3"><Icon name="design" size={18} /> {t('studio.design.multiSelected', { count: sel.length })}</h2>
        <p className="field-label">{t('studio.design.color')}</p>
        <ColorSwatches value={commonColor(sel, elements)} onPick={onChangeColor} />
      </section>
    );
  }
  const id = sel[0];
  const e = elements[id];
  const [minS, maxS] = SIZE_RANGE[id];
  return (
    <section className="card stack" aria-label={t('studio.design.properties')}>
      <h2 className="h3"><Icon name="design" size={18} /> {ELEMENT_LABELS[id]}</h2>
      {id === 'scan' && (
        <>
          <label className="field-label" htmlFor="scan-text">{t('studio.design.scanTextLabel')}</label>
          <input id="scan-text" type="text" maxLength={40} value={e.text ?? ''} placeholder={t('studio.scanText')}
            onChange={(ev) => onChange(id, { text: ev.target.value })} />
          <label className="field-label" htmlFor="scan-font">{t('studio.design.fontStyle')}</label>
          <select id="scan-font" value={e.fontFamily ?? SCAN_FONTS.system} onChange={(ev) => onChange(id, { fontFamily: ev.target.value })}>
            {Object.entries(SCAN_FONTS).map(([k, v]) => <option key={k} value={v}>{t(`studio.design.fonts.${k}`)}</option>)}
          </select>
        </>
      )}
      {['url', 'brand', 'scan', 'alert'].includes(id) && (
        <>
          <p className="field-label">{t('studio.design.color')}</p>
          <ColorSwatches value={e.color} onPick={(c) => onChange(id, { color: c })} />
        </>
      )}
      <NumberSlider label={id === 'qr' ? t('studio.design.qrSize') : id === 'graphic' ? t('studio.lostfound.graphicSize') : t('studio.design.textSize')} min={minS}
        max={mm(maxS ?? g.w)} step={0.1} value={mm(e.s)} onChange={(s) => onChange(id, { s })} />
      <NumberSlider label={id === 'scan' ? t('studio.design.edgeDistance') : t('studio.design.positionX')} min={0} max={mm(g.w)} step={0.1} value={mm(e.x)} onChange={(x) => onChange(id, { x })} />
      <NumberSlider label={t('studio.design.positionY')} min={0} max={mm(g.h)} step={0.1} value={mm(e.y)} onChange={(y) => onChange(id, { y })} />
      <p className="field-label">{t('studio.design.alignment')}</p>
      <div className="align-btns" role="group" aria-label={t('studio.design.alignLabel')}>
        {ALIGNS.map((a) => (
          <Button key={a} variant="ghost" onClick={() => onChange(id, alignedPosition(a, id, elements, g, alertMessage))}>{t(`studio.design.align.${a}`)}</Button>
        ))}
      </div>
    </section>
  );
}

// The decorative shapes: always printed, but their size, which corners have one, their colours and the colour order can change.
function DecoPanel({ e, g, onChange, onArrange, color, onColor, count }) {
  const { t } = useTranslation();
  const disc = g.shape === 'circle';
  const max = defaultDecoSize(g) * 1.5;
  return (
    <section className="card stack" aria-label={t('studio.design.properties')}>
      <h2 className="h3"><Icon name="design" size={18} /> {count > 1 ? t('studio.design.multiSelected', { count }) : ELEMENT_LABELS.deco}</h2>
      <p className="muted small">{t('studio.design.deco.hint')}</p>
      <NumberSlider label={disc ? t('studio.design.deco.thickness') : t('studio.design.deco.size')} min={0.5} max={mm(max)} step={0.1}
        value={mm(e.s)} onChange={(s) => onChange({ s })} />
      <p className="field-label">{t('studio.design.color')}</p>
      <ColorSwatches value={color} onPick={onColor} label={t('studio.design.deco.colorHint')} />
      <Button variant="ghost" onClick={() => onChange({ colors: null })}>{t('studio.design.deco.resetColors')}</Button>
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
