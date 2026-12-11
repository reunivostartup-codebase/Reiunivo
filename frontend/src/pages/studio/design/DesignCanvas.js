import { useTranslation } from 'react-i18next';
import { Field } from '../../../components/common';
import TagArt from '../../../components/studio/TagArt';
import { CM_SIZES, FACE_LABELS, PRODUCTS, faceGeometry } from '../../../constants/products';
import { SAMPLE_TAG } from '../../../constants/studioDefaults';
import { checkFace } from '../../../utils/artwork';

// The Design Studio's middle card: shape, size and face pickers, the live face (click an element to select it)
// and its fit warnings. `view` is { product, shape, size, face, faces, key } from DesignStudioTab.
export default function DesignCanvas({ view, elements, lostFound, selected, onSelect, onShape, onSize, onFace }) {
  const { t } = useTranslation();
  const { product, shape, size, face, faces, key } = view;
  const g = faceGeometry(key);
  const warnings = checkFace(key, face, elements, lostFound.alertMessage);
  const sticker = product === 'sticker';

  return (
    <section className="card stack center design-canvas" aria-label={t('studio.design.canvas')}>
      <div className="canvas-bar">
        {sticker && (
          <Field as="select" label={t('studio.design.shape')} value={shape} onChange={(e) => onShape(e.target.value)}>
            {Object.entries(PRODUCTS.sticker.shapes).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Field>
        )}
        {product !== 'bagtag' && (
          <Field as="select" label={sticker ? t('studio.design.gridSize') : t('studio.design.discDiameter')} value={size} onChange={(e) => onSize(Number(e.target.value))}>
            {CM_SIZES.map((cm) => <option key={cm} value={cm}>{t(sticker ? 'studio.design.gridOption' : 'studio.design.cmOption', { cm })}</option>)}
          </Field>
        )}
        {faces.length > 1 && (
          <fieldset className="chips">
            <legend>{t('studio.design.face')}</legend>
            {faces.map((f) => (
              <label key={f} className={`chip ${face === f ? 'on' : ''}`}>
                <input type="radio" name="face" value={f} checked={face === f} onChange={() => onFace(f)} />
                {FACE_LABELS[f]} {t(`studio.design.faceHints.${f}`)}
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <div className="canvas-stage">
        <TagArt tag={SAMPLE_TAG} sizeKey={key} face={face} elements={elements} lostFound={lostFound}
          width={Math.min(340, Math.max(220, g.w * 5))} selected={selected} onSelect={onSelect} />
      </div>
      <p className="muted small">{t('studio.design.livePreview', { w: Number(g.w.toFixed(1)), h: Number(g.h.toFixed(1)) })}</p>
      <div role="status" aria-live="polite" className="stack">
        {warnings.length === 0
          ? <p className="ok">{t('studio.design.allFits')}</p>
          : warnings.map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
      </div>
      {product === 'keychain' && <p className="muted small">{t('studio.design.keychainNote')}</p>}
    </section>
  );
}
