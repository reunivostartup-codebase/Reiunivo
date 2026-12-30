import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, useError, useToast } from '../../components/common';
import ProductIcon from '../../components/studio/ProductIcon';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import { PRODUCTS, REQUIRED_ELEMENTS, designKey, faceGeometry, sizeKey } from '../../constants/products';
import { arrangeAroundQr, resolveElements, toSaved } from '../../utils/artwork';
import DesignCanvas from './design/DesignCanvas';
import ElementList from './design/ElementList';
import PropertiesPanel from './design/PropertiesPanel';

// Separate artwork for each product face. Layouts are saved per product (see designKey) and fit every size of it.
// Product names, hints and face rules are studio.design.productTabs / productHints / faceRules.
export default function DesignStudioTab({ go }) {
  const { t } = useTranslation();
  const toast = useToast();
  const showError = useError();
  const { value: savedDesign, save } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const [draft, setDraft] = useState(savedDesign);
  const [product, setProduct] = useState('sticker');
  const [shape, setShape] = useState('square');
  const [size, setSize] = useState(3);
  const [face, setFace] = useState('front');
  const [selected, setSelected] = useState([]); // selected element ids; a deco corner is "deco:0".."deco:3"
  useEffect(() => setDraft(savedDesign), [savedDesign]);

  const key = sizeKey(product, product === 'bagtag' ? 'card' : size, shape);
  const dk = designKey(key);
  const faces = PRODUCTS[product].faces;
  const activeFace = faces.includes(face) ? face : faces[0];
  const elements = resolveElements(key, activeFace, draft[dk]?.[activeFace]);
  // A hidden element, or one that no longer exists on this face, can't stay selected.
  const sel = selected.filter((id) => (id.startsWith('deco:') ? elements.deco?.on : elements[id]?.on));
  // Select `id`; shift/ctrl-click (additive) toggles it into/out of the current selection instead of replacing it.
  const onSelect = (id, additive) => setSelected((cur) => {
    if (id == null) return [];
    // Selecting "deco" from the element list (rather than a single corner on the canvas) selects every corner.
    const ids = id === 'deco' ? [0, 1, 2, 3].map((i) => `deco:${i}`) : [id];
    if (!additive) return ids;
    const already = ids.every((x) => cur.includes(x));
    return already ? cur.filter((x) => !ids.includes(x)) : [...new Set([...cur, ...ids])];
  });

  const store = (next) => setDraft((d) => ({ ...d, [dk]: { ...d[dk], [activeFace]: toSaved(key, next) } }));
  // Resizing or moving the QR re-arranges the rest around it, so the logo, text and shapes never run into it.
  const change = (id, patch) => {
    const next = { ...elements, [id]: { ...elements[id], ...patch } };
    const qrMoved = id === 'qr' && ['s', 'x', 'y'].some((k) => k in patch);
    store(qrMoved ? arrangeAroundQr(key, activeFace, next) : next);
  };
  // Applies a colour to every selected shape/text; deco corners are stored as deco.colors[i].
  const changeColor = (color) => {
    const decoIdx = sel.filter((id) => id.startsWith('deco:')).map((id) => Number(id.split(':')[1]));
    const plain = sel.filter((id) => !id.startsWith('deco:'));
    if (decoIdx.length) {
      const colors = [0, 1, 2, 3].map((i) => (decoIdx.includes(i) ? color : elements.deco?.colors?.[i]));
      change('deco', { colors });
    }
    plain.forEach((id) => change(id, { color }));
  };
  const arrange = () => store(arrangeAroundQr(key, activeFace, elements));

  const persist = async () => {
    try {
      await save(draft);
      toast(t('studio.design.saved'));
    } catch (err) {
      showError(err, { onRetry: persist });
    }
  };
  // Back to the default layout for this face (until saved).
  const resetFace = () => setDraft((d) => {
    const forProduct = { ...d[dk] };
    delete forProduct[activeFace];
    return { ...d, [dk]: forProduct };
  });

  return (
    <div className="stack">
      <StudioHeader icon="design" tone="coral" title={t('studio.design.title')} sub={t('studio.design.sub')} step="design" go={go}>
        <Button variant="ghost" onClick={arrange}>{t('studio.design.arrange')}</Button>
        <Button variant="ghost" onClick={resetFace}>{t('studio.design.resetFace')}</Button>
        <Button variant="gold" onClick={persist}>{t('studio.design.save')}</Button>
      </StudioHeader>

      <div className="product-tabs" role="tablist" aria-label={t('studio.design.productLabel')}>
        {Object.keys(PRODUCTS).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={product === k} className="product-tab"
            onClick={() => { setProduct(k); setSelected([]); }}>
            <ProductIcon product={k} shape={k === 'sticker' ? shape : undefined} size={36} />
            <span><b>{t(`studio.design.productTabs.${k}`)}</b><small>{t(`studio.design.productHints.${k}`)}</small></span>
          </button>
        ))}
      </div>
      <p className="muted small">{t(`studio.design.faceRules.${product}`)}</p>

      <div className="design-grid">
        <ElementList elements={elements} required={REQUIRED_ELEMENTS[product][activeFace]} selected={sel} onSelect={onSelect} onChange={change} />
        <DesignCanvas view={{ product, shape, size, face: activeFace, faces, key }} elements={elements} lostFound={lostFound}
          selected={sel} onSelect={onSelect} onShape={setShape} onSize={setSize} onFace={(f) => { setFace(f); setSelected([]); }} />
        <PropertiesPanel selected={sel} elements={elements} g={faceGeometry(key)} alertMessage={lostFound.alertMessage} onChange={change} onChangeColor={changeColor} onArrange={arrange} />
      </div>
    </div>
  );
}
