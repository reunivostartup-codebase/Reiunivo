import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/common';
import usePushAlerts from './usePushAlerts';

// "Scan alerts" for this phone: what's possible here and the button to turn them on. Used while activating a tag
// (where the owner must answer before going on) and in the alerts bell. onState lets the activation form know.
// The text for each state is app.alerts.<state>.
export default function AlertsSetup({ onState }) {
  const { state, busy, enable } = usePushAlerts();
  const { t } = useTranslation();
  useEffect(() => { onState?.(state); }, [state, onState]);
  return (
    <div className={`alerts-setup alerts-setup--${state}`} role="group" aria-label={t('app.alerts.label')}>
      <p className="small">{t(`app.alerts.${state}`)}</p>
      {state === 'ask' && <Button variant="gold" onClick={enable} disabled={busy}>{busy ? t('app.alerts.turningOn') : t('app.alerts.turnOn')}</Button>}
    </div>
  );
}
