import { useCallback, useEffect, useState } from 'react';
import { getTagsApi } from '../services/apiCalls';

// The tags the server lets this person see, kept in memory. ready turns true once the first load has answered
// (even if it failed: the app then opens with an empty list). showError is the error popup (useError()).
export default function useTagList(showError) {
  const [codes, setCodes] = useState([]);
  const [ready, setReady] = useState(false);

  // Fetch the latest tags. Called on app start and every time My tags opens.
  // A failure shows the popup (with Try again) and leaves the list as it was.
  const refreshTags = useCallback(
    () => getTagsApi().then(({ tags }) => setCodes(tags)).catch((err) => showError(err, { onRetry: () => refreshTags() })),
    [showError],
  );

  useEffect(() => {
    let live = true;
    refreshTags().finally(() => live && setReady(true));
    return () => { live = false; };
  }, [refreshTags]);

  // Background refresh (owner alerts): no popup when it fails, the next try may work. Resolves to the tags or null.
  const pollTags = useCallback(() => getTagsApi().then(({ tags }) => { setCodes(tags); return tags; }).catch(() => null), []);

  // Merge changes into one tag: fn(tag) returns the changed fields.
  const update = useCallback((code, fn) => setCodes((all) => all.map((c) => (c.code === code ? { ...c, ...fn(c) } : c))), []);

  return { codes, setCodes, ready, refreshTags, pollTags, update };
}
