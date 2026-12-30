import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, useError, useToast } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import { SHEETS } from '../../constants/studioDefaults';
import JobBar from './print/JobBar';
import JobLines from './print/JobLines';
import PrintHistory from './print/PrintHistory';
import PrintOptions from './print/PrintOptions';
import PrintPreview from './print/PrintPreview';
import SheetSettings from './print/SheetSettings';
import usePrintJob from './print/usePrintJob';
import useShortLinks from './print/useShortLinks';
import ShortLinksNotice from './print/ShortLinksNotice';

// Mixed print jobs: lines per product size, sheet settings, Auto Arrange, and a front/back preview with cut lines.
// `codes` are the codes sent here from QR Inventory; setCodes changes that list.
export default function PrintSetupTab({ codes, setCodes, go }) {
  const { t } = useTranslation();
  const toast = useToast();
  const showError = useError();
  const { value: savedPrint, save } = useSettings('print');
  const { value: design } = useSettings('design');
  const { value: lostFound } = useSettings('lostfound');
  const { value: history, save: saveHistory } = useSettings('printJobs');
  const [cfg, setCfg] = useState(savedPrint);
  const [showMargin, setShowMargin] = useState(true);
  useEffect(() => setCfg(savedPrint), [savedPrint]);
  const job = usePrintJob(codes, cfg);
  const links = useShortLinks(job.lines.flatMap((l) => l.tags)); // makes any missing short URLs right away

  const change = (patch) => setCfg({ ...cfg, ...patch });
  const persist = async () => {
    try { await save(cfg); toast(t('studio.print.saved')); } catch (err) { showError(err, { onRetry: persist }); }
  };

  // A new Print History entry for the current selection and layout. `status` is 'draft' or 'printed'.
  const pageSizeLabel = cfg.sheet === 'Custom' ? t('studio.print.customSizeLabel', { w: Math.round(cfg.customW), h: Math.round(cfg.customH) }) : (SHEETS[cfg.sheet]?.label ?? cfg.sheet);
  const saveToHistory = async (status) => {
    const entry = {
      id: `job-${Date.now()}`, status, codes: [...codes], cfg: { ...cfg },
      fileName: `Print-${new Date().toISOString().slice(0, 10)}-${job.lines.length}lines.pdf`,
      pageSize: pageSizeLabel, createdAt: new Date().toISOString(), itemCount: job.items.length,
    };
    try {
      await saveHistory({ drafts: [entry, ...(history.drafts ?? [])] });
      toast(status === 'draft' ? t('studio.print.draftSaved') : t('studio.print.saved'));
    } catch (err) { showError(err); }
  };
  const openHistoryEntry = (entry) => { setCodes(entry.codes); setCfg(entry.cfg); };
  const deleteHistoryEntry = async (entry) => {
    try { await saveHistory({ drafts: (history.drafts ?? []).filter((d) => d.id !== entry.id) }); } catch (err) { showError(err); }
  };
  const header = (actions) => (
    <StudioHeader icon="print" tone="lavender" title={t('studio.print.title')} sub={t('studio.print.sub')} step="print" go={go}>{actions}</StudioHeader>
  );

  if (!codes.length) {
    return (
      <div className="stack">
        {header()}
        <EmptyState icon="🖨️" title={t('studio.print.emptyTitle')} action={<Button onClick={() => go('inventory')}>{t('studio.print.openInventory')}</Button>}>
          {t('studio.print.emptyText')}
        </EmptyState>
        <PrintHistory entries={history.drafts ?? []} onOpen={openHistoryEntry} onDelete={deleteHistoryEntry} />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="no-print">
        {header(<>
          <Button variant="ghost" onClick={persist}>{t('studio.print.saveDefault')}</Button>
          <Button variant="ghost" onClick={() => saveToHistory('draft')}>{t('studio.print.saveAsDraft')}</Button>
          <Button variant="gold" onClick={job.arrange}>{t('studio.print.autoArrange')}</Button>
        </>)}
      </div>

      <JobBar job={job} sheet={cfg.sheet} onChangeSelection={() => go('inventory')} />
      <div className="no-print"><ShortLinksNotice links={links} /></div>

      <div className="print-grid">
        <div className="stack no-print">
          <JobLines job={job} onRemove={(line) => setCodes(codes.filter((c) => !line.tags.some((tag) => tag.code === c)))} />
          <SheetSettings cfg={cfg} onChange={change} />
          <PrintHistory entries={history.drafts ?? []} onOpen={openHistoryEntry} onDelete={deleteHistoryEntry} />
        </div>
        <PrintPreview job={job} cfg={cfg} showMargin={showMargin} design={design} lostFound={lostFound} links={links} onPrinted={() => saveToHistory('printed')} />
        <PrintOptions job={job} cfg={cfg} onChange={change} showMargin={showMargin} onShowMargin={setShowMargin} />
      </div>
    </div>
  );
}
