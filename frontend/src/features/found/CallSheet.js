import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Modal, useError } from '../../components/common';
import { callOwnerApi } from '../../services/apiCalls';

// Call (Masked): Reunivo rings the finder's phone, then connects the owner. Neither ever sees the other's number,
// and the finder's number is only used to place this call. canCall is false when calling isn't set up for this tag.
export default function CallSheet({ open, onClose, code, finderId, canCall }) {
  const { t } = useTranslation();
  const showError = useError();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState('form'); // form | calling | done
  // Stable, so the dialog doesn't move focus back to itself on every keystroke (Modal re-runs when onClose changes).
  const close = useCallback(() => { onClose(); setState((s) => (s === 'calling' ? s : 'form')); }, [onClose]);

  const call = async (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return setError(t('finder.call.badNumber'));
    setState('calling');
    try {
      await callOwnerApi(code, { finderId, phone });
      setState('done');
    } catch (err) {
      setState('form');
      if (err.code === 'INVALID_MOBILE') setError(t('finder.call.badNumber'));
      else showError(err);
    }
  };

  return (
    <Modal open={open} title={t('finder.call.title')} onClose={close}>
      {!canCall ? (
        <div className="stack">
          <p className="muted">{t('finder.call.unavailable')}</p>
          <Button onClick={close}>{t('finder.call.useChat')}</Button>
        </div>
      ) : state === 'done' ? (
        <div className="stack center" role="status">
          <span className="big-check" aria-hidden="true">📞</span>
          <p>{t('finder.call.ringing')}</p>
          <Button onClick={close}>{t('finder.call.ok')}</Button>
        </div>
      ) : (
        <form className="stack" onSubmit={call} noValidate>
          <p className="muted">{t('finder.call.how')}</p>
          <Field label={t('finder.call.phoneLabel')} type="tel" inputMode="tel" autoComplete="tel" maxLength={16} placeholder="98765 43210"
            value={phone} error={error} onChange={(e) => { setPhone(e.target.value); setError(''); }} />
          <p className="muted small">🔒 {t('finder.call.privacy')}</p>
          <div className="row-btns">
            <Button variant="ghost" onClick={close}>{t('finder.call.cancel')}</Button>
            <Button type="submit" disabled={state === 'calling'}>{state === 'calling' ? t('finder.call.connecting') : t('finder.call.callNow')}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
