import { http, HttpResponse } from 'msw';
import { store } from './db';
import { authRoutes } from './routes/auth';
import { tagRoutes } from './routes/tags';
import { adminRoutes } from './routes/admin';
import { finderRoutes } from './routes/finder';
import { chatRoutes } from './routes/chat';
import { settingsRoutes } from './routes/settings';
import { pushRoutes } from './routes/push';
import { ALWAYS, OK_ANYWAY } from './devFallbacks';

// The mock API. Each route is written once (src/mocks/routes/*) and turned into two handler sets:
// strict `handlers` (the tests, src/mocks/node.js) and always-200 `devHandlers` (the browser worker, src/mocks/browser.js).
export { resetMockDb } from './db';

// Every location a finder sent to /api/sendlocation (for tests).
export const getMockLocations = () => store.locations;

const ROUTES = [...authRoutes, ...tagRoutes, ...adminRoutes, ...finderRoutes, ...chatRoutes, ...settingsRoutes, ...pushRoutes];

// Strict: the real API's rules (400 / 401 / 403 / 404 / 409).
export const handlers = ROUTES.map(({ method, path, resolver }) => http[method](path, resolver));

// Local runs: every call answers 200. When the strict route would refuse (or the body can't be read), the
// fallback in ./devFallbacks.js answers instead, so every request shows green in the console.
export const devHandlers = ROUTES.map(({ method, path, resolver }) => {
  const key = `${method} ${path}`;
  return http[method](path, async (info) => {
    if (ALWAYS[key]) return HttpResponse.json(await ALWAYS[key](info));
    try {
      // The strict route gets a copy of the request, so the body can still be read below if it says no.
      const res = await resolver({ ...info, request: info.request.clone() });
      if (res && res.status < 300) return res;
    } catch { /* unreadable input: answer 200 below */ }
    return HttpResponse.json(OK_ANYWAY[key] ? await OK_ANYWAY[key](info) : { ok: true });
  });
});
