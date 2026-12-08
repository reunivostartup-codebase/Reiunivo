import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Button, EmptyState, useError } from '../components/common';
import { ROUTES, foundPath } from '../constants/routes';
import { resolveShortApi } from '../services/apiCalls';

// A printed QR opens <site>/s/K7M2QXP. The backend says which tag that is, and the finder lands straight in its
// anonymous chat page.
export default function ShortLink() {
  const { short } = useParams();
  const showError = useError();
  const [code, setCode] = useState(undefined); // undefined = looking up, null = unknown code

  useEffect(() => {
    let live = true;
    resolveShortApi(short).then(({ code: c }) => live && setCode(c)).catch((err) => {
      if (!live) return;
      setCode(null);
      if (err.code !== 'TAG_NOT_FOUND') showError(err);
    });
    return () => { live = false; };
  }, [short, showError]);

  if (code) return <Navigate to={foundPath(code)} replace />;
  if (code === undefined) return <p className="center muted">Opening this tag…</p>;
  return (
    <EmptyState icon="🤔" title="We couldn't find this tag" action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">Type the code instead</Button>}>
      Check the code printed under the QR, or hand the item in at the nearest reception or help desk.
    </EmptyState>
  );
}
