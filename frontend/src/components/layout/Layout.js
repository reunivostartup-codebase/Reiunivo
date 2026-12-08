import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import useAuth from '../../hooks/useAuth';
import { Button, Logo, Modal, useError, useToast } from '../common';
import AlertsBell from './AlertsBell';

const links = {
  user: [[ROUTES.MY_TAGS, 'My tags'], [ROUTES.SCAN_QR, 'Activate a tag']],
  admin: [[ROUTES.GENERATE, 'Print Studio']],
};

export default function Layout() {
  const { user, logout, justLoggedOut, clearLoggedOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const showError = useError();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const closeLogout = useCallback(() => setConfirmLogout(false), []);

  // Once the logout has landed us on Home, forget it: later protected visits should ask to log in again.
  useEffect(() => {
    if (justLoggedOut && pathname === ROUTES.HOME) clearLoggedOut();
  }, [justLoggedOut, pathname, clearLoggedOut]);

  const doLogout = async () => {
    setConfirmLogout(false);
    try {
      await logout();
    } catch (err) {
      return showError(err, { onRetry: doLogout }); // still logged in: tell the user, offer to try again
    }
    navigate(ROUTES.HOME);
    toast('You’ve been logged out');
  };

  const logoutDialog = (
    <Modal open={confirmLogout} title="Log out of Reunivo?" onClose={closeLogout}>
      <p className="muted">You’ll need to log in again to manage your tags. Finders can still reach you while you’re logged out.</p>
      <div className="row-btns">
        <Button variant="ghost" onClick={closeLogout}>Stay logged in</Button>
        <Button onClick={doLogout}>Log out</Button>
      </div>
    </Modal>
  );

  // The admin Print Studio is a full-screen workspace with its own sidebar and top bar.
  if (user?.role === 'admin' && pathname === ROUTES.GENERATE) {
    return (
      <>
        <a className="skip" href="#main">Skip to content</a>
        <main id="main" className="app-shell"><Outlet context={{ askLogout: () => setConfirmLogout(true) }} /></main>
        {logoutDialog}
      </>
    );
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="wrap nav-inner">
          <Logo />
          {user && (
            <nav aria-label="Main">
              {links[user.role].map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
            </nav>
          )}
          {user?.role === 'user' && <AlertsBell />}
          {user ? (
            <Button variant="ghost" onClick={() => setConfirmLogout(true)}>Log out</Button>
          ) : (
            <Button to={ROUTES.LOGIN} variant="ghost">Log in</Button>
          )}
        </div>
      </header>
      <main id="main" className="wrap page">
        <Outlet />
      </main>
      <footer className="foot wrap">
        <span className="hand">Every lost thing has a way home.</span>
        <span>© 2026 Reunivo</span>
      </footer>
      {logoutDialog}
    </>
  );
}
