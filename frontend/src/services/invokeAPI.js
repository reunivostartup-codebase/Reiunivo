import { getBaseUrl } from './apiConfig';
import { ApiError, codeForStatus } from './errors';

// fetch -> reject on non-2xx -> parse JSON.
// Every failure is thrown as an ApiError with a code from src/constants/error.json:
//  - the server's own { code } when it sends one, otherwise a code chosen from the HTTP status
//  - NETWORK_ERROR when the request never reached the server (offline, blocked)
// The caller catches it and shows the popup (see components/common/ErrorDialog.js).
// Fired when the server says the login is gone (expired or the server forgot it); AppContext logs the user out.
export const SESSION_ENDED_EVENT = 'rv:session-ended';

export default async function invokeAPI({ url, body, method = 'GET', headers }) {
  let res;
  try {
    res = await fetch(`${getBaseUrl()}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.code === 'UNAUTHORIZED') globalThis.dispatchEvent?.(new Event(SESSION_ENDED_EVENT));
  if (!res.ok) throw new ApiError(data.code ?? codeForStatus(res.status), res.status, data.ref);
  return data;
}
