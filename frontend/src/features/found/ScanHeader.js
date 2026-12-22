import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../../constants/routes';
import Brand from './Brand';

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const PinIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
);

// The finder page's fixed top bar: Reunivo, Call (Masked), Report Found and a small "more" menu.
// report = useReportFound(). Report Found gently bobs and glows until the finder first taps it (see .btn-found).
export default function ScanHeader({ onCall, report, name, onName, loggedIn }) {
  const { t } = useTranslation();
  const menu = useRef(null);
  const closeMenu = () => { if (menu.current) menu.current.open = false; };
  const { status, tapped } = report;
  const label = { locating: 'locating', sending: 'sending', sent: 'sent' }[status] ?? 'report';

  return (
    <header className="scan-top">
      <div className="scan-top-row">
        <Brand />
        <details className="scan-more" ref={menu}>
          <summary aria-label={t('finder.scan.more')}><span aria-hidden="true">⋮</span></summary>
          <div className="scan-menu">
            <button type="button" onClick={() => { closeMenu(); onName(); }}>
              {name ? t('finder.scan.nameSet', { name }) : t('finder.scan.addName')}
            </button>
            <Link to={ROUTES.SCAN_FOUND} onClick={closeMenu}>{t('finder.scan.another')}</Link>
            {loggedIn
              ? <Link to={ROUTES.MY_TAGS} onClick={closeMenu}>{t('app.nav.myTags')}</Link>
              : <Link to={ROUTES.LOGIN} onClick={closeMenu}>{t('app.nav.logIn')}</Link>}
          </div>
        </details>
      </div>
      <div className="scan-actions">
        <div className="scan-action">
          <button type="button" className="btn-call" onClick={onCall}>
            <PhoneIcon /><span>{t('finder.scan.call')}</span>
          </button>
          <small>🔒 {t('finder.scan.callHelp')}</small>
        </div>
        <div className="scan-action">
          <button type="button" className={`btn-found${!tapped && status !== 'sent' ? ' btn-found--pulse' : ''}${status === 'sent' ? ' btn-found--done' : ''}`}
            onClick={report.report} aria-busy={status === 'locating' || status === 'sending'}>
            {status === 'sent' ? <CheckIcon /> : <PinIcon />}<span>{t(`finder.scan.found.${label}`)}</span>
          </button>
          <small>{t('finder.scan.foundHelp')}</small>
        </div>
      </div>
    </header>
  );
}
