import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../../constants/routes';

// Admins only: one switch between the everyday user view (My tags, Messages, Activate a tag) and the admin Print Studio.
// `on` = the admin view is showing. Everyone, admins included, starts in the user view.
export default function ViewSwitch({ on }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <button type="button" role="switch" aria-checked={on} className="view-switch"
      onClick={() => navigate(on ? ROUTES.MY_TAGS : ROUTES.GENERATE)}>
      <span className="view-switch-track" aria-hidden="true"><span className="view-switch-thumb" /></span>
      {t('app.nav.adminView')}
    </button>
  );
}
