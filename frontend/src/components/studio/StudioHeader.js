import { useTranslation } from 'react-i18next';
import Icon from './Icon';

const FLOW = ['products', 'lostfound', 'design', 'print']; // labels in studio.header.flow

// Page title for a studio section: icon tile, serif title (with an optional coral accent), intro text and actions.
export default function StudioHeader({ icon, tone = 'coral', title, accent, sub, step, go, children }) {
  return (
    <header className="studio-head">
      <div className="studio-head-main">
        <span className={`icon-tile icon-tile--${tone}`}><Icon name={icon} size={26} /></span>
        <div>
          <h1 className="studio-title">{title}{accent && <> <span className="accent">{accent}</span></>}</h1>
          {sub && <p className="muted">{sub}</p>}
        </div>
      </div>
      {children && <div className="studio-head-actions">{children}</div>}
      {step && <Steps current={step} go={go} />}
    </header>
  );
}

// Products → Lost & Found → Design → Print. Steps before the current one show a tick.
function Steps({ current, go }) {
  const { t } = useTranslation();
  const at = FLOW.indexOf(current);
  return (
    <ol className="flow-steps" aria-label={t('studio.header.flowLabel')}>
      {FLOW.map((key, i) => (
        <li key={key} className={i < at ? 'done' : i === at ? 'on' : ''}>
          <button type="button" onClick={() => go?.(key)} aria-current={i === at ? 'step' : undefined}>
            <span className="flow-dot">{i < at ? <Icon name="check" size={16} /> : i + 1}</span>
            <span>{t(`studio.header.flow.${key}`)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
