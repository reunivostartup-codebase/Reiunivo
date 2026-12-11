import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { Button, EmptyState, ItemCard, PageHeader } from '../components/common';
import { ROUTES } from '../constants/routes';
import { useInbox } from '../features/messages';

// "My tags": the owner's items with search, a lost-only filter and unread message counts.
export default function AllQRsListed() {
  const { t } = useTranslation();
  const { user, myTags, refreshTags } = useApp();
  const [q, setQ] = useState('');
  const [onlyLost, setOnlyLost] = useState(false);
  const { conversations } = useInbox();
  const unreadFor = (code) => conversations.reduce((n, c) => n + (c.code === code ? c.unread : 0), 0);

  // Every time the user opens (or comes back to) this page, fetch the latest tags from the API.
  useEffect(() => { refreshTags(); }, [refreshTags]);

  const list = useMemo(
    () => myTags.filter((tag) => (!onlyLost || tag.lostSince) && `${tag.item.name} ${tag.code} ${tag.item.category}`.toLowerCase().includes(q.toLowerCase())),
    [myTags, q, onlyLost],
  );
  const scanned = myTags.filter((tag) => tag.events.length).length;
  const lost = myTags.filter((tag) => tag.lostSince).length;

  return (
    <>
      <PageHeader eyebrow={t('owner.myTags.greeting', { name: user.name.split(' ')[0] })} title={t('owner.myTags.title')} action={<Button to={ROUTES.SCAN_QR} variant="gold">{t('owner.myTags.activate')}</Button>}>
        {t('owner.myTags.summary', { count: myTags.length })}{scanned ? t('owner.myTags.recentlyScanned', { n: scanned }) : ''}
      </PageHeader>

      {myTags.length === 0 ? (
        <EmptyState title={t('owner.myTags.emptyTitle')} action={<Button to={ROUTES.SCAN_QR}>{t('owner.myTags.emptyAction')}</Button>}>
          {t('owner.myTags.emptyText')}
        </EmptyState>
      ) : (
        <>
          <div className="list-tools">
            <input className="search" type="search" placeholder={t('owner.myTags.search')} aria-label={t('owner.myTags.search')} value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="demo" role="group" aria-label={t('owner.myTags.showGroup')}>
              <button type="button" className="chip" aria-pressed={!onlyLost} onClick={() => setOnlyLost(false)}>{t('owner.myTags.allItems')}</button>
              <button type="button" className="chip" aria-pressed={onlyLost} onClick={() => setOnlyLost(true)}>{lost ? t('owner.myTags.lostCount', { n: lost }) : t('owner.myTags.lost')}</button>
            </div>
          </div>
          <div className="grid">
            {list.map((tag) => <ItemCard key={tag.code} tag={tag} unread={unreadFor(tag.code)} />)}
          </div>
          {!list.length && <p className="muted center">{onlyLost && !q ? t('owner.myTags.noneLost') : t('owner.myTags.noMatch', { q })}</p>}
        </>
      )}
    </>
  );
}
