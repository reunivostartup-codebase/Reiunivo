import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { codeFromScan } from '../../utils/qr';
import Button from './Button';
import { useError } from './ErrorDialog';

// Camera scanner. Press "Scan with camera", point at the tag's QR, and onCode(code) gets the full code
// (e.g. "RV-000000002"). Uses the browser's built-in QR detector when it has one, and jsQR otherwise
// (loaded only then, so it stays out of the main download).
export default function QrScanner({ onCode }) {
  const { t } = useTranslation(); // texts: app.qrScanner.*
  const [active, setActive] = useState(false);
  const showError = useError();
  const video = useRef(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (!active) return undefined;
    let stream, timer, stopped = false;
    const canvas = document.createElement('canvas');
    const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
    const decoder = detector ? null : import('jsqr').then((m) => m.default);

    const read = async () => {
      const el = video.current;
      if (stopped || !el) return;
      let text = '';
      if (el.readyState >= 2 && el.videoWidth) {
        try {
          if (detector) {
            text = (await detector.detect(el))[0]?.rawValue ?? '';
          } else {
            canvas.width = el.videoWidth;
            canvas.height = el.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(el, 0, 0);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            text = (await decoder)(img.data, img.width, img.height)?.data ?? '';
          }
        } catch { /* skip this frame */ }
      }
      const code = codeFromScan(text);
      if (code && !stopped) { setActive(false); onCodeRef.current(code); return; }
      timer = setTimeout(read, 250);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play().catch(() => {});
        read();
      } catch {
        showError('CAMERA_UNAVAILABLE');
        setActive(false);
      }
    })();

    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [active, showError]);

  return (
    <div className="stack">
      <div className="scanner" aria-hidden={!active}>
        {active ? <video ref={video} muted playsInline aria-label={t('app.qrScanner.preview')} /> : <span />}
      </div>
      <Button type="button" variant="ghost" onClick={() => setActive(!active)}>
        {active ? t('app.qrScanner.stop') : t('app.qrScanner.start')}
      </Button>
    </div>
  );
}
