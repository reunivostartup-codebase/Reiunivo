// Every URL in the app. Use these instead of typing paths, so a rename is a one-line change.
export const ROUTES = {
  HOME: '/',
  SCAN_FOUND: '/scanFoundQr',
  LOGIN: '/login',
  SCAN_QR: '/scanQR',
  MY_TAGS: '/allQRsListed',
  GENERATE: '/generateQR',
};

export const foundPath = (code) => `${ROUTES.SCAN_FOUND}/${code}`;
export const tagPath = (code) => `${ROUTES.MY_TAGS}/${code}`;
export const homeFor = (user) => (user.role === 'admin' ? ROUTES.GENERATE : ROUTES.MY_TAGS);
