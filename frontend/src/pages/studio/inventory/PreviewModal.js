import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../../components/common';
import TagArt from '../../../components/studio/TagArt';
import { STATUS_LABELS, facesOf, shortSizeLabel } from '../../../constants/products';
import { printedCode } from '../../../utils/qr';
import { savedFace } from './tags';

const PREVIEW_MAX = 12; // tags drawn at once; the rest are only counted

// Every face of the codes being previewed (`codes`, or null when closed), as they will print.
export default function PreviewModal({ codes, all, design, lostFound, onClose }) {
  const { t } = useTranslation();
  const list = codes ? all.filter((tag) => codes.includes(tag.code)) : [];
  return (
    <Modal open={!!codes} title={list.length === 1 ? t('studio.inventory.previewCode', { code: printedCode(list[0]) }) : t('studio.inventory.previewMany', { n: list.length })} onClose={onClose}>
      <div className="preview-grid">
        {list.slice(0, PREVIEW_MAX).map((tag) => (
          <figure key={tag.code} className="face-fig">
            <div className="row-btns">
              {facesOf(tag.size).map((face) => (
                <TagArt key={face} tag={tag} sizeKey={tag.size} face={face} saved={savedFace(design, tag, face)} lostFound={lostFound} width={110} />
              ))}
            </div>
            <figcaption className="small"><b className="mono">{printedCode(tag)}</b> · {shortSizeLabel(tag.size)} · {STATUS_LABELS[tag.status]}</figcaption>
          </figure>
        ))}
      </div>
      {list.length > PREVIEW_MAX && <p className="muted small">{t('studio.inventory.previewMore', { n: list.length - PREVIEW_MAX })}</p>}
      <div className="row-btns"><Button onClick={onClose}>{t('studio.inventory.close')}</Button></div>
    </Modal>
  );
}
