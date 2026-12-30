import { QR_PARAM, ROUTES, qrLink } from '../constants/routes';

// Every tag id is "RV-" + 9 digits, e.g. RV-000000001. The RV- part is fixed (shown in the input);
// the 9 digits are printed on the tag and typed or scanned by the user.
// Longest note a finder can be shown, and the longest item name.
export const NOTE_MAX = 500;
export const ITEM_NAME_MAX = 60;

export const CODE_PREFIX = 'RV-';
const CODE_DIGITS = 9;

const digitsOf = (value = '') => String(value).replace(/^\s*rv/i, '').replace(/\D/g, '');

// The printed short code: RV- plus 7 characters (10 in total). No 0, 1, I, L or O, so it can't be misread.
// The QR holds <site>/s/<7 characters>. Must match backend ShortCodes.ALPHABET.
export const SHORT_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const SHORT_LENGTH = 7;
const SHORT_RE = new RegExp(`^[${SHORT_ALPHABET}]{${SHORT_LENGTH}}$`);

// Letters and digits only, upper case, without the RV prefix. "RV" counts as the prefix only when the rest is a whole
// code (7 or 9 characters), because a short code may itself start with R and V.
// A typed or pasted short URL (reunivo.app/s/K7M2QXP, as printed under the QR) counts as its 7 characters.
const rawOf = (value = '') => {
  const link = String(value).match(/\/s\/([A-Za-z0-9]+)\/?\s*$/);
  const s = (link ? link[1] : String(value)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.startsWith('RV') && (s.length === 9 || s.length === 11) ? s.slice(2) : s;
};

// For typing in the code box: letters and digits, upper case, at most 9 (a pasted "RV-K7M2QXP" works too).
export const cleanCodeInput = (value = '') => rawOf(value).slice(0, CODE_DIGITS);

export const isShortCode = (value) => SHORT_RE.test(rawOf(value));

// Either kind of code a person may type or scan: "RV-000000001" (old tags) or "RV-K7M2QXP" (printed short code).
export const normalizeAny = (value = '') => {
  const raw = rawOf(value);
  if (/^\d{9}$/.test(raw) || SHORT_RE.test(raw)) return `${CODE_PREFIX}${raw}`;
  return '';
};

// Whatever was typed, as "RV-" + its letters and digits, without checking it is a real code. '' when empty.
// Only for local mock runs (services/mockMode.js), where any code is accepted.
export const anyCode = (value = '') => (rawOf(value) ? `${CODE_PREFIX}${rawOf(value)}` : '');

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
// A short link (<site>/s/K7M2QXP) or a printed short code gives "RV-K7M2QXP": resolve it with resolveShortApi.
export const codeFromScan = (text = '') => {
  let raw = String(text).trim();
  try {
    const url = new URL(raw);
    const short = url.pathname.match(/\/s\/([^/]+)\/?$/);
    raw = short ? short[1] : url.searchParams.get(QR_PARAM) ?? decodeURIComponent(url.pathname.split('/').pop()).replace(`${QR_PARAM}=`, '');
  } catch { /* not a link: treat the text as the code itself */ }
  if (isShortCode(raw)) return `${CODE_PREFIX}${rawOf(raw)}`;
  const code = normalize(raw);
  return isValidCode(code) ? code : '';
};

// Where a scanned QR leads in the app, following its link as a phone camera would: a short link (or printed short
// code) opens /s/K7M2QXP; an old link or bare code opens /?qrId=RV-000000001, which goes on through its short link.
// Takes what QrScanner hands over (codeFromScan's result). '' when it isn't one of ours.
export const scanPath = (code = '') => {
  if (isShortCode(code)) return `${ROUTES.SHORT}/${rawOf(code)}`;
  return isValidCode(code) ? qrLink(normalize(code)) : '';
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

// What a new QR holds: the tag's own short link. Tags without a short code keep the old ?qrId= link.
export const shortLink = (shortCode) => `${siteUrl()}/s/${shortCode}`;
export const qrValue = (tag) => (tag.shortCode ? shortLink(tag.shortCode) : finderUrl(tag.code));
// The 10 characters RV-K7M2QXP: the tag's name in the inventory, previews and messages.
export const printedCode = (tag) => (tag.shortCode ? `${CODE_PREFIX}${tag.shortCode}` : tag.code);
// What is printed under the QR: the tag's short URL, e.g. x.gd/k7m2qx (never more than PRINTED_MAX characters), which
// anyone can type into a browser to reach the tag's chat even when the QR is too damaged to scan. The backend makes it
// with the free x.gd shortener (backend ShortLinks); it leads to <site>/s/K7M2QXP.
// A tag never prints its code instead: Print Setup makes any missing short URLs first and won't print without them.
// Until then previews show LINK_PENDING. The QR itself always holds our own link (qrValue).
export const PRINTED_MAX = 11;
export const LINK_PENDING = 'x.gd/······';
export const hasShortLink = (tag) => !!tag?.shortUrl && tag.shortUrl.length <= PRINTED_MAX;
// Always lower-case: the short URL must resolve the same way whether it's clicked, typed or pasted.
export const printedLink = (tag) => (hasShortLink(tag) ? tag.shortUrl.toLowerCase() : LINK_PENDING);
// The longest printed text, for sizing it: the same room for every tag, whichever of the two it prints.
export const printedLinkLength = () => PRINTED_MAX;

export const formatDate = (iso, withTime = false) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime && { hour: 'numeric', minute: '2-digit' }) });