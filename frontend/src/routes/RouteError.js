import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/common';
import { isStaleBuildError, reloadForNewVersion } from '../utils/staleBuild';

// Shown instead of React Router's developer error page. When the tab runs an old version of the app (the site was
// updated while it was open) it reloads once to get the new one; otherwise it offers a reload.
export default function RouteError() {
  const error = useRouteError();
  const { t } = useTranslation(); // texts: app.routeError.*
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForNewVersion();
  }, [stale]);
  return (
    <section className="narrow center stack" role="alert">
      <h1>{t(stale ? 'app.routeError.updatedTitle' : 'app.routeError.title')}</h1>
      <p className="lede">{t(stale ? 'app.routeError.updatedText' : 'app.routeError.text')}</p>
      <Button onClick={() => window.location.reload()}>{t('app.routeError.reload')}</Button>
    </section>
  );
}
