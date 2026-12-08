import { useEffect, useState } from 'react';
import { Button, Field, NumberSlider, useError, useToast } from '../../components/common';
import TagArt from '../../components/studio/TagArt';
import Icon from '../../components/studio/Icon';
import ProductIcon from '../../components/studio/ProductIcon';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import { CM_SIZES, ELEMENT_LABELS, FACE_LABELS, FACE_RULES, PRODUCTS, designKey, faceGeometry, sizeKey } from '../../constants/products';
import { SAMPLE_TAG } from '../../constants/studioDefaults';
import { checkFace, elementBox, resolveElements, toSaved } from '../../utils/artwork';

const PRODUCT_TABS = [
  ['sticker', 'QR Sticker', 'Single face design'],
  ['bagtag', 'PVC Bag Tag', 'Front & back design'],
  ['keychain', 'Keychain (Circular)', 'Front & back design'],
];
const FACE_RULE_TEXT = {
  sticker: 'Front only: black-and-white QR with the short code directly below it.',
  bagtag: 'Front: REUNIVO branding. Back: black-and-white QR with the short code below it. The opening stays at the top edge.',
  keychain: 'Front: REUNIVO branding. Back: black-and-white QR with the short code below it. Only the printable disc is shown, never the ring.',
};
// Smallest and largest size per element, in mm (the QR and graphic are capped by the face width).
const SIZE_RANGE = { qr: [5, null], url: [1, 8], brand: [1.4, 20], scan: [0.8, 6], alert: [1.4, 6], graphic: [3, null] };
const ELEMENT_ICONS = { deco: '〰', brand: 'R', scan: 'Aa', qr: '▦', url: '🔗', alert: 'T', graphic: '🖼' };

// Separate artwork for each product face. Layouts are saved per product and fit every size of it.
export default function DesignStudioTab({ go }) {
  const toast = useToast();
  const showError = useError();
  const { value: savedDesign, save } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const [draft, setDraft] = useState(savedDesign);
  const [product, setProduct] = useState('sticker');
  const [shape, setShape] = useState('square');
  const [size, setSize] = useState(3);
  const [face, setFace] = useState('front');
  const [selected, setSelected] = useState(null);
  useEffect(() => setDraft(savedDesign), [savedDesign]);

  const key = sizeKey(product, product === 'bagtag' ? 'card' : size, shape);
  const dk = designKey(key);
  const faces = PRODUCTS[product].faces;
  const activeFace = faces.includes(face) ? face : faces[0];
  const g = faceGeometry(key);
  const elements = resolveElements(key, activeFace, draft[dk]?.[activeFace]);
  const rules = FACE_RULES[product][activeFace];
  const warnings = checkFace(key, activeFace, elements, lostFound.alertMessage);
  const sel = selected && elements[selected]?.on ? selected : null;

  const setElements = (next) => setDraft((d) => ({ ...d, [dk]: { ...d[dk], [activeFace]: toSaved(key, next) } }));
  const change = (id, patch) => setElements({ ...elements, [id]: { ...elements[id], ...patch } });

  const align = (where) => {
    const e = elements[sel];
    const b = elementBox(sel, e, { w: g.w, h: g.h, alertMessage: lostFound.alertMessage, withMark: !('qr' in elements) });
    const halfW = (b.x1 - b.x0) / 2;
    const halfH = (b.y1 - b.y0) / 2;
    const edge = 1;
    const top = g.slot ? g.slot.top + g.slot.h + 1.5 : edge;
    const pos = {
      left: { x: edge + halfW }, center: { x: g.w / 2 }, right: { x: g.w - edge - halfW },
      top: { y: top + halfH }, middle: { y: g.h / 2 }, bottom: { y: g.h - edge - halfH },
    }[where];
    change(sel, pos);
  };

  const persist = async () => {
    try {
      await save(draft);
      toast('Design saved. Previews and print sheets now use it.');
    } catch (err) {
      showError(err, { onRetry: persist });
    }
  };
  const resetFace = () => setDraft((d) => {
    const forProduct = { ...d[dk] };
    delete forProduct[activeFace];
    return { ...d, [dk]: forProduct };
  });

  const [minS, maxS] = sel ? SIZE_RANGE[sel] : [0, 0];

  return (
    <div className="stack">
      <StudioHeader icon="design" tone="coral" title="Design Studio" sub="Create and customise print-ready designs for Reunivo tags." step="design" go={go}>
        <Button variant="ghost" onClick={resetFace}>Reset this face</Button>
        <Button variant="gold" onClick={persist}>Save Design</Button>
      </StudioHeader>

      <div className="product-tabs" role="tablist" aria-label="Product">
        {PRODUCT_TABS.map(([k, label, hint]) => (
          <button key={k} type="button" role="tab" aria-selected={product === k} className="product-tab"
            onClick={() => { setProduct(k); setSelected(null); }}>
            <ProductIcon product={k} shape={k === 'sticker' ? shape : undefined} size={36} />
            <span><b>{label}</b><small>{hint}</small></span>
          </button>
        ))}
      </div>
      <p className="muted small">{FACE_RULE_TEXT[product]}</p>

      <div className="design-grid">
        <section className="card stack" aria-label="Design elements">
          <div><h2 className="h3">Design Elements</h2><p className="muted small">Turn elements on or off, then select one to edit it.</p></div>
          <ul className="element-list">
            {Object.keys(elements).map((id) => {
              const required = rules.required.includes(id);
              return (
                <li key={id} className={sel === id ? 'on' : ''}>
                  <span className="el-icon" aria-hidden="true">{ELEMENT_ICONS[id]}</span>
                  <button type="button" className="el-name" onClick={() => setSelected(id)} disabled={!elements[id].on || id === 'deco'} aria-pressed={sel === id}>
                    {ELEMENT_LABELS[id]}
                  </button>
                  {required
                    ? <span className="muted small">Required</span>
                    : (
                      <label className="switch">
                        <input type="checkbox" role="switch" checked={elements[id].on} onChange={(e) => change(id, { on: e.target.checked })} aria-label={`Show ${ELEMENT_LABELS[id]}`} />
                        <span aria-hidden="true" />
                      </label>
                    )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card stack center design-canvas" aria-label="Canvas">
          <div className="canvas-bar">
            {product === 'sticker' && (
              <Field as="select" label="Shape" value={shape} onChange={(e) => setShape(e.target.value)}>
                <option value="square">Square</option><option value="circle">Circular</option>
              </Field>
            )}
            {product !== 'bagtag' && (
              <Field as="select" label={product === 'sticker' ? 'QR grid size' : 'Disc diameter'} value={size} onChange={(e) => setSize(Number(e.target.value))}>
                {CM_SIZES.map((cm) => <option key={cm} value={cm}>{product === 'sticker' ? `${cm} x ${cm} cm` : `${cm} cm`}</option>)}
              </Field>
            )}
            {faces.length > 1 && (
              <fieldset className="chips">
                <legend>Face</legend>
                {faces.map((f) => (
                  <label key={f} className={`chip ${activeFace === f ? 'on' : ''}`}>
                    <input type="radio" name="face" value={f} checked={activeFace === f} onChange={() => { setFace(f); setSelected(null); }} />
                    {FACE_LABELS[f]} {f === 'front' ? '(Brand)' : '(QR + URL)'}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
          <div className="canvas-stage">
            <TagArt tag={SAMPLE_TAG} sizeKey={key} face={activeFace} elements={elements} lostFound={lostFound}
              width={Math.min(340, Math.max(220, g.w * 5))} selected={sel} onSelect={setSelected} />
          </div>
          <p className="muted small">Live preview · {Number(g.w.toFixed(1))} x {Number(g.h.toFixed(1))} mm · click an element to select it</p>
          <div role="status" aria-live="polite" className="stack">
            {warnings.length === 0
              ? <p className="ok">✓ Everything fits inside the printable area.</p>
              : warnings.map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
          </div>
          {product === 'keychain' && <p className="muted small">The keychain ring and chain are added in production and are never printed.</p>}
        </section>

        <section className="card stack" aria-label="Properties">
          {sel ? (
            <>
              <h2 className="h3"><Icon name="design" size={18} /> {ELEMENT_LABELS[sel]}</h2>
              <NumberSlider label={sel === 'qr' ? 'Size (width x height)' : sel === 'graphic' ? 'Graphic size' : 'Text size'} min={minS}
                max={Number((maxS ?? g.w).toFixed(1))} step={0.1} value={Number(elements[sel].s.toFixed(1))} onChange={(v) => change(sel, { s: v })} />
              <NumberSlider label={sel === 'scan' ? 'Distance from the edge' : 'Position X (centre)'} min={0} max={Number(g.w.toFixed(1))} step={0.1} value={Number(elements[sel].x.toFixed(1))} onChange={(x) => change(sel, { x })} />
              <NumberSlider label="Position Y (centre)" min={0} max={Number(g.h.toFixed(1))} step={0.1} value={Number(elements[sel].y.toFixed(1))} onChange={(y) => change(sel, { y })} />
              <p className="field-label">Alignment</p>
              <div className="align-btns" role="group" aria-label="Align">
                {['left', 'center', 'right', 'top', 'middle', 'bottom'].map((a) => (
                  <Button key={a} variant="ghost" onClick={() => align(a)}>{a[0].toUpperCase() + a.slice(1)}</Button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="h3">Properties</h2>
              <p className="muted">Select an element on the canvas or in the list to move, resize or align it.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
