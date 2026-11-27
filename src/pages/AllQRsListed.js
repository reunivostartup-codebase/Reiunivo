import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Button, EmptyState, ItemCard, PageHeader } from '../components/common';
import { ROUTES } from '../constants/routes';

export default function AllQRsListed() {
  const { user, myTags } = useApp();
  const [q, setQ] = useState('');
  const list = useMemo(
    () => myTags.filter((t) => `${t.item.name} ${t.code} ${t.item.category}`.toLowerCase().includes(q.toLowerCase())),
    [myTags, q],
  );
  const scanned = myTags.filter((t) => t.events.length).length;

  return (
    <>
      <PageHeader eyebrow={`Hi ${user.name.split(' ')[0]}`} title="My tags" action={<Button to={ROUTES.SCAN_QR} variant="gold">+ Activate a tag</Button>}>
        {myTags.length} protected {myTags.length === 1 ? 'item' : 'items'}{scanned ? ` · ${scanned} recently scanned` : ''}
      </PageHeader>

      {myTags.length === 0 ? (
        <EmptyState title="No tags yet" action={<Button to={ROUTES.SCAN_QR}>Activate your first tag</Button>}>
          Stick a Reunivo tag on something, then scan it here to link it to you.
        </EmptyState>
      ) : (
        <>
          <input className="search" type="search" placeholder="Search your items" aria-label="Search your items" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="grid">
            {list.map((t) => <ItemCard key={t.code} tag={t} />)}
          </div>
          {!list.length && <p className="muted center">Nothing matches “{q}”.</p>}
        </>
      )}
    </>
  );
}
