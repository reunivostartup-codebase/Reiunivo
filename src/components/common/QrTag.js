import { QRCodeSVG } from 'qrcode.react';
import { finderUrl } from '../../utils/qr';

// The physical tag as it will be printed: QR + short code under it.
export default function QrTag({ code, size = 'small', compact }) {
  return (
    <figure className={`qr-tag qr-tag--${size}${compact ? ' qr-tag--compact' : ''}`}>
      <span className="qr-tag-hole" aria-hidden="true" />
      <span className="qr-tag-brand">reunivo</span>
      <QRCodeSVG value={finderUrl(code)} level="M" bgColor="#FFFFFF" fgColor="#2B1D3E" className="qr-tag-code" title={`QR code for ${code}`} />
      <figcaption>{code}</figcaption>
    </figure>
  );
}
