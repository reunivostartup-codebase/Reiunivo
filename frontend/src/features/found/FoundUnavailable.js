import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '../../components/common';
import { ROUTES } from '../../constants/routes';

// Shown instead of the finder page when the code isn't linked to an item yet.
export default function FoundUnavailable() {
  const { t } = useTranslation();
  return (
    <EmptyState icon="🤔" title={t('finder.found.unlinkedTitle')}
      action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">{t('finder.found.tryAnother')}</Button>}>
      {t('finder.found.unlinkedText')}
    </EmptyState>
  );
}
