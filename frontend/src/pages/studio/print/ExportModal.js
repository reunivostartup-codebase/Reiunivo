import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../../components/common';
import { IMAGE_DPI, MAX_INCHES, MIN_INCHES, SIZE_PRESETS, qrImageBytes, sizeTag } from '../../../utils/qrImage';
import { hasShortLink, printedCode } from '../../../utils/qr';
import ShortLinksNotice from './ShortLinksNotice';
import { imageFaces, tagImageBytes, tagImageSize } from '../../../utils/tagImage';
import { downloadBlob, makeZip } from '../../../utils/zip';

const FORMATS = [
  { key: 'pdf', icon: '📄' },
  { key: 'png', icon: '🖼️', type: 'image/png', ext: 'png' },
  { key: 'jpeg', icon: '📷', type: 'image/jpeg', ext: 'jpg' },
];

// "Print / Download": the admin picks how to get the selected QRs.
// - PDF: the arranged sheets (front/back, cut lines) through the browser's print dialog — choose "Save as PDF" there.
// - PNG / JPEG, "Tag design" (default): each code's full artwork as on the sheets (design, logo, Lost & Found, QR,
//   short URL), one image per face at the tag's real size (300 DPI), all in one .zip.
// - PNG / JPEG, "Plain QR": one square QR per code at the chosen size in inches, to build your own file.
// `tags` are the selected codes (each once; the "copies" setting only applies to the PDF sheets).
// `design` and `lostFound` are the saved Design Studio and Lost & Found settings; `links` is useShortLinks' state.
export default function ExportModal({ open, onClose, tags, onPdf, design = {}, lostFound = {}, links }) {
  const { t } = useTranslation();
  const [format, setFormat] = useState('pdf');
  const [preset, setPreset] = useState(2);
  const [custom, setCustom] = useState('');
  const [withCode, setWithCode] = useState(true);
  const [content, setContent] = useState('design'); // 'design' (full tag artwork) or 'qr' (plain QR)
  const [progress, setProgress] = useState(null); // { done, total } while building the zip
  const [error, setError] = useState('');

  // Every printed tag carries its short URL: nothing is printed or downloaded while some are still missing.
  const waiting = links ? links.missing.length : tags.filter((tag) => !hasShortLink(tag)).length;
  const fmt = FORMATS.find((f) => f.key === format);
  const inches = preset === 'custom' ? Number(custom) : preset;
  const plain = content === 'qr';
  const sizeOk = !plain || (inches >= MIN_INCHES && inches <= MAX_INCHES);
  const fileCount = plain ? tags.length : tags.reduce((n, tag) => n + imageFaces(tag).length, 0);
  const busy = !!progress;
  const close = () => { if (!busy) { setError(''); onClose(); } };

  const run = async () => {
    setError('');
    if (waiting > 0) return;
    if (format === 'pdf') { onClose(); onPdf(); return; }
    setProgress({ done: 0, total: fileCount });
    try {
      const files = [];
      const add = async (name, make) => {
        files.push({ name, data: await make() });
        setProgress({ done: files.length, total: fileCount });
      };
      for (const tag of tags) {
        if (plain) {
          await add(`${printedCode(tag)}_${sizeTag(inches)}.${fmt.ext}`, () => qrImageBytes(tag, { inches, type: fmt.type, withCode }));
        } else {
          const faces = imageFaces(tag);
          for (const face of faces) {
            // Two-sided tags get a file per face: RV-K7M2QXP_front.png and RV-K7M2QXP_back.png.
            await add(`${printedCode(tag)}${faces.length > 1 ? `_${face}` : ''}.${fmt.ext}`, () => tagImageBytes(tag, face, { design, lostFound, type: fmt.type }));
          }
        }
      }
      downloadBlob(makeZip(files), plain
        ? `reunivo-qrs_${tags.length}x_${sizeTag(inches)}_${fmt.ext}.zip`
        : `reunivo-tags_${tags.length}x_${fmt.ext}.zip`);
      onClose();
    } catch (err) {
      setError(err?.message || t('studio.export.failed'));
    } finally {
      setProgress(null);
    }
  };

  return (
    <Modal open={open} title={t('studio.export.title', { count: tags.length })} onClose={close}>
      <p className="muted small">{t('studio.export.intro')}</p>
      <ShortLinksNotice links={links} />

      <div className="export-formats" role="radiogroup" aria-label={t('studio.export.formatLabel')}>
        {FORMATS.map((f, i) => (
          <label key={f.key} className={`export-option${format === f.key ? ' is-on' : ''}`}>
            <input type="radio" name="export-format" value={f.key} checked={format === f.key} onChange={() => setFormat(f.key)} disabled={busy} />
            <span aria-hidden="true" className="export-icon">{f.icon}</span>
            <span><b>{i + 1}. {t(`studio.export.${f.key}.title`)}</b><small className="muted">{t(`studio.export.${f.key}.hint`)}</small></span>
          </label>
        ))}
      </div>

      {format !== 'pdf' && (
        <div className="stack export-size">
          <b>{t('studio.export.contentTitle')}</b>
          <div className="export-sizes" role="radiogroup" aria-label={t('studio.export.contentTitle')}>
            {['design', 'qr'].map((c) => (
              <button key={c} type="button" role="radio" aria-checked={content === c} className={`chip${content === c ? ' is-on' : ''}`} onClick={() => setContent(c)} disabled={busy}>
                {t(`studio.export.content.${c}`)}
              </button>
            ))}
          </div>
          {!plain && <p className="muted small">{t('studio.export.designSummary', {
            count: fileCount, ext: fmt.ext.toUpperCase(), dpi: IMAGE_DPI,
            sizes: [...new Set(tags.map((tag) => tag.size))].map((key) => { const s = tagImageSize(key); return `${s.w} × ${s.h} px`; }).join(', '),
          })}</p>}
        </div>
      )}

      {format !== 'pdf' && plain && (
        <div className="stack export-size">
          <b>{t('studio.export.sizeTitle')}</b>
          <div className="export-sizes" role="radiogroup" aria-label={t('studio.export.sizeTitle')}>
            {SIZE_PRESETS.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={preset === n} className={`chip${preset === n ? ' is-on' : ''}`} onClick={() => setPreset(n)} disabled={busy}>
                {t('studio.export.sizeOption', { n })}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={preset === 'custom'} className={`chip${preset === 'custom' ? ' is-on' : ''}`} onClick={() => setPreset('custom')} disabled={busy}>
              {t('studio.export.custom')}
            </button>
          </div>
          {preset === 'custom' && (
            <label className="export-custom">{t('studio.export.customLabel')}
              <input type="number" min={MIN_INCHES} max={MAX_INCHES} step="0.25" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="2.5" disabled={busy} />
            </label>
          )}
          {!sizeOk && <p className="warn small">{t('studio.export.sizeRange', { min: MIN_INCHES, max: MAX_INCHES })}</p>}
          <label className="export-check">
            <input type="checkbox" checked={withCode} onChange={(e) => setWithCode(e.target.checked)} disabled={busy} />
            {t('studio.export.withCode')}
          </label>
          {sizeOk && plain && (
            <p className="muted small">{t('studio.export.summary', {
              count: tags.length, n: inches, px: Math.round(inches * IMAGE_DPI), dpi: IMAGE_DPI, ext: fmt.ext.toUpperCase(),
            })}</p>
          )}
        </div>
      )}

      {busy && <p role="status" className="muted">{t('studio.export.progress', progress)}</p>}
      {error && <p role="alert" className="warn">⚠️ {error}</p>}

      <div className="row-btns">
        <Button variant="ghost" onClick={close} disabled={busy}>{t('studio.export.cancel')}</Button>
        <Button variant="gold" onClick={run} disabled={busy || !tags.length || waiting > 0 || (format !== 'pdf' && !sizeOk)}>
          {format === 'pdf' ? t('studio.export.pdf.button') : t('studio.export.zipButton', { count: fileCount, ext: fmt.ext.toUpperCase() })}
        </Button>
      </div>
    </Modal>
  );
}
