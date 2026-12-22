import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useError } from '../../components/common';
import { getFoundTagApi } from '../../services/apiCalls';

// Loads the public view of a tag for the finder page and records one "scan" per visit.
// Returns undefined while loading, null when the code isn't linked (or the lookup failed),
// else { tag, visual, canCall } (visual: the item illustration key; canCall: masked calling works).
export default function useFoundTag(code) {
  const { addEvent, user } = useApp();
  const showError = useError();
  const [found, setFound] = useState(undefined);

  useEffect(() => {
    let live = true;
    setFound(undefined);
    getFoundTagApi(code).then(({ tag, visual, canCall }) => live && setFound(tag ? { tag, visual, canCall: !!canCall } : null)).catch((err) => {
      if (!live) return;
      setFound(null);
      if (err.code !== 'TAG_NOT_FOUND') showError(err); // a wrong code just shows the "not linked" page; real failures get the popup
    });
    return () => { live = false; };
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  // Record the scan once per visit. Owners previewing their own tag don't count.
  const tag = found?.tag;
  const scanned = useRef(false);
  useEffect(() => {
    if (scanned.current || tag?.status !== 'active' || tag.ownerId === user?.id) return;
    scanned.current = true;
    addEvent(tag.code, { type: 'scan', place: 'Location not shared' });
  }, [tag?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  return found;
}
