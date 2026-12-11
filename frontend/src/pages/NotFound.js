import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '../components/common';
import { QR_PARAM, ROUTES, foundPath } from '../constants/routes';
import { isValidCode, normalize } from '../utils/qr';

// Any unknown URL. A path-style scan link (/qrId=RV-…) is still sent on to its finder page.
export default function NotFound() {
  // Also accept the path form of a scan link: /qrId=RV-000000001
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const raw = pathname.startsWith(`/${QR_PARAM}=`) ? pathname.slice(QR_PARAM.length + 2) : null;
  if (raw !== null) return <Navigate to={isValidCode(raw) ? foundPath(normalize(raw)) : ROUTES.SCAN_FOUND} replace />;

  return (
    <EmptyState icon="🧭" title={t('app.notFound.title')} action={<Button to={ROUTES.HOME}>{t('app.notFound.home')}</Button>}>
      {t('app.notFound.text')}
    </EmptyState>
  );
}
