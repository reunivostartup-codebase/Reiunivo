import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../../components/common';
import { designKey, facesOf, sizeLabel } from '../../../constants/products';
import { checkFace, mirrorForBack, resolveElements } from '../../../utils/artwork';
import ExportModal from './ExportModal';
import Sheet from './Sheet';

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 3;
const ZOOM_DEFAULT = 1;
const ZOOM_STEP = 0.2;

// Every artwork problem in the job's saved designs, as "<size>, <face>: <problem>", each listed once.
function artWarnings(lines, design, lostFound, t) {
  return [...new Set(lines.flatMap((l) => facesOf(l.size).flatMap((face) =>
    checkFace(l.size, face, resolveElements(l.size, face, design[designKey(l.size)]?.[face]), lostFound.alertMessage)
      .map((w) => t('studio.print.artWarning', { label: sizeLabel(l.size), face: t(`studio.faceNames.${face}`), warning: w })))))];
}

// "Print preview": whether everything fits, artwork warnings, and a button that opens the arranged sheets (front,
// plus back when duplex) in their own zoomable dialog, with the item total in its lower-right corner. The dialog is
// also what the browser prints, so closing it never discards the arrangement.
export default function PrintPreview({ job, cfg, showMargin, design, lostFound, links, onPrinted }) {
  const { t } = useTranslation();
  const { layout, page, twoSided, items } = job;
  const sheets = layout?.pages ?? [];
  const sheetProps = { page, cfg, showMargin, byId: job.byId, design, lostFound };
  const [previewOpen, setPreviewOpen] = useState(false);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [exportOpen, setExportOpen] = useState(false);
  const [pdfPending, setPdfPending] = useState(false); // PDF chosen before the sheets were arranged
  // PDF = the browser's print dialog on the arranged sheets; arrange first when needed, then print once they're drawn.
  const printPdf = () => { onPrinted?.(); if (sheets.length) window.print(); else { job.arrange(); setPdfPending(true); } };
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
          <div className="row-btns">
            {sheets.length > 0 && <Button variant="ghost" onClick={() => { setZoom(ZOOM_DEFAULT); setPreviewOpen(true); }}>{t('studio.print.openPreview')}</Button>}
            <Button variant="gold" onClick={() => setExportOpen(true)}>
              {sheets.length ? t('studio.print.printPages', { count: sheets.length * (twoSided ? 2 : 1) }) : t('studio.print.printDownload')}
            </Button>
          </div>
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

      <Modal open={previewOpen} title={t('studio.print.previewDialogTitle')} onClose={() => setPreviewOpen(false)}>
        <div className="print-preview-dialog">
          <div className="preview-zoom-bar no-print" role="toolbar" aria-label={t('studio.print.previewDialogTitle')}>
            <button type="button" aria-label={t('studio.print.zoomOut')} onClick={() => setZoom((z) => Math.max(ZOOM_MIN, Number((z - ZOOM_STEP).toFixed(2))))}>−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" aria-label={t('studio.print.zoomIn')} onClick={() => setZoom((z) => Math.min(ZOOM_MAX, Number((z + ZOOM_STEP).toFixed(2))))}>+</button>
            <Button variant="ghost" onClick={() => setZoom(ZOOM_DEFAULT)}>{t('studio.print.fitToPage')}</Button>
            <Button variant="ghost" onClick={() => setZoom(ZOOM_DEFAULT)}>{t('studio.print.resetZoom')}</Button>
            <Button variant="ghost" onClick={() => setPreviewOpen(false)}>{t('studio.print.closePreview')}</Button>
          </div>
          <div className="preview-zoom-viewport">
            <div className="sheets print-area" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
              {sheets.map((p, i) => (
                <div key={i} className="sheet-pair">
                  <Sheet {...sheetProps} placed={p} side="front" label={t('studio.print.sheetFront', { n: i + 1 })} />
                  {twoSided && <Sheet {...sheetProps} placed={mirrorForBack(p, page.w)} side="back" label={t('studio.print.sheetBack', { n: i + 1 })} />}
                </div>
              ))}
            </div>
            <div className="preview-item-count no-print" aria-label={t('studio.print.totalItems')}>{t('studio.print.previewItemCount', { n: items.length })}</div>
          </div>
        </div>
      </Modal>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} tags={job.lines.flatMap((l) => l.tags)} onPdf={printPdf} design={design} lostFound={lostFound} links={links} />
    </section>
  );
}
