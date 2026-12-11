import { useTranslation } from 'react-i18next';
import TagArt from '../../../components/studio/TagArt';
import { designKey, facesOf } from '../../../constants/products';

const PREVIEW_PX_PER_MM = 1.6; // on-screen scale; printing uses the real size in mm

// One side of one printed sheet, at real size when printed. `placed` are the item positions from autoArrange;
// on the back side, products with no back face leave a gap.
export default function Sheet({ page, cfg, showMargin, placed, byId, side, label, design, lostFound }) {
  const { t } = useTranslation();
  return (
    <figure className="sheet-fig">
      <svg className="print-sheet" viewBox={`0 0 ${page.w} ${page.h}`} width={page.w * PREVIEW_PX_PER_MM} role="img" aria-label={label}
        style={{ '--print-w': `${page.w}mm`, '--print-h': `${page.h}mm` }}>
        <rect width={page.w} height={page.h} fill="#fff" stroke="#E8DCE4" strokeWidth={0.5} />
        {showMargin && <rect className="no-print-svg" x={cfg.margin} y={cfg.margin} width={page.w - cfg.margin * 2} height={page.h - cfg.margin * 2}
          fill="none" stroke="#40C4C4" strokeWidth={0.3} strokeDasharray="2 1.5" />}
        {placed.map((p) => {
          const { tag } = byId[p.id];
          const face = facesOf(tag.size)[side === 'front' ? 0 : 1];
          if (!face) return null;
          return (
            <g key={p.id}>
              {cfg.bleed > 0 && <rect x={p.x - cfg.bleed} y={p.y - cfg.bleed} width={p.w + cfg.bleed * 2} height={p.h + cfg.bleed * 2} fill="none" stroke="#FFE4E0" strokeWidth={0.3} />}
              <TagArt asGroup x={p.x} y={p.y} tag={tag} sizeKey={tag.size} face={face} showCut={cfg.cutLines}
                saved={design[designKey(tag.size)]?.[face]} lostFound={lostFound} />
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small no-print">{t(side === 'back' ? 'studio.print.sheetCaptionBack' : 'studio.print.sheetCaption', { label, n: placed.length })}</figcaption>
    </figure>
  );
}
