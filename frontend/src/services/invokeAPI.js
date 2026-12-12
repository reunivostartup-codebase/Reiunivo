import { getBaseUrl } from './apiConfig';
import { ApiError, codeForStatus, isSessionError } from './errors';

// Fired when the user is logged out after a lost session (routes/endSession.js); AppContext forgets the user.
export const SESSION_ENDED_EVENT = 'rv:session-ended';
// Fired by ANY API call the server answers with 401 UNAUTHORIZED: the login is gone (expired, or the cookie was lost).
// AppContext shows the "Session expired" popup once; closing it logs out and opens /login (see useSession.js).
export const SESSION_EXPIRED_EVENT = 'rv:session-expired';

// fetch -> reject on non-2xx -> parse JSON.
// Every failure is thrown as an ApiError with a code from the translations ("errors" in src/i18n/reunivo.json):
//  - the server's own { code } when it sends one, otherwise a code chosen from the HTTP status
//  - NETWORK_ERROR when the request never reached the server (offline, blocked)
// The caller catches it and shows the popup (see components/common/ErrorDialog.js).
// sessionCheck=false: a 401 is not reported as an expired session (logging out, where it just means "already out").
export default async function invokeAPI({ url, body, method = 'GET', headers, sessionCheck = true }) {
  let res;
  try {
    res = await fetch(`${getBaseUrl()}${url}`, {
      method,
      credentials: 'include', // send the session cookie, also when VITE_API_URL is another origin
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  const code = data.code ?? codeForStatus(res.status);
  // A 401 with its own code (INVALID_PASSWORD on the login form) is not a lost session.
  if (sessionCheck && res.status === 401 && isSessionError(code)) {
    globalThis.dispatchEvent?.(new Event(SESSION_EXPIRED_EVENT));
    throw new ApiError('SESSION_EXPIRED', res.status, data.ref); // a page that shows it gets the same "Session expired" text
  }
  throw new ApiError(code, res.status, data.ref);
}
