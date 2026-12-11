import { useTranslation } from 'react-i18next';
import { Button, Field } from '../../components/common';

// "Where did you find it?": share the phone's location (location = useSendLocation()) or type a place.
export default function WhereFound({ location, where, onWhere }) {
  const { t } = useTranslation();
  const failed = location.status === 'denied' || location.status === 'unavailable';
  return (
    <fieldset className="stack where">
      <legend>{t('finder.report.whereLegend')}</legend>
      {location.status === 'shared' ? (
        <p className="ok">{t('finder.report.locationAdded', { place: location.place })}</p>
      ) : (
        <>
          <p className="muted small">{t('finder.report.locationIntro')}</p>
          <Button variant="ghost" onClick={location.request} disabled={location.status === 'asking'}>
            {location.status === 'asking' ? t('finder.report.waitingPermission') : t('finder.report.shareLocation')}
          </Button>
          {failed && <p className="muted small" role="status">{t('finder.report.locationUnavailable')}</p>}
          <Field label={t('finder.report.placeLabel')} placeholder={t('finder.report.placePlaceholder')} maxLength={120} value={where}
            onChange={(e) => onWhere(e.target.value)} />
        </>
      )}
    </fieldset>
  );
}
