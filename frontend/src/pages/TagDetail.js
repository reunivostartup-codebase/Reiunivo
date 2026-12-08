import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Button, Card, ChatPanel, EmptyState, Field, Modal, QrTag, Timeline, useError, useToast } from '../components/common';
import { ITEM_CATEGORIES, categoryIcon, sizeLabel } from '../constants/products';
import { ROUTES, foundPath } from '../constants/routes';
import { ITEM_NAME_MAX, NOTE_MAX, formatDate, printedCode } from '../utils/qr';

// One of the user's tags: its QR, the item it protects, messages and activity.
// "Rename or edit item" changes what the tag protects (name, category, note). One tag protects one item.
export default function TagDetail() {
  const { code } = useParams();
  const { find, user, updateTag } = useApp();
  const toast = useToast();
  const showError = useError();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [nameError, setNameError] = useState('');
  const closeEdit = useCallback(() => setEditing(false), []);
  const tag = find(code);

  if (!tag || tag.ownerId !== user.id) return <Navigate to={ROUTES.MY_TAGS} replace />;

  const openEdit = () => { setDraft({ name: tag.item.name, category: tag.item.category, note: tag.item.note ?? '' }); setNameError(''); setEditing(true); };
  const change = (key) => (e) => { setDraft({ ...draft, [key]: e.target.value }); if (key === 'name') setNameError(''); };

  const save = async (e) => {
    e.preventDefault();
    if (!draft.name.trim()) return setNameError('Give the item a name.');
    try {
      await updateTag(tag.code, { ...draft, name: draft.name.trim() });
    } catch (err) {
      return showError(err, { onRetry: () => save(e) });
    }
    setEditing(false);
    toast('Tag updated');
  };

  return (
    <>
      <Link to={ROUTES.MY_TAGS} className="back">← My tags</Link>
      <div className="detail">
        <Card className="stack center">
          <QrTag tag={tag} />
          <p className="muted small">Scanning this opens the finder page for this item.</p>
        </Card>
        <div className="stack">
          <Card className="stack">
            <div className="split">
              <span className="item-icon item-icon--lg" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
              <div>
                <h1 className="h2">{tag.item.name}</h1>
                <p className="muted">{tag.item.category} · {sizeLabel(tag.size)} · Active since {formatDate(tag.activatedAt)}</p>
              </div>
            </div>
            {tag.item.note && <p className="note">“{tag.item.note}”</p>}
            <div className="row-btns">
              <Button to={foundPath(tag.code)} variant="ghost">Preview finder page</Button>
              <Button variant="ghost" onClick={openEdit}>Rename or edit item</Button>
            </div>
          </Card>
          <Card className="stack">
            <h2 className="h3">Messages</h2>
            <ChatPanel code={tag.code} role="owner" />
          </Card>
          <Card>
            <h2 className="h3">Activity</h2>
            {tag.events.length ? <Timeline events={tag.events} /> : <EmptyState icon="🌙" title="All quiet">Nobody has scanned this tag yet.</EmptyState>}
          </Card>
        </div>
      </div>
      <Modal open={editing} title="Rename or edit item" onClose={closeEdit}>
        {draft && (
          <form className="stack" onSubmit={save} noValidate>
            <p className="muted">One tag protects one item. Rename it any time, for example if you bought a keychain tag but use it on something else. Finders scanning {printedCode(tag)} see the new name.</p>
            <Field label="What is it?" maxLength={ITEM_NAME_MAX} value={draft.name} error={nameError} onChange={change('name')} required />
            <Field as="select" label="Category" value={draft.category} onChange={change('category')}>
              {!ITEM_CATEGORIES[draft.category] && <option value={draft.category}>{categoryIcon(draft.category)} {draft.category}</option>}
              {Object.entries(ITEM_CATEGORIES).map(([k, icon]) => <option key={k} value={k}>{icon} {k}</option>)}
            </Field>
            <Field as="textarea" rows={4} maxLength={NOTE_MAX} label="Note for the finder (optional)" value={draft.note} onChange={change('note')}
              hint={`Shown to anyone who scans it. Don't add your number. (${draft.note.length}/${NOTE_MAX})`} />
            <div className="row-btns">
              <Button variant="ghost" onClick={closeEdit}>Cancel</Button>
              <Button type="submit">Save changes</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
