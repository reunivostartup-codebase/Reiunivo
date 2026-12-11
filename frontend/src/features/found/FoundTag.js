import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/common';
import { categoryIcon } from '../../constants/products';
import { formatDate } from '../../utils/qr';
import useSettings from '../../hooks/useSettings';
import useFoundTag from './useFoundTag';
import { loadThread, saveThread } from './savedThread';
import FoundUnavailable from './FoundUnavailable';
import ThankYou from './ThankYou';
import FinderChat from './FinderChat';
import ReportForm from './ReportForm';

// The page a scanned QR opens: what was found, then either the report form or (once sent) the chat with the owner.
export default function FoundTag({ code }) {
  const { t } = useTranslation();
  const tag = useFoundTag(code);
  const { value: lf } = useSettings('lostfound');
  // A finder who already wrote to this owner goes straight back to the chat.
  const [thread, setThread] = useState(() => loadThread(code));
  const [first, setFirst] = useState('');

  if (tag === undefined) return <p className="center muted">{t('finder.found.loading')}</p>;
  if (tag?.status !== 'active') return <FoundUnavailable inactive={tag?.status === 'inactive'} />;

  const onSent = (text, name) => {
    saveThread(tag.code, name);
    setFirst(text);
    setThread({ name });
  };

  return (
    <section className="narrow">
      {!thread && <ThankYou lf={lf} />}
      <Card className="found-head">
        <span className="item-icon item-icon--lg" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
        <div>
          <p className="eyebrow">{t('finder.found.youFound')}</p>
          <h1>{tag.item.name}</h1>
          <p className="muted">{t('finder.found.registered')}</p>
        </div>
      </Card>
      {tag.lostSince && <p className="lost-banner" role="status">{t('finder.found.lostBanner', { date: formatDate(tag.lostSince) })}</p>}
      {tag.item.note && <p className="note">{t('finder.found.ownerNote', { note: tag.item.note })}<span>{t('finder.found.theOwner')}</span></p>}
      {thread ? <FinderChat code={tag.code} name={thread.name} first={first} /> : <ReportForm tag={tag} lf={lf} onSent={onSent} />}
    </section>
  );
}
