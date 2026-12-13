import { ROUTES, isPublicPage } from '../constants/routes';
import { logoutApi } from '../services/apiCalls';
import { SESSION_ENDED_EVENT } from '../services/invokeAPI';

// What happens when the user closes a "you're not logged in / session ended" popup (Close, Escape or clicking
// outside): log them out everywhere and open the login page. Logging in again returns them to where they were.
export const createEndSession = (router) => {
  const endSession = () => {
    globalThis.dispatchEvent(new Event(SESSION_ENDED_EVENT)); // AppContext forgets the user and their tags
    logoutApi().catch(() => {}); // best effort: the server session is normally already gone
    const { pathname, search } = router.state.location;
    if (pathname === ROUTES.LOGIN || isPublicPage({ pathname, search })) return; // finders never need to log in
    router.navigate(ROUTES.LOGIN, { replace: true, state: { from: pathname + search, sessionEnded: true } });
  };
  // True on a finder's public scan page (the router knows the page, also in tests): ErrorProvider then skips the popup.
  endSession.onPublicPage = () => isPublicPage(router.state.location);
  return endSession;
};
