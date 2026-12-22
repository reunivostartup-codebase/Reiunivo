import { Suspense, useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../../constants/routes';
import useAuth from '../../hooks/useAuth';
import { Button, Logo, Modal, useError, useToast } from '../common';
import Icon from '../studio/Icon';
import AlertsBell from './AlertsBell';
import ViewSwitch from './ViewSwitch';
import { InboxProvider, useInbox } from '../../features/messages';

// The same links for everyone who is logged in (labels: app.nav.*). Admins also get the Admin view switch.
const LINKS = [[ROUTES.MY_TAGS, 'myTags'], [ROUTES.MESSAGES, 'messages'], [ROUTES.SCAN_QR, 'activate'], [ROUTES.PROFILE, 'profile']];

// The frame around every page: header with nav (for logged-in people), the page itself, and the footer.
export default function Layout() {
  const { user, logout, justLoggedOut, clearLoggedOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const { t } = useTranslation();
  const showError = useError();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const closeLogout = useCallback(() => setConfirmLogout(false), []);

  // Once the logout has landed us on the login page, forget it: later protected visits come back after logging in.
  useEffect(() => {
    if (justLoggedOut && pathname === ROUTES.LOGIN) clearLoggedOut();
  }, [justLoggedOut, pathname, clearLoggedOut]);

  const doLogout = async () => {
    setConfirmLogout(false);
    try {
      await logout();
    } catch (err) {
      return showError(err, { onRetry: doLogout }); // still logged in: tell the user, offer to try again
    }
    navigate(ROUTES.LOGIN, { replace: true });
    toast(t('app.nav.loggedOut'));
  };

  const logoutDialog = (
    <Modal open={confirmLogout} title={t('app.logout.title')} onClose={closeLogout}>
      <p className="muted">{t('app.logout.text')}</p>
      <div className="row-btns">
        <Button variant="ghost" onClick={closeLogout}>{t('app.logout.stay')}</Button>
        <Button onClick={doLogout}>{t('app.logout.confirm')}</Button>
      </div>
    </Modal>
  );

  // The admin Print Studio is a full-screen workspace with its own sidebar and top bar.
  if (user?.isAdmin && pathname === ROUTES.GENERATE) {
    return (
      <>
        <a className="skip" href="#main">{t('app.nav.skip')}</a>
        <main id="main" className="app-shell"><Suspense fallback={null}><Outlet context={{ askLogout: () => setConfirmLogout(true) }} /></Suspense></main>
        {logoutDialog}
      </>
    );
  }

  // A scanned tag's finder page is a full-screen chat with its own top bar (brand, Call, Report Found, menu),
  // like a messaging app: no site header or footer around it.
  if (pathname.startsWith(`${ROUTES.SCAN_FOUND}/`)) {
    return (
      <>
        <a className="skip" href="#main">{t('app.nav.skip')}</a>
        <main id="main" className="scan-shell"><Suspense fallback={null}><Outlet /></Suspense></main>
      </>
    );
  }

  const page = (
    <>
      <a className="skip" href="#main">{t('app.nav.skip')}</a>
      <header className="nav">
        <div className="wrap nav-inner">
          <Logo />
          {user && (
            <nav aria-label={t('app.nav.main')}>
              {LINKS.map(([to, label]) => <NavLink key={to} to={to}>{t(`app.nav.${label}`)}{to === ROUTES.MESSAGES && <UnreadBadge />}</NavLink>)}
            </nav>
          )}
          {user?.isAdmin && <ViewSwitch on={false} />}
          {user && <AlertsBell />}
          {user ? (
            <Button variant="ghost" className="nav-logout" onClick={() => setConfirmLogout(true)} aria-label={t('app.nav.logOut')}>
              <Icon name="logout" size={18} /><span className="nav-logout-label">{t('app.nav.logOut')}</span>
            </Button>
          ) : (
            <Button to={ROUTES.LOGIN} variant="ghost">{t('app.nav.logIn')}</Button>
          )}
        </div>
      </header>
      <main id="main" className="wrap page">
        <Suspense fallback={null}><Outlet /></Suspense>
      </main>
      <footer className="foot wrap">
        <span className="hand">{t('app.nav.tagline')}</span>
        <span>{t('app.nav.copyright')}</span>
      </footer>
      {logoutDialog}
    </>
  );
  // Everyone logged in gets one shared inbox for the whole app (nav badge, My tags, item pages, Messages).
  return user ? <InboxProvider>{page}</InboxProvider> : page;
}

// "3" next to Messages in the nav when conversations have new messages.
function UnreadBadge() {
  const { unread } = useInbox();
  const { t } = useTranslation();
  return unread > 0 ? <span key={unread} className="nav-count" aria-label={t('app.nav.unread', { count: unread })}>{unread}</span> : null;
}
