import { Navigate, useLocation } from 'react-router-dom';
import { Button, EmptyState } from '../components/common';
import { QR_PARAM, ROUTES, foundPath } from '../constants/routes';
import { isValidCode, normalize } from '../utils/qr';

export default function NotFound() {
  // Also accept the path form of a scan link: /qrId=RV-000000001
  const { pathname } = useLocation();
  const raw = pathname.startsWith(`/${QR_PARAM}=`) ? pathname.slice(QR_PARAM.length + 2) : null;
  if (raw !== null) return <Navigate to={isValidCode(raw) ? foundPath(normalize(raw)) : ROUTES.SCAN_FOUND} replace />;

  return (
    <EmptyState icon="🧭" title="This page got lost" action={<Button to={ROUTES.HOME}>Take me home</Button>}>
      Unlike your things, we can't find it.
    </EmptyState>
  );
}
