import { useTranslation } from 'react-i18next';
import TagArt from '../../../components/studio/TagArt';
import { designKey, facesOf } from '../../../constants/products';

const PREVIEW_PX_PER_MM = 1.6; // on-screen scale; printing uses the real size in mm
const RULER_MM = 6; // ruler band thickness, in the same mm units as the sheet
const MM_PER_IN = 25.4;
// A page-space length (mm) formatted in the chosen ruler unit, for its tick label.
const inUnit = (mm, unit) => (unit === 'in' ? mm / MM_PER_IN : unit === 'cm' ? mm / 10 : mm);
// Round ruler ticks: every 10mm, 1cm or 0.5in, whichever reads best in the chosen unit.
const tickStepMm = (unit) => (unit === 'in' ? MM_PER_IN / 2 : unit === 'cm' ? 10 : 10);

// A ruler of tick marks and labels along one edge of the sheet, in the admin's chosen unit.
function Ruler({ length, unit, vertical }) {
  const step = tickStepMm(unit);
  const ticks = [];
  for (let mm = 0; mm <= length; mm += step) ticks.push(mm);
  return (
    <g className="no-print-svg sheet-ruler" fontSize={RULER_MM * 0.6} fill="#8A7E90">
      {ticks.map((mm) => (
        <g key={mm} transform={vertical ? `translate(0 ${mm})` : `translate(${mm} 0)`}>
          <line x1={vertical ? 0 : 0} y1={vertical ? 0 : 0} x2={vertical ? RULER_MM * 0.4 : 0} y2={vertical ? 0 : RULER_MM * 0.4} stroke="#8A7E90" strokeWidth={0.2} />
          <text x={vertical ? RULER_MM * 0.5 : 1} y={vertical ? 1 : RULER_MM * 0.5} dominantBaseline={vertical ? 'middle' : 'hanging'}>
            {Number(inUnit(mm, unit).toFixed(unit === 'in' ? 1 : 0))}
          </text>
        </g>
      ))}
    </g>
  );
}

// One side of one printed sheet, at real size when printed. `placed` are the item positions from autoArrange;
// on the back side, products with no back face leave a gap. `gridDivisions` (>0) and `rulerUnit` add on-screen
// layout guides (never part of the printed output).
export default function Sheet({ page, cfg, showMargin, placed, byId, side, label, design, lostFound }) {
  const { t } = useTranslation();
  const divisions = cfg.gridDivisions ?? 0;
  const unit = cfg.rulerUnit ?? 'mm';
  const showRulers = divisions > 0 || unit !== 'mm';
  const pad = showRulers ? RULER_MM : 0;
  return (
    <figure className="sheet-fig">
      <svg className="print-sheet" viewBox={`${-pad} ${-pad} ${page.w + pad} ${page.h + pad}`} width={(page.w + pad) * PREVIEW_PX_PER_MM} role="img" aria-label={label}
        style={{ '--print-w': `${page.w}mm`, '--print-h': `${page.h}mm` }}>
        {showRulers && (
          <>
            <rect className="no-print-svg" x={-pad} y={-pad} width={page.w + pad} height={pad} fill="#F4EFF8" />
            <rect className="no-print-svg" x={-pad} y={0} width={pad} height={page.h} fill="#F4EFF8" />
            <g transform={`translate(0 ${-pad})`}><Ruler length={page.w} unit={unit} /></g>
            <g transform={`translate(${-pad} 0)`}><Ruler length={page.h} unit={unit} vertical /></g>
          </>
        )}
        <rect width={page.w} height={page.h} fill="#fff" stroke="#E8DCE4" strokeWidth={0.5} />
        {showMargin && <rect className="no-print-svg" x={cfg.margin} y={cfg.margin} width={page.w - cfg.margin * 2} height={page.h - cfg.margin * 2}
          fill="none" stroke="#40C4C4" strokeWidth={0.3} strokeDasharray="2 1.5" />}
        {divisions > 0 && (
          <g className="no-print-svg sheet-grid" stroke="#B8A1D9" strokeWidth={0.15} strokeDasharray="1 1">
            {Array.from({ length: divisions - 1 }, (_, i) => ((i + 1) * page.w) / divisions).map((x) => <line key={`v${x}`} x1={x} y1={0} x2={x} y2={page.h} />)}
            {Array.from({ length: divisions - 1 }, (_, i) => ((i + 1) * page.h) / divisions).map((y) => <line key={`h${y}`} x1={0} y1={y} x2={page.w} y2={y} />)}
          </g>
        )}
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
