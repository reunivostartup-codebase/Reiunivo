import { useTranslation } from 'react-i18next';
import { ELEMENT_LABELS } from '../../../constants/products';

const ELEMENT_ICONS = { deco: '〰', brand: 'R', scan: 'Aa', qr: '▦', url: '🔗', alert: 'T' };

// The Design Studio's list of artwork elements on this face: pick one to edit it, or switch an optional one on or off.
export default function ElementList({ elements, required, selected, onSelect, onChange }) {
  const { t } = useTranslation();
  return (
    <section className="card stack" aria-label={t('studio.design.elementsLabel')}>
      <div><h2 className="h3">{t('studio.design.elementsTitle')}</h2><p className="muted small">{t('studio.design.elementsHint')}</p></div>
      <ul className="element-list">
        {Object.keys(elements).map((id) => (
          <li key={id} className={selected === id ? 'on' : ''}>
            <span className="el-icon" aria-hidden="true">{ELEMENT_ICONS[id]}</span>
            <button type="button" className="el-name" onClick={() => onSelect(id)} disabled={!elements[id].on || id === 'deco'} aria-pressed={selected === id}>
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
        ))}
      </ul>
    </section>
  );
}
