import i18n from '../i18n';

// Turns anything that went wrong into one of the error codes in the translations ("errors" in reunivo.json).
// The codes match the backend's ErrorCode names.
const known = (code) => i18n.exists(`errors.${code}`);

// When an API answers without its own code, the HTTP status picks one.
const BY_STATUS = { 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND' };
export const codeForStatus = (status) => BY_STATUS[status] ?? 'GENERIC_ERROR';

// "You're not logged in / your session has expired". Closing the popup for this logs the user out and opens /login.
export const isSessionError = (code) => code === 'UNAUTHORIZED' || code === 'SESSION_EXPIRED';

/** @returns {{code: string, message: string}} always a known error, with its text in the current language */
export const getError = (code) => {
  const c = code && known(code) ? code : 'GENERIC_ERROR';
  return { code: c, message: i18n.t(`errors.${c}`) };
};

// What the API layer throws: a known code, the HTTP status (0 = never reached the server) and the matching text.
// ref is the server's reference for an unexpected error, matching a line in the backend log.
export class ApiError extends Error {
  constructor(code, status = 0, ref) {
    const info = getError(code);
    super(info.message);
    this.code = info.code;
    this.status = status;
    this.ref = ref;
  }
}

// Anything caught anywhere -> { code, message, detail }. Unknown things become GENERIC_ERROR.
// detail (reference and HTTP status) is only set for unexpected errors, so a report can be traced.
export const toError = (err) => {
  // Only text codes are ours. Browser errors (DOMException) have a number code, which must not be looked up.
  const info = getError(typeof err === 'string' ? err : typeof err?.code === 'string' ? err.code : undefined);
  if (info.code !== 'GENERIC_ERROR' || typeof err !== 'object' || !err) return info;
  const parts = [err.ref && `Reference ${err.ref}`, err.status > 0 && `HTTP ${err.status}`, !err.status && !err.ref && err.message].filter(Boolean);
  return parts.length ? { ...info, detail: parts.join(' · ') } : info;
};
