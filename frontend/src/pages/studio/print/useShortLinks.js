import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { hasShortLink } from '../../../utils/qr';

const CHUNK = 10; // codes per request (the backend takes at most 20)

// Every printed tag must carry its short URL (is.gd/…), so a finder can type it when the QR is damaged.
// For the codes in a print job this makes any missing ones right away, as soon as the job opens, 10 at a time.
// Returns { missing, busy, done, total, failed, retry }: `missing` are the job's tags still without a short URL;
// `failed` is true when the shortener refused (e.g. is.gd's limit of 200 new links an hour) or couldn't be reached.
export default function useShortLinks(tags) {
  const { makeShortLinks } = useApp();
  const missing = tags.filter((tag) => !hasShortLink(tag));
  const key = missing.map((tag) => tag.code).join(',');
  const [state, setState] = useState({ busy: false, done: 0, total: 0, failed: false });
  const tried = useRef('');

  const run = useCallback(async (codes) => {
    setState({ busy: true, done: 0, total: codes.length, failed: false });
    let done = 0;
    try {
      for (let i = 0; i < codes.length; i += CHUNK) {
        const got = await makeShortLinks(codes.slice(i, i + CHUNK));
        done += got.filter(hasShortLink).length;
        setState((s) => ({ ...s, done }));
        if (got.some((tag) => !hasShortLink(tag))) throw new Error('short link refused');
      }
      setState({ busy: false, done, total: codes.length, failed: false });
    } catch {
      setState({ busy: false, done, total: codes.length, failed: true });
    }
  }, [makeShortLinks]);

  // Once per set of missing codes, so a refusal isn't retried in a loop (the admin presses "Try again").
  useEffect(() => {
    if (!key || tried.current === key) return;
    tried.current = key;
    run(key.split(','));
  }, [key, run]);

  return { missing, ...state, retry: () => key && run(key.split(',')) };
}
