import { useTranslation } from 'react-i18next';
import { Menu } from '../../../components/common';
import { formatDate } from '../../../utils/qr';

// Print History: every saved print job (draft or already printed), newest first. A draft can be reopened to keep
// editing, reprinted, or deleted; a printed job can be reopened (Reprint) to print the same selection again.
export default function PrintHistory({ entries, onOpen, onDelete }) {
  const { t } = useTranslation();
  return (
    <section className="card stack" aria-label={t('studio.print.historyLabel')}>
      <h2 className="h3">{t('studio.print.historyTitle')}</h2>
      {!entries.length && <p className="muted small">{t('studio.print.noHistory')}</p>}
      {entries.map((e) => (
        <div key={e.id} className="history-entry">
          <div>
            <span className={`history-badge ${e.status === 'printed' ? 'history-badge--printed' : ''}`}>
              {e.status === 'printed' ? t('studio.print.printedBadge') : t('studio.print.draftBadge')}
            </span>
            <p className="small">{t('studio.print.historyEntry', { file: e.fileName, size: e.pageSize, date: formatDate(e.createdAt, true), n: e.itemCount })}</p>
          </div>
          <Menu label={e.fileName} items={[
            { key: 'open', icon: 'eye', label: t('studio.print.openFile'), onSelect: () => onOpen(e, 'open') },
            e.status === 'draft' && { key: 'edit', icon: 'design', label: t('studio.print.editDraft'), onSelect: () => onOpen(e, 'edit') },
            { key: 'reprint', icon: 'print', label: t('studio.print.reprint'), onSelect: () => onOpen(e, 'reprint') },
            { key: 'delete', icon: 'trash', label: t('studio.print.deleteDraft'), danger: true, onSelect: () => onDelete(e) },
          ]} />
        </div>
      ))}
    </section>
  );
}
