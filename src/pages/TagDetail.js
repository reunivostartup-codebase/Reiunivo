import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { categories } from '../data/mock';
import { useApp } from '../context/AppContext';
import { Badge, Button, Card, ChatPanel, EmptyState, Modal, QrTag, Timeline, useToast } from '../components/common';
import { ROUTES, foundPath } from '../constants/routes';
import { formatDate } from '../utils/qr';

// Diagram: user clicks a specific QR → can de-link it. A de-linked tag must be re-scanned in /scanQR.
export default function TagDetail() {
  const { code } = useParams();
  const { find, user, delink } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const close = useCallback(() => setConfirm(false), []);
  const tag = find(code);

  if (!tag || tag.ownerId !== user.id) return <Navigate to={ROUTES.MY_TAGS} replace />;

  const remove = () => {
    delink(tag.code);
    toast(`${tag.code} de-linked`);
    navigate(ROUTES.MY_TAGS);
  };

  return (
    <>
      <Link to={ROUTES.MY_TAGS} className="back">← My tags</Link>
      <div className="detail">
        <Card className="stack center">
          <QrTag code={tag.code} size={tag.size} />
          <p className="muted small">Scanning this opens the finder page for this item.</p>
        </Card>
        <div className="stack">
          <Card className="stack">
            <div className="split">
              <span className="item-icon item-icon--lg" aria-hidden="true">{categories[tag.item.category] ?? '📦'}</span>
              <div>
                <h1 className="h2">{tag.item.name}</h1>
                <p className="muted">{tag.item.category} · <Badge value={tag.size} /> · Active since {formatDate(tag.activatedAt)}</p>
              </div>
            </div>
            {tag.item.note && <p className="note">“{tag.item.note}”</p>}
            <div className="row-btns">
              <Button to={foundPath(tag.code)} variant="ghost">Preview finder page</Button>
              <Button variant="danger" onClick={() => setConfirm(true)}>De-link tag</Button>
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
      <Modal open={confirm} title="De-link this tag?" onClose={close}>
        <p className="muted">{tag.item.name} will no longer be protected. To use {tag.code} again you'll need to scan it in “Activate a tag”.</p>
        <div className="row-btns">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="danger" onClick={remove}>Yes, de-link</Button>
        </div>
      </Modal>
    </>
  );
}
