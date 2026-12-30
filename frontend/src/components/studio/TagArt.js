import { useId } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { ELEMENT_LABELS, faceGeometry, scanText } from '../../constants/products';
import { elementBox, isBrandFace, resolveElements, urlFontSize, wrapText } from '../../utils/artwork';
import { printedCode, printedLink, qrValue } from '../../utils/qr';
import { LOGO_VIEWBOX, LogoMarkPaths } from '../common/Logo';
import TagDeco from './TagDeco';

const INK = '#302039';

// One printable face, drawn in millimetres, in the REUNIVO style: corner waves in the four brand colours, the logo,
// "SCAN ME IF FOUND" on both sides, and a black-and-white QR with the tag's short URL centred under it.
// `lostFound` (the Lost & Found settings) supplies the alert message and the graphic (emoji or uploaded image).
// Pass `elements` to draw an exact layout (Design Studio), or `saved` to use the admin's saved layout.
// `asGroup` draws it inside a parent <svg> (print sheets) at (x, y) instead of as its own <svg>.
export default function TagArt({
  tag, sizeKey, face = 'front', saved, elements, lostFound = {}, width, selected, onSelect,
  showCut = true, asGroup, x = 0, y = 0, title,
}) {
  const { t } = useTranslation();
  const id = useId().replace(/:/g, '');
  const g = faceGeometry(sizeKey);
  const els = elements ?? resolveElements(sizeKey, face, saved);
  const withMark = isBrandFace(els);
  const alertMessage = lostFound.alertMessage ?? '';
  const ctx = { w: g.w, h: g.h, shape: g.shape, alertMessage, withMark };

  const outline = g.shape === 'circle'
    ? <circle cx={g.w / 2} cy={g.h / 2} r={g.w / 2} />
    : <rect width={g.w} height={g.h} rx={g.radius ?? 0} />;

  // `selected` can be a single id (legacy) or an array of ids, which may include "deco:0".."deco:3" for one corner.
  const selIds = selected == null ? [] : Array.isArray(selected) ? selected : [selected];
  const boxes = selIds.filter((id) => id !== 'deco' && !id.startsWith('deco:') && els[id]?.on).map((id) => elementBox(id, els[id], ctx));
  const decoSelected = selIds.filter((id) => id.startsWith('deco:')).map((id) => Number(id.split(':')[1]));
  // Makes an element clickable when the caller can select elements; shift-click adds to the selection.
  const pick = (el) => (onSelect ? { onClick: (e) => { e.stopPropagation(); onSelect(el, e.shiftKey); }, style: { cursor: 'pointer' } } : {});

  const body = (
    <>
      <defs><clipPath id={`clip-${id}`}>{outline}</clipPath></defs>
      <g clipPath={`url(#clip-${id})`}>
        <rect width={g.w} height={g.h} fill="#FFFFFF" />
        {els.deco?.on && <TagDeco g={g} e={els.deco} selected={onSelect ? decoSelected : undefined} onSelect={onSelect ? (i, additive) => onSelect(`deco:${i}`, additive) : undefined} />}
        {/* The QR is drawn last, so even a crowded layout can never cover it. */}
        {Object.entries(els).filter(([el, e]) => e.on && el !== 'deco').sort(([a], [b]) => (a === 'qr') - (b === 'qr')).map(([el, e]) => (
          <g key={el} {...pick(el)} data-element={el}>
            {el === 'qr' && (
              <QRCodeSVG value={qrValue(tag)} size={e.s} x={e.x - e.s / 2} y={e.y - e.s / 2} marginSize={0} level="M"
                bgColor="#FFFFFF" fgColor="#000000" title={t('studio.tagArt.qrTitle', { code: printedCode(tag) })} />
            )}
            {el === 'url' && (
              <text x={e.x} y={e.y} fontSize={urlFontSize(e, ctx)} textAnchor="middle" dominantBaseline="central" fill={e.color ?? '#000000'}
                fontFamily="'Courier New', ui-monospace, monospace" fontWeight="700" letterSpacing={urlFontSize(e, ctx) * 0.02}>{printedLink(tag)}</text>
            )}
            {el === 'brand' && <Brand e={e} withMark={withMark} />}
            {el === 'scan' && [[e.x, -90], [g.w - e.x, 90]].map(([sx, turn]) => (
              <text key={turn} x={sx} y={e.y} fontSize={e.s} textAnchor="middle" dominantBaseline="central" fill={e.color ?? INK}
                fontFamily={e.fontFamily ?? 'system-ui, sans-serif'} fontWeight="800" letterSpacing={e.s * 0.06} transform={`rotate(${turn} ${sx} ${e.y})`}>{e.text ?? scanText()}</text>
            ))}
            {el === 'graphic' && (lostFound.graphicImage
              ? <image href={lostFound.graphicImage} x={e.x - e.s / 2} y={e.y - e.s / 2} width={e.s} height={e.s} preserveAspectRatio="xMidYMid meet" />
              : <text x={e.x} y={e.y} fontSize={e.s * 0.85} textAnchor="middle" dominantBaseline="central">{lostFound.graphic || '💛'}</text>)}
            {el === 'alert' && (
              <text x={e.x} fontSize={e.s} textAnchor="middle" fill={e.color ?? INK} fontFamily="system-ui, sans-serif" fontWeight="600">
                {wrapText(alertMessage, e.s, g.w * 0.84).map((line, i, all) => (
                  <tspan key={i} x={e.x} y={e.y - ((all.length - 1) * e.s * 1.25) / 2 + i * e.s * 1.25} dominantBaseline="central">{line}</tspan>
                ))}
              </text>
            )}
          </g>
        ))}
      </g>
      {g.slot && (
        <rect x={(g.w - g.slot.w) / 2} y={g.slot.top} width={g.slot.w} height={g.slot.h} rx={g.slot.h / 2}
          fill="#FBF5EF" stroke="#756B7C" strokeWidth={0.25} aria-label={t('studio.tagArt.opening')} />
      )}
      {showCut && <g fill="none" stroke="#756B7C" strokeWidth={0.25} strokeDasharray="1 0.8">{outline}</g>}
      {boxes.map((b, i) => (
        <rect key={i} x={b.x0 - 0.6} y={b.y0 - 0.6} width={b.x1 - b.x0 + 1.2} height={b.y1 - b.y0 + 1.2} fill="none" stroke="#FF6F61" strokeWidth={0.5} strokeDasharray="1.2 0.8" pointerEvents="none" />
      ))}
    </>
  );

  if (asGroup) return <g transform={`translate(${x} ${y})`}>{body}</g>;
  return (
    <svg className="tag-art" viewBox={`0 0 ${g.w} ${g.h}`} width={width} role="img"
      aria-label={title ?? (selIds.length
        ? t('studio.tagArt.labelSelected', { face: t(`studio.faceNames.${face}`), code: printedCode(tag), element: selIds.map((id) => ELEMENT_LABELS[id] ?? ELEMENT_LABELS.deco).join(', ') })
        : t('studio.tagArt.label', { face: t(`studio.faceNames.${face}`), code: printedCode(tag) }))}
      onClick={onSelect ? () => onSelect(null, false) : undefined}>
      {body}
    </svg>
  );
}

// The REUNIVO name, with the brand mark above it on brand faces (no QR on the face).
function Brand({ e, withMark }) {
  const { t } = useTranslation();
  const word = (
    <text x={e.x} y={withMark ? e.y + e.s * 1.25 : e.y} fontSize={e.s} textAnchor="middle" dominantBaseline="central" fill={e.color ?? INK}
      fontFamily="'Bricolage Grotesque', system-ui, sans-serif" fontWeight="800" letterSpacing={-e.s * 0.03}>{t('studio.brand')}</text>
  );
  if (!withMark) return word;
  const mh = e.s * 2.4;
  const mw = (mh * LOGO_VIEWBOX.w) / LOGO_VIEWBOX.h;
  return (
    <g>
      <svg x={e.x - mw / 2} y={e.y - e.s * 1.9} width={mw} height={mh} viewBox={`${LOGO_VIEWBOX.x} ${LOGO_VIEWBOX.y} ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}`}>
        <LogoMarkPaths />
      </svg>
      {word}
    </g>
  );
}
