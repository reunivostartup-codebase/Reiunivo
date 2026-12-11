import { useTranslation } from 'react-i18next';

// What the physical product looks like, for choosing it. The keychain shows its ring and chain here only:
// artwork and print previews never include hardware.
export default function ProductIcon({ product, shape = 'square', size = 56 }) {
  const { t } = useTranslation();
  const qr = (x, y, s) => (
    <g fill="#000">
      {[[0, 0], [0.62, 0], [0, 0.62]].map(([a, b]) => (
        <g key={`${a}${b}`}>
          <rect x={x + a * s} y={y + b * s} width={s * 0.38} height={s * 0.38} fill="#000" />
          <rect x={x + a * s + s * 0.07} y={y + b * s + s * 0.07} width={s * 0.24} height={s * 0.24} fill="#fff" />
          <rect x={x + a * s + s * 0.13} y={y + b * s + s * 0.13} width={s * 0.12} height={s * 0.12} />
        </g>
      ))}
      <rect x={x + s * 0.62} y={y + s * 0.62} width={s * 0.14} height={s * 0.14} />
      <rect x={x + s * 0.84} y={y + s * 0.84} width={s * 0.16} height={s * 0.16} />
      <rect x={x + s * 0.45} y={y + s * 0.47} width={s * 0.1} height={s * 0.1} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="product-icon">
      {product === 'sticker' && shape === 'circle' && (
        <>
          <circle cx="32" cy="32" r="28" fill="#fff" stroke="#2B1D3E" strokeWidth="2" />
          {qr(19, 15, 26)}
          <rect x="22" y="45" width="20" height="3" rx="1.5" fill="#2B1D3E" />
        </>
      )}
      {product === 'sticker' && shape !== 'circle' && (
        <>
          <rect x="6" y="4" width="52" height="56" rx="8" fill="#fff" stroke="#2B1D3E" strokeWidth="2" />
          {qr(15, 10, 34)}
          <rect x="20" y="49" width="24" height="3" rx="1.5" fill="#2B1D3E" />
        </>
      )}
      {product === 'bagtag' && (
        <>
          <rect x="15" y="2" width="34" height="60" rx="4" fill="#B8A1D9" stroke="#2B1D3E" strokeWidth="2" />
          <rect x="26" y="6" width="12" height="3.5" rx="1.75" fill="#FCF6F3" stroke="#2B1D3E" strokeWidth="1" />
          <text x="32" y="36" fontSize="7.5" textAnchor="middle" fill="#fff" fontWeight="800" fontFamily="system-ui">{t('studio.brand')}</text>
        </>
      )}
      {product === 'keychain' && (
        <>
          <circle cx="32" cy="10" r="7" fill="none" stroke="#9A93A3" strokeWidth="2.5" />
          <path d="M32 17 v6" stroke="#9A93A3" strokeWidth="2.5" />
          <circle cx="32" cy="42" r="19" fill="#B8A1D9" stroke="#2B1D3E" strokeWidth="2" />
          <circle cx="32" cy="26" r="2" fill="#FCF6F3" stroke="#2B1D3E" strokeWidth="1" />
          <text x="32" y="45" fontSize="7" textAnchor="middle" fill="#fff" fontWeight="800" fontFamily="system-ui">{t('studio.brand')}</text>
        </>
      )}
    </svg>
  );
}
