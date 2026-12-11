import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Card, EmptyState, PageHeader } from '../components/common';
import { ROUTES } from '../constants/routes';
import { ConversationList, ConversationView, InboxFilter, filterConversations, useInbox } from '../features/messages';

// The owner's inbox: every conversation about every item, in one place.
// URL keeps the state, so links and the back button work: ?show=unread|lost  ?item=<tag code>  ?chat=<conversation>
// Wide screens show the list and the open chat side by side; phones show one at a time.
export default function Messages() {
  const { t } = useTranslation();
  const { myTags } = useApp();
  const { conversations } = useInbox();
  const [params, setParams] = useSearchParams();
  const show = params.get('show') ?? 'all';
  const item = params.get('item');
  const chatKey = params.get('chat');

  const inScope = useMemo(() => filterConversations(conversations, { item }), [conversations, item]);
  const shown = useMemo(() => filterConversations(inScope, { show }), [inScope, show]);
  const counts = { unread: inScope.filter((c) => c.unread).length, lost: inScope.filter((c) => c.tag?.lostSince).length };
  const active = conversations.find((c) => c.key === chatKey) ?? null;
  const items = myTags.filter((tag) => tag.item);
  const itemName = item && items.find((tag) => tag.code === item)?.item.name;

  // Every link keeps the current filters and only changes what's given.
  const href = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    const q = next.toString();
    return q ? `${ROUTES.MESSAGES}?${q}` : ROUTES.MESSAGES;
  };
  const setFilter = ({ show: s, item: i }) => {
    const next = new URLSearchParams();
    if (s && s !== 'all') next.set('show', s);
    if (i) next.set('item', i);
    setParams(next);
  };

  return (
    <>
      <PageHeader eyebrow={t('owner.messages.eyebrow')} title={itemName ? t('owner.messages.titleAbout', { name: itemName }) : t('owner.messages.title')}>
        {t('owner.messages.lede')}
      </PageHeader>

      <div className={`inbox${active ? ' inbox--open' : ''}`}>
        <Card className="inbox-list">
          <InboxFilter show={show} item={item} items={items} counts={counts} onChange={setFilter} />
          <ConversationList conversations={shown} activeKey={active?.key} linkTo={(c) => href({ chat: c.key })}
            empty={emptyText(t, show, itemName, conversations.length)} />
        </Card>
        <Card className="inbox-view">
          {active
            ? <ConversationView key={active.key} conversation={active} backTo={href({ chat: null })} />
            : (
              <EmptyState icon="💬" title={conversations.length ? t('owner.messages.pickTitle') : t('owner.messages.noneTitle')}>
                {conversations.length
                  ? t('owner.messages.pickText')
                  : t('owner.messages.noneText')}
              </EmptyState>
            )}
        </Card>
      </div>
    </>
  );
}

// t comes from the component's useTranslation().
function emptyText(t, show, itemName, total) {
  if (!total) return t('owner.messages.empty.noConversations');
  if (show === 'unread') return t('owner.messages.empty.unread');
  if (show === 'lost') return t('owner.messages.empty.lost');
  return itemName ? t('owner.messages.empty.item', { name: itemName }) : t('owner.messages.empty.filtered');
}
