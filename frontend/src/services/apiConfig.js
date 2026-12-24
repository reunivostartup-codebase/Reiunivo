// Empty VITE_API_URL = same origin (the mock service worker answers in dev).
export const getBaseUrl = () => import.meta.env.VITE_API_URL || globalThis.location?.origin || '';

export const endpoints = {
  login: '/api/login',
  me: '/api/me',
  push: '/api/push',
  team: '/api/admin/team',
  tags: '/api/tags',
  generate: '/api/tags/generate',
  ready: '/api/tags/ready',
  shortLinks: '/api/tags/short-links',
  deleteTags: '/api/tags/delete',
  short: '/api/s',
  qrShort: '/api/qr',
  settings: '/api/settings',
  chats: '/api/chats',
  found: '/api/found',
  sendLocation: '/api/sendlocation',
  signup: '/api/signup',
  logout: '/api/logout',
};
