import { foundPath } from '../constants/routes';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I, so codes are easy to read and type

export const normalize = (code = '') => {
  const raw = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^RV/, '');
  return raw ? `RV-${raw}` : '';
};

export const newCode = () => 'RV-' + Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');

export const finderUrl = (code) => window.location.origin + foundPath(code);

export const formatDate = (iso, withTime = false) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime && { hour: 'numeric', minute: '2-digit' }) });
