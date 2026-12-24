import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common';
import { designKey, facesOf, sizeLabel } from '../../../constants/products';
import { checkFace, mirrorForBack, resolveElements } from '../../../utils/artwork';
import ExportModal from './ExportModal';
import Sheet from './Sheet';

// Every artwork problem in the job's saved designs, as "<size>, <face>: <problem>", each listed once.
function artWarnings(lines, design, lostFound, t) {
  return [...new Set(lines.flatMap((l) => facesOf(l.size).flatMap((face) =>
    checkFace(l.size, face, resolveElements(l.size, face, design[designKey(l.size)]?.[face]), lostFound.alertMessage)
      .map((w) => t('studio.print.artWarning', { label: sizeLabel(l.size), face: t(`studio.faceNames.${face}`), warning: w })))))];
}

// "Print preview": whether everything fits, artwork warnings, and each arranged sheet (front, plus back when duplex).
// This is also what the browser prints.
export default function PrintPreview({ job, cfg, showMargin, design, lostFound, links }) {
  const { t } = useTranslation();
  const { layout, page, twoSided, items } = job;
  const sheets = layout?.pages ?? [];
  const sheetProps = { page, cfg, showMargin, byId: job.byId, design, lostFound };
  const [exportOpen, setExportOpen] = useState(false);
  const [pdfPending, setPdfPending] = useState(false); // PDF chosen before the sheets were arranged
  // PDF = the browser's print dialog on the arranged sheets; arrange first when needed, then print once they're drawn.
  const printPdf = () => { if (sheets.length) window.print(); else { job.arrange(); setPdfPending(true); } };
  useEffect(() => {
    if (!pdfPending || !layout) return;
    setPdfPending(false);
    if (sheets.length) requestAnimationFrame(() => window.print());
  }, [pdfPending, layout, sheets.length]);
  return (
    <section className="card stack print-preview" aria-label={t('studio.print.previewLabel')}>
      <div className="split split--between no-print">
        <h2 className="h3">{t('studio.print.previewTitle')}</h2>
        {job.lines.length > 0 && (
          <Button variant="gold" onClick={() => setExportOpen(true)}>
            {sheets.length ? t('studio.print.printPages', { count: sheets.length * (twoSided ? 2 : 1) }) : t('studio.print.printDownload')}
          </Button>
        )}
      </div>
      <div role="status" aria-live="polite" className="stack no-print">
        {!layout && <p className="muted">{t('studio.print.pressArrange')}</p>}
        {layout?.tooBig.length > 0 && <p className="warn">⚠️ {t('studio.print.tooBig', { count: layout.tooBig.length })}</p>}
        {sheets.length > 1 && <p className="warn">⚠️ {t(twoSided ? 'studio.print.notFitDuplex' : 'studio.print.notFit', { n: sheets.length })}</p>}
        {sheets.length === 1 && !layout.tooBig.length && <p className="ok">{t('studio.print.allFit', { n: items.length })}</p>}
        {artWarnings(job.lines, design, lostFound, t).map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
        {layout && twoSided && <p className="muted small">{t('studio.print.duplexHint')}</p>}
      </div>
      {sheets.length > 0 && (
        <div className="sheets print-area">
          {sheets.map((p, i) => (
            <div key={i} className="sheet-pair">
              <Sheet {...sheetProps} placed={p} side="front" label={t('studio.print.sheetFront', { n: i + 1 })} />
              {twoSided && <Sheet {...sheetProps} placed={mirrorForBack(p, page.w)} side="back" label={t('studio.print.sheetBack', { n: i + 1 })} />}
            </div>
          ))}
        </div>
      )}
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} tags={job.lines.flatMap((l) => l.tags)} onPdf={printPdf} design={design} lostFound={lostFound} links={links} />
    </section>
  );
}
