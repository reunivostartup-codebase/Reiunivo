import { useTranslation } from 'react-i18next';
import { ELEMENT_LABELS } from '../../../constants/products';

const ELEMENT_ICONS = { deco: '〰', brand: 'R', scan: 'Aa', qr: '▦', url: '🔗', alert: 'T', graphic: '🖼' };

// The Design Studio's list of artwork elements on this face: pick one to edit it, or switch an optional one on or off.
export default function ElementList({ elements, required, selected, onSelect, onChange }) {
  const { t } = useTranslation();
  return (
    <section className="card stack" aria-label={t('studio.design.elementsLabel')}>
      <div><h2 className="h3">{t('studio.design.elementsTitle')}</h2><p className="muted small">{t('studio.design.elementsHint')}</p></div>
      <ul className="element-list">
        {Object.keys(elements).map((id) => {
          const on = id === 'deco' ? [0, 1, 2, 3].every((i) => selected.includes(`deco:${i}`)) : selected.includes(id);
          return (
          <li key={id} className={on ? 'on' : ''}>
            <span className="el-icon" aria-hidden="true">{ELEMENT_ICONS[id]}</span>
            <button type="button" className="el-name" onClick={(e) => onSelect(id, e.shiftKey || e.metaKey || e.ctrlKey)} disabled={!elements[id].on} aria-pressed={on}>
              {ELEMENT_LABELS[id]}
            </button>
            {required.includes(id)
              ? <span className="muted small">{t('studio.design.required')}</span>
              : (
                <label className="switch">
                  <input type="checkbox" role="switch" checked={elements[id].on} onChange={(e) => onChange(id, { on: e.target.checked })} aria-label={t('studio.design.show', { element: ELEMENT_LABELS[id] })} />
                  <span aria-hidden="true" />
                </label>
              )}
          </li>
          );
        })}
      </ul>
    </section>
  );
}
