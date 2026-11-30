import { useEffect, useRef, useState } from 'react';
import { sendLocationApi } from '../services/apiCalls';

// Finder location. As soon as the page opens it asks the browser for the position (the browser shows its own
// "Allow location?" prompt, which no page can skip) and, once allowed, sends it to POST /api/sendlocation.
// Coordinates are rounded to LOCATION_DECIMALS (2 = about 1 km), so only an approximate place leaves the device.
//
// Returns undefined while waiting for the answer, null when refused / unavailable, else { lat, lng } as strings.
// Pass enabled=false to wait (e.g. until the tag has loaded). `code` is the tag, or null on the lookup page.
export const LOCATION_DECIMALS = 2;

export default function useSendLocation({ code = null, enabled = true } = {}) {
  const [geo, setGeo] = useState(undefined);
  const sentFor = useRef(undefined); // the code we already sent for (null is a real value: the lookup page)

  useEffect(() => {
    if (!enabled) return;
    if (!('geolocation' in navigator)) { setGeo(null); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = coords.latitude.toFixed(LOCATION_DECIMALS);
        const lng = coords.longitude.toFixed(LOCATION_DECIMALS);
        setGeo({ lat, lng });
        if (sentFor.current === code) return; // once per page visit, even when React re-runs the effect
        sentFor.current = code;
        // Background call: a failure here must not interrupt the finder, so it is not shown in a popup.
        sendLocationApi({ code, lat: Number(lat), lng: Number(lng) }).catch(() => {});
      },
      () => setGeo(null),
      { timeout: 15000, maximumAge: 60000 },
    );
  }, [enabled, code]);

  return geo;
}
