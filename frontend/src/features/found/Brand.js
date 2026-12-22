import { useTranslation } from 'react-i18next';
import { LogoMark } from '../../components/common/Logo';

// The Reunivo mark, name and tagline on the finder page. Not a link: a finder has nowhere else to go on the site.
export default function Brand() {
  const { t } = useTranslation();
  return (
    <span className="scan-brand">
      <LogoMark />
      <span><strong>{t('app.logo.wordmark')}</strong><small>{t('finder.scan.tagline')}</small></span>
    </span>
  );
}
