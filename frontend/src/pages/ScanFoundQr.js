import { useParams } from 'react-router-dom';
import { EnterCode, FoundTag } from '../features/found';

// Public page a QR leads to (no login): the found item when the URL has a code, else the "enter a code" page.
// Location is asked for only if the finder chooses to share it.
export default function ScanFoundQr() {
  const { code } = useParams();
  return code ? <FoundTag code={code} /> : <EnterCode />;
}
