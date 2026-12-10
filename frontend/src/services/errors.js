import errors from '../constants/error.json';

// Turns anything that went wrong into one of the entries in src/constants/error.json.
export const ERROR_CODES = Object.keys(errors);

// When an API answers without its own code, the HTTP status picks one.
const BY_STATUS = { 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND' };
export const codeForStatus = (status) => BY_STATUS[status] ?? 'GENERIC_ERROR';

/** @returns {{code: string, message: string}} always a known error: error.json maps each code to its message */
export const getError = (code) => {
  const known = errors[code] ? code : 'GENERIC_ERROR';
  return { code: known, message: errors[known] };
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
  const info = getError(typeof err === 'string' ? err : err?.code);
  if (info.code !== 'GENERIC_ERROR' || typeof err !== 'object' || !err) return info;
  const parts = [err.ref && `Reference ${err.ref}`, err.status > 0 && `HTTP ${err.status}`, !err.status && !err.ref && err.message].filter(Boolean);
  return parts.length ? { ...info, detail: parts.join(' · ') } : info;
};
