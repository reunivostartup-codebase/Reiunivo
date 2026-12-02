import { QR_PARAM, qrLink } from '../constants/routes';

// Every tag id is "RV-" + 9 digits, e.g. RV-000000001. The RV- part is fixed (shown in the input);
// the 9 digits are printed on the tag and typed or scanned by the user.
// Longest note a finder can be shown, and the longest item name.
export const NOTE_MAX = 500;
export const ITEM_NAME_MAX = 60;

export const CODE_PREFIX = 'RV-';
export const CODE_DIGITS = 9;

const digitsOf = (value = '') => String(value).replace(/^\s*rv/i, '').replace(/\D/g, '');

// For typing: keep only digits (a pasted "RV-000000001" works too) and stop at 9.
export const onlyCodeDigits = (value = '') => digitsOf(value).slice(0, CODE_DIGITS);

// "000000001", "rv 000000001" or "RV-000000001" -> "RV-000000001". Empty stays empty.
export const normalize = (code = '') => {
  const digits = digitsOf(code);
  return digits ? `${CODE_PREFIX}${digits}` : '';
};

export const isValidCode = (code) => new RegExp(`^${CODE_PREFIX}\\d{${CODE_DIGITS}}$`).test(normalize(code));

// A scanned QR holds a link (<site>/?qrId=RV-000000001, /scanFoundQr/RV-000000001 or /qrId=RV-000000001)
// or just the code. Returns the full valid code, or '' when the text isn't one of ours.
export const codeFromScan = (text = '') => {
  let raw = String(text).trim();
  try {
    const url = new URL(raw);
    raw = url.searchParams.get(QR_PARAM) ?? decodeURIComponent(url.pathname.split('/').pop()).replace(`${QR_PARAM}=`, '');
  } catch { /* not a link: treat the text as the code itself */ }
  const code = normalize(raw);
  return isValidCode(code) ? code : '';
};

// The next ids in the sequence after the highest one that exists (the real backend does this in the DB).
export const nextCodes = (existing, count) => {
  const last = Math.max(0, ...existing.map((c) => Number(digitsOf(c.code)) || 0));
  return Array.from({ length: count }, (_, i) => CODE_PREFIX + String(last + 1 + i).padStart(CODE_DIGITS, '0'));
};

// The address printed inside the QR: <site>/?qrId=RV-000000001
// Set VITE_PUBLIC_URL (e.g. https://reunivo.app) so printed QRs always carry your real domain,
// even when they are generated while you run on localhost.
const siteUrl = () => (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, '');
export const finderUrl = (code) => siteUrl() + qrLink(code);

export const formatDate = (iso, withTime = false) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime && { hour: 'numeric', minute: '2-digit' }) });
ss