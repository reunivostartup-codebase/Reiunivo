import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QR_PARAM, ROUTES, foundPath } from '../constants/routes';
import { shortCodeForApi } from '../services/apiCalls';
import { isShortCode, isValidCode, normalize } from '../utils/qr';

// QRs printed before short links hold  <site>/?qrId=RV-000000001. Those now go through the tag's short link
// (<site>/s/K7M2QXP) like every new QR, so the two kinds behave the same. When the short code can't be looked up
// (unknown tag, network error, older backend), the QR still opens the tag's finder page directly, as it always has.
// Without qrId the wrapped page renders as usual. A malformed id goes to the "type your code" page.
export default function QrRedirect({ children }) {
  const [params] = useSearchParams();
  const raw = params.get(QR_PARAM);
  const code = raw === null ? '' : normalize(raw);
  const valid = isValidCode(code);
  const { t } = useTranslation(); // texts: app.shortLink.*
  const [target, setTarget] = useState(null); // null = still looking up the short code

  useEffect(() => {
    if (!valid) return undefined;
    let live = true;
    setTarget(null);
    shortCodeForApi(code)
      .then(({ shortCode }) => live && setTarget(isShortCode(shortCode) ? `${ROUTES.SHORT}/${shortCode}` : foundPath(code)))
      .catch(() => live && setTarget(foundPath(code)));
    return () => { live = false; };
  }, [code, valid]);

  if (raw === null) return children;
  if (!valid) return <Navigate to={ROUTES.SCAN_FOUND} replace />;
  if (!target) return <p className="center muted">{t('app.shortLink.opening')}</p>;
  return <Navigate to={target} replace />;
}
