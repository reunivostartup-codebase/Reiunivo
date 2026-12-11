import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Modal, useError, useToast } from '../../components/common';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/qr';

// "Is it missing?" on an item's page. Marking it lost shows finders that the owner is looking for it,
// and lets the owner follow it under Lost items (My tags and Messages). "I found it" ends that.
export default function LostStatusCard({ tag }) {
  const { t } = useTranslation();
  const { setLost } = useApp();
  const toast = useToast();
  const showError = useError();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = useCallback(() => setConfirm(false), []);
  const lost = Boolean(tag.lostSince);

  const change = async (value) => {
    setConfirm(false);
    setBusy(true);
    try {
      await setLost(tag.code, value);
      toast(value ? t('owner.lost.markedToast', { name: tag.item.name }) : t('owner.lost.foundToast', { name: tag.item.name }));
    } catch (err) {
      showError(err, { onRetry: () => change(value) });
    } finally {
      setBusy(false);
    }
  };

  return (
    // A new key per state gives a fresh card, so switching lost ⇄ found plays its animation (global.css, "Motion").
    <Card key={lost ? 'lost' : 'safe'} className={`stack lost-card${lost ? ' is-lost' : ''}`}>
      {lost ? (
        <>
          <div>
            <h2 className="h3">{t('owner.lost.markedTitle')}</h2>
            <p className="muted small">{t('owner.lost.since', { date: formatDate(tag.lostSince, true) })}</p>
          </div>
          <div className="row-btns">
            <Button onClick={() => change(false)} disabled={busy}>{busy ? t('owner.lost.saving') : t('owner.lost.foundIt')}</Button>
          </div>
        </>
      ) : (
        <>
          <div>
            <h2 className="h3">{t('owner.lost.missingTitle')}</h2>
            <p className="muted small">{t('owner.lost.missingText')}</p>
          </div>
          <div className="row-btns">
            <Button variant="danger" onClick={() => setConfirm(true)} disabled={busy}>{busy ? t('owner.lost.saving') : t('owner.lost.markAsLost')}</Button>
          </div>
        </>
      )}
      <Modal open={confirm} title={t('owner.lost.confirmTitle', { name: tag.item.name })} onClose={close}>
        <p className="muted">{t('owner.lost.confirmText')}</p>
        <div className="row-btns">
          <Button variant="ghost" onClick={close}>{t('owner.lost.cancel')}</Button>
          <Button variant="danger" onClick={() => change(true)}>{t('owner.lost.markAsLost')}</Button>
        </div>
      </Modal>
    </Card>
  );
}
