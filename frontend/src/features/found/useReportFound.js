import { useCallback, useRef, useState } from 'react';
import { useError } from '../../components/common';
import { reportFoundApi } from '../../services/apiCalls';

// About 11 m: precise enough to walk to the item. The finder chose to share it, once, for this report only.
const DECIMALS = 4;
const round = (n) => Number(n.toFixed(DECIMALS));

/**
 * Report Found. report() asks the browser for the position (only now, after the tap: never on page load), sends it
 * once and stops; nothing keeps tracking the finder. When location is refused or unavailable, status becomes
 * 'needPlace' and reportPlace(text) sends a typed place instead. Success is shown only after the server confirmed it.
 * status: idle | locating | sending | sent | needPlace.  tapped: the finder has used the button (its animation stops).
 * placeOpen: the "type the place" sheet should show (from 'needPlace' until it is sent or closed).
 * onSent(message) gets the chat message the server created.
 */
export default function useReportFound({ code, finderId, name, onSent }) {
  const showError = useError();
  const [status, setStatus] = useState('idle');
  const [tapped, setTapped] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const busy = useRef(false);

  const send = useCallback(async (where, fallback) => {
    if (busy.current) return false;
    busy.current = true;
    setStatus('sending');
    try {
      const { message } = await reportFoundApi(code, { finderId, name: name || undefined, ...where });
      setStatus('sent');
      setPlaceOpen(false);
      onSent?.(message);
      return true;
    } catch (err) {
      setStatus(fallback);
      showError(err);
      return false;
    } finally {
      busy.current = false;
    }
  }, [code, finderId, name, onSent, showError]);

  const report = useCallback(() => {
    setTapped(true);
    if (busy.current) return;
    const needPlace = () => { setStatus('needPlace'); setPlaceOpen(true); };
    if (!('geolocation' in navigator)) { needPlace(); return; }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => send({ lat: round(coords.latitude), lng: round(coords.longitude), accuracy: Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : undefined }, 'idle'),
      needPlace, // refused, no signal or timed out: offer typing the place
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [send]);

  const reportPlace = useCallback((place) => send({ place }, 'needPlace'), [send]);
  const cancelPlace = useCallback(() => { setPlaceOpen(false); setStatus((s) => (s === 'needPlace' ? 'idle' : s)); }, []);

  return { status, tapped, placeOpen, report, reportPlace, cancelPlace };
}
