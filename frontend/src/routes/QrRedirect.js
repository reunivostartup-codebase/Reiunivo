import { Navigate, useSearchParams } from 'react-router-dom';
import { QR_PARAM, ROUTES, foundPath } from '../constants/routes';
import { isValidCode, normalize } from '../utils/qr';

// A scanned QR opens  <site>/?qrId=RV-000000001  and lands straight on that tag's finder page.
// Without qrId the wrapped page renders as usual. A malformed id goes to the "type your code" page.
export default function QrRedirect({ children }) {
  const [params] = useSearchParams();
  const raw = params.get(QR_PARAM);
  if (raw === null) return children;
  const code = normalize(raw);
  return <Navigate to={isValidCode(code) ? foundPath(code) : ROUTES.SCAN_FOUND} replace />;
}
