import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Button, Card, EmptyState, Field, Modal, QrTag, Timeline, useError, useToast } from '../components/common';
import { ItemMessagesCard, useInbox } from '../features/messages';
import { LostBadge, LostStatusCard } from '../features/lost';
import { ITEM_CATEGORIES, categoryIcon, sizeLabel } from '../constants/products';
import { ROUTES, foundPath, messagesPath } from '../constants/routes';
import { ITEM_NAME_MAX, NOTE_MAX, formatDate, printedCode } from '../utils/qr';

// One of the user's tags: its QR, the item it protects, whether it is lost, who has written about it, and activity.
// The conversations themselves live in Messages (pages/Messages.js); this page links there.
// "Rename or edit item" changes what the tag protects (name, category, note). One tag protects one item.
export default function TagDetail() {
  const { t } = useTranslation();
  const { code } = useParams();
  const { find, user, updateTag } = useApp();
  const toast = useToast();
  const showError = useError();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [nameError, setNameError] = useState('');
  const closeEdit = useCallback(() => setEditing(false), []);
  const tag = find(code);
  const unread = useInbox().forItem(code).reduce((n, c) => n + c.unread, 0);

  if (!tag || tag.ownerId !== user.id) return <Navigate to={ROUTES.MY_TAGS} replace />;

  const openEdit = () => { setDraft({ name: tag.item.name, category: tag.item.category, note: tag.item.note ?? '' }); setNameError(''); setEditing(true); };
  const change = (key) => (e) => { setDraft({ ...draft, [key]: e.target.value }); if (key === 'name') setNameError(''); };

  const save = async (e) => {
    e.preventDefault();
    if (!draft.name.trim()) return setNameError(t('owner.tagDetail.nameRequired'));
    try {
      await updateTag(tag.code, { ...draft, name: draft.name.trim() });
    } catch (err) {
      return showError(err, { onRetry: () => save(e) });
    }
    setEditing(false);
    toast(t('owner.tagDetail.updated'));
  };

  return (
    <>
      <Link to={ROUTES.MY_TAGS} className="back">{t('owner.tagDetail.back')}</Link>
      <div className="detail">
        <Card className="stack center">
          <QrTag tag={tag} />
          <p className="muted small">{t('owner.tagDetail.qrHint')}</p>
        </Card>
        <div className="stack">
          <Card className="stack">
            <div className="split">
              <span className="item-icon item-icon--lg" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
              <div>
                <h1 className="h2">{tag.item.name} <LostBadge tag={tag} /></h1>
                <p className="muted">{t('owner.tagDetail.meta', { category: tag.item.category, size: sizeLabel(tag.size), date: formatDate(tag.activatedAt) })}</p>
              </div>
            </div>
            {tag.item.note && <p className="note">{t('owner.tagDetail.note', { note: tag.item.note })}</p>}
            <div className="row-btns">
              <Button to={messagesPath({ item: tag.code })}>{unread ? t('owner.tagDetail.messagesNew', { n: unread }) : t('owner.tagDetail.messages')}</Button>
              <Button to={foundPath(tag.code)} variant="ghost">{t('owner.tagDetail.preview')}</Button>
              <Button variant="ghost" onClick={openEdit}>{t('owner.tagDetail.edit')}</Button>
            </div>
          </Card>
          <LostStatusCard tag={tag} />
          <ItemMessagesCard tag={tag} />
          <Card>
            <h2 className="h3">{t('owner.tagDetail.activity')}</h2>
            {tag.events.length ? <Timeline events={tag.events} /> : <EmptyState icon="🌙" title={t('owner.tagDetail.quietTitle')}>{t('owner.tagDetail.quietText')}</EmptyState>}
          </Card>
        </div>
      </div>
      <Modal open={editing} title={t('owner.tagDetail.renameTitle')} onClose={closeEdit}>
        {draft && (
          <form className="stack" onSubmit={save} noValidate>
            <p className="muted">{t('owner.tagDetail.renameIntro', { code: printedCode(tag) })}</p>
            <Field label={t('owner.tagDetail.nameLabel')} maxLength={ITEM_NAME_MAX} value={draft.name} error={nameError} onChange={change('name')} required />
            <Field as="select" label={t('owner.tagDetail.categoryLabel')} value={draft.category} onChange={change('category')}>
              {!ITEM_CATEGORIES[draft.category] && <option value={draft.category}>{categoryIcon(draft.category)} {draft.category}</option>}
              {Object.entries(ITEM_CATEGORIES).map(([k, icon]) => <option key={k} value={k}>{icon} {k}</option>)}
            </Field>
            <Field as="textarea" rows={4} maxLength={NOTE_MAX} label={t('owner.tagDetail.noteLabel')} value={draft.note} onChange={change('note')}
              hint={t('owner.tagDetail.noteHint', { length: draft.note.length, max: NOTE_MAX })} />
            <div className="row-btns">
              <Button variant="ghost" onClick={closeEdit}>{t('owner.tagDetail.cancel')}</Button>
              <Button type="submit">{t('owner.tagDetail.save')}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
