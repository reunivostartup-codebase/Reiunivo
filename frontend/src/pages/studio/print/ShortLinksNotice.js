import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';

// Where the print job's short URLs stand: being made, refused (with "Try again"), or nothing when all are there.
// `links` is useShortLinks' state.
export default function ShortLinksNotice({ links }) {
  const { t } = useTranslation(); // texts: studio.shortLinks.*
  if (!links || !links.missing.length) return null;
  if (links.busy) {
    return <p className="notice small" role="status">{t('studio.shortLinks.making', { done: links.done, total: links.total })}</p>;
  }
  if (links.failed) {
    return (
      <div className="notice small stack" role="alert">
        <span>{t('studio.shortLinks.failed', { count: links.missing.length })}</span>
        <span><Button variant="ghost" onClick={links.retry}>{t('studio.shortLinks.retry')}</Button></span>
      </div>
    );
  }
  return <p className="notice small" role="status">{t('studio.shortLinks.waiting', { count: links.missing.length })}</p>;
}
