// Every URL in the app. Use these instead of typing paths, so a rename is a one-line change.
export const ROUTES = {
  HOME: '/',
  SCAN_FOUND: '/scanFoundQr',
  LOGIN: '/login',
  SIGNUP: '/signup',
  SCAN_QR: '/scanQR',
  MY_TAGS: '/allQRsListed',
  MESSAGES: '/messages',
  GENERATE: '/generateQR',
  SHORT: '/s',
};

// A scanned QR code opens  /?qrId=RV-000000001  (see routes/QrRedirect.js).
export const QR_PARAM = 'qrId';
export const qrLink = (code) => `/?${QR_PARAM}=${code}`;
export const foundPath = (code) => `${ROUTES.SCAN_FOUND}/${code}`;
export const tagPath = (code) => `${ROUTES.MY_TAGS}/${code}`;
// The owner's inbox, optionally narrowed to one item and/or with one conversation open.
export const messagesPath = ({ item, chat } = {}) => {
  const q = new URLSearchParams();
  if (item) q.set('item', item);
  if (chat) q.set('chat', chat);
  const s = q.toString();
  return s ? `${ROUTES.MESSAGES}?${s}` : ROUTES.MESSAGES;
};
// Where someone lands after logging in. Everyone, admins included, starts in the user view (admins switch with Admin view).
export const homeFor = () => ROUTES.MY_TAGS;
