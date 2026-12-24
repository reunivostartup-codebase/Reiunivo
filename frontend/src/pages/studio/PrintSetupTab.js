import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, useError, useToast } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';
import useSettings from '../../hooks/useSettings';
import JobBar from './print/JobBar';
import JobLines from './print/JobLines';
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
  const [cfg, setCfg] = useState(savedPrint);
  const [showMargin, setShowMargin] = useState(true);
  useEffect(() => setCfg(savedPrint), [savedPrint]);
  const job = usePrintJob(codes, cfg);
  const links = useShortLinks(job.lines.flatMap((l) => l.tags)); // makes any missing short URLs right away

  const change = (patch) => setCfg({ ...cfg, ...patch });
  const persist = async () => {
    try { await save(cfg); toast(t('studio.print.saved')); } catch (err) { showError(err, { onRetry: persist }); }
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
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="no-print">
        {header(<>
          <Button variant="ghost" onClick={persist}>{t('studio.print.saveDefault')}</Button>
          <Button variant="gold" onClick={job.arrange}>{t('studio.print.autoArrange')}</Button>
        </>)}
      </div>

      <JobBar job={job} sheet={cfg.sheet} onChangeSelection={() => go('inventory')} />
      <div className="no-print"><ShortLinksNotice links={links} /></div>

      <div className="print-grid">
        <div className="stack no-print">
          <JobLines job={job} onRemove={(line) => setCodes(codes.filter((c) => !line.tags.some((tag) => tag.code === c)))} />
          <SheetSettings cfg={cfg} onChange={change} />
        </div>
        <PrintPreview job={job} cfg={cfg} showMargin={showMargin} design={design} lostFound={lostFound} links={links} />
        <PrintOptions job={job} cfg={cfg} onChange={change} showMargin={showMargin} onShowMargin={setShowMargin} />
      </div>
    </div>
  );
}
