import { useCallback, useState } from 'react';
import { sendLocationApi } from '../services/apiCalls';

// Finder location, only when the finder asks to share it while reporting a found item. Nothing happens on page load.
// request() shows the browser's own "Allow location?" prompt; once allowed, the position goes to POST /api/sendlocation.
// status: 'idle' | 'asking' | 'shared' | 'denied' | 'unavailable'. place is a readable text for the owner.
const LOCATION_DECIMALS = 4; // about 11 m: precise enough to find the item, and the finder chose to share it

// Returns { status, place, request } for the tag with this code (null on the lookup page).
export default function useSendLocation(code) {
  const [status, setStatus] = useState('idle');
  const [place, setPlace] = useState('');

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) { setStatus('unavailable'); return; }
    setStatus('asking');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = coords.latitude.toFixed(LOCATION_DECIMALS);
        const lng = coords.longitude.toFixed(LOCATION_DECIMALS);
        setPlace(`Near ${lat}, ${lng}`);
        setStatus('shared');
        // Background call: a failure here must not interrupt the finder, so it is not shown in a popup.
        sendLocationApi({ code, lat: Number(lat), lng: Number(lng) }).catch(() => {});
      },
      () => setStatus('denied'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [code]);

  return { status, place, request };
}
