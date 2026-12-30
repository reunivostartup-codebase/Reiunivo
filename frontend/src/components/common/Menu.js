import { useEffect, useRef, useState } from 'react';
import Icon from '../studio/Icon';

// A compact overflow ("kebab") menu: a three-dot button that opens a small list of actions.
// `items` is [{ key, label, icon, onSelect, danger }]; a falsy item is skipped (e.g. an action the state forbids).
export default function Menu({ items, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="menu" ref={ref}>
      <button type="button" className="menu-trigger" aria-haspopup="menu" aria-expanded={open} aria-label={label}
        onClick={() => setOpen((v) => !v)}>
        <Icon name="more" size={18} />
      </button>
      {open && (
        <ul className="menu-list" role="menu">
          {items.filter(Boolean).map((it) => (
            <li key={it.key} role="none">
              <button type="button" role="menuitem" className={`menu-item ${it.danger ? 'menu-item--danger' : ''}`}
                onClick={() => { setOpen(false); it.onSelect(); }}>
                {it.icon && <Icon name={it.icon} size={16} />} {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
