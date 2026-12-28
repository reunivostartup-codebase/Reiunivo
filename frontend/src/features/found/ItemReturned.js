import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common';
import { ROUTES } from '../../constants/routes';
import Brand from './Brand';

// Shown once the finder marks the handover complete: a calm, positive close to the flow (step 4 of the
// landing-page workflow). "Report Another Item" sends them back to scan a new code; "Go to Reunivo" goes home.
export default function ItemReturned() {
  const { t } = useTranslation();
  return (
    <div className="scan scan--plain scan-returned">
      <header className="scan-top"><Brand /></header>
      <div className="scan-returned-body">
        <span className="scan-returned-check" aria-hidden="true">
          <i className="scan-returned-spark scan-returned-spark--1" />
          <i className="scan-returned-spark scan-returned-spark--2" />
          <i className="scan-returned-spark scan-returned-spark--3" />
          <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true" focusable="false">
            <path fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <h1>{t('finder.found.returnedTitle')}</h1>
        <p>{t('finder.found.returnedText')}</p>
        <div className="scan-returned-actions">
          <Button to={ROUTES.SCAN_FOUND} variant="ghost" block>{t('finder.found.reportAnother')}</Button>
          <Button to={ROUTES.HOME} block>{t('finder.found.goHome')}</Button>
        </div>
      </div>
    </div>
  );
}
