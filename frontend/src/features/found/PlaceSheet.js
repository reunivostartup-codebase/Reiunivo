import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Modal } from '../../components/common';

// Report Found without GPS: shown when the finder refused location or the phone couldn't find it.
// onSend(place) resolves true once the owner was notified.
export default function PlaceSheet({ open, sending, onSend, onClose }) {
  const { t } = useTranslation();
  const [place, setPlace] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (place.trim() && await onSend(place.trim())) setPlace('');
  };
  return (
    <Modal open={open} title={t('finder.place.title')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted">{t('finder.place.text')}</p>
        <Field label={t('finder.place.label')} placeholder={t('finder.place.placeholder')} maxLength={120} value={place}
          onChange={(e) => setPlace(e.target.value)} />
        <div className="row-btns">
          <Button variant="ghost" onClick={onClose}>{t('finder.call.cancel')}</Button>
          <Button type="submit" className="btn--found" disabled={!place.trim() || sending}>{sending ? t('finder.scan.sending') : t('finder.place.send')}</Button>
        </div>
      </form>
    </Modal>
  );
}
