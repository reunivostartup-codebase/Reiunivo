import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '../../components/common';
import { ROUTES } from '../../constants/routes';

// Shown instead of the finder page when the code isn't usable: not activated yet (inactive) or not linked to an item.
export default function FoundUnavailable({ inactive }) {
  const { t } = useTranslation();
  const key = inactive ? 'inactive' : 'unlinked';
  return (
    <EmptyState icon={inactive ? '⏳' : '🤔'} title={t(`finder.found.${key}Title`)}
      action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">{t('finder.found.tryAnother')}</Button>}>
      {t(`finder.found.${key}Text`)}
    </EmptyState>
  );
}
