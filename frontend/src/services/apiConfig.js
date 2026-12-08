// Empty VITE_API_URL = same origin (the mock service worker answers in dev).
export const getBaseUrl = () => import.meta.env.VITE_API_URL || globalThis.location?.origin || '';

export const endpoints = {
  login: '/api/login',
  tags: '/api/tags',
  generate: '/api/tags/generate',
  ready: '/api/tags/ready',
  short: '/api/s',
  settings: '/api/settings',
  chats: '/api/chats',
  found: '/api/found',
  sendLocation: '/api/sendlocation',
  signup: '/api/signup',
  logout: '/api/logout',
};
