import { useId } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ELEMENT_LABELS, SCAN_TEXT, faceGeometry } from '../../constants/products';
import { elementBox, isBrandFace, resolveElements, wrapText } from '../../utils/artwork';
import { printedCode, qrValue } from '../../utils/qr';
import { LOGO_VIEWBOX, LogoMarkPaths } from '../common/Logo';

const INK = '#302039';
const CORNERS = ['#FF6F61', '#B8A1D9', '#40C4C4', '#D72638']; // top-left, top-right, bottom-left, bottom-right

// One printable face, drawn in millimetres, in the REUNIVO style: corner waves in the four brand colours, the logo,
// "SCAN ME IF FOUND" on both sides, and a black-and-white QR with the 10-character code centred under it.
// Pass `elements` to draw an exact layout (Design Studio), or `saved` to use the admin's saved layout.
// `asGroup` draws it inside a parent <svg> (print sheets) at (x, y) instead of as its own <svg>.
export default function TagArt({
  tag, sizeKey, face = 'front', saved, elements, lostFound = {}, width, selected, onSelect,
  showCut = true, asGroup, x = 0, y = 0, title,
}) {
  const id = useId().replace(/:/g, '');
  const g = faceGeometry(sizeKey);
  const els = elements ?? resolveElements(sizeKey, face, saved);
  const withMark = isBrandFace(els);
  const alertMessage = lostFound.alertMessage ?? '';
  const ctx = { w: g.w, h: g.h, alertMessage, withMark };

  const outline = g.shape === 'circle'
    ? <circle cx={g.w / 2} cy={g.h / 2} r={g.w / 2} />
    : <rect width={g.w} height={g.h} rx={g.radius ?? 0} />;

  const pick = (el) => (onSelect ? { onClick: (e) => { e.stopPropagation(); onSelect(el); }, style: { cursor: 'pointer' } } : {});

  const body = (
    <>
      <defs><clipPath id={`clip-${id}`}>{outline}</clipPath></defs>
      <g clipPath={`url(#clip-${id})`}>
        <rect width={g.w} height={g.h} fill="#FFFFFF" />
        {els.deco?.on && <Deco g={g} />}
        {Object.entries(els).filter(([el, e]) => e.on && el !== 'deco').map(([el, e]) => (
          <g key={el} {...pick(el)} data-element={el}>
            {el === 'qr' && (
              <QRCodeSVG value={qrValue(tag)} size={e.s} x={e.x - e.s / 2} y={e.y - e.s / 2} marginSize={0} level="M"
                bgColor="#FFFFFF" fgColor="#000000" title={`QR code for ${printedCode(tag)}`} />
            )}
            {el === 'url' && (
              <text x={e.x} y={e.y} fontSize={e.s} textAnchor="middle" dominantBaseline="central" fill="#000000"
                fontFamily="'Courier New', ui-monospace, monospace" fontWeight="700" letterSpacing={e.s * 0.02}>{printedCode(tag)}</text>
            )}
            {el === 'brand' && <Brand e={e} withMark={withMark} />}
            {el === 'scan' && [[e.x, -90], [g.w - e.x, 90]].map(([sx, turn]) => (
              <text key={turn} x={sx} y={e.y} fontSize={e.s} textAnchor="middle" dominantBaseline="central" fill={INK}
                fontFamily="system-ui, sans-serif" fontWeight="800" letterSpacing={e.s * 0.06} transform={`rotate(${turn} ${sx} ${e.y})`}>{SCAN_TEXT}</text>
            ))}
            {el === 'alert' && (
              <text x={e.x} fontSize={e.s} textAnchor="middle" fill={INK} fontFamily="system-ui, sans-serif" fontWeight="600">
                {wrapText(alertMessage, e.s, g.w * 0.84).map((line, i, all) => (
                  <tspan key={i} x={e.x} y={e.y - ((all.length - 1) * e.s * 1.25) / 2 + i * e.s * 1.25} dominantBaseline="central">{line}</tspan>
                ))}
              </text>
            )}
            {el === 'graphic' && (lostFound.graphicImage
              ? <image href={lostFound.graphicImage} x={e.x - e.s / 2} y={e.y - e.s / 2} width={e.s} height={e.s} preserveAspectRatio="xMidYMid meet" />
              : <text x={e.x} y={e.y} fontSize={e.s * 0.85} textAnchor="middle" dominantBaseline="central">{lostFound.graphic || '💛'}</text>)}
          </g>
        ))}
      </g>
      {g.slot && (
        <rect x={(g.w - g.slot.w) / 2} y={g.slot.top} width={g.slot.w} height={g.slot.h} rx={g.slot.h / 2}
          fill="#FBF5EF" stroke="#756B7C" strokeWidth={0.25} aria-label="Tag opening" />
      )}
      {showCut && <g fill="none" stroke="#756B7C" strokeWidth={0.25} strokeDasharray="1 0.8">{outline}</g>}
      {selected && els[selected]?.on && elementBox(selected, els[selected], ctx) && (() => {
        const b = elementBox(selected, els[selected], ctx);
        return <rect x={b.x0 - 0.6} y={b.y0 - 0.6} width={b.x1 - b.x0 + 1.2} height={b.y1 - b.y0 + 1.2} fill="none" stroke="#FF6F61" strokeWidth={0.5} strokeDasharray="1.2 0.8" pointerEvents="none" />;
      })()}
    </>
  );

  if (asGroup) return <g transform={`translate(${x} ${y})`}>{body}</g>;
  return (
    <svg className="tag-art" viewBox={`0 0 ${g.w} ${g.h}`} width={width} role="img"
      aria-label={title ?? `${face} of ${printedCode(tag)}${selected ? `, ${ELEMENT_LABELS[selected]} selected` : ''}`}
      onClick={onSelect ? () => onSelect(null) : undefined}>
      {body}
    </svg>
  );
}

// Wavy corners on cards and stickers; four arcs around the rim of a disc.
function Deco({ g }) {
  if (g.shape === 'circle') {
    const c = g.w / 2;
    const t = g.w * 0.075;
    const r = c - t / 2;
    const arc = (deg) => {
      const a0 = ((deg - 32) * Math.PI) / 180;
      const a1 = ((deg + 32) * Math.PI) / 180;
      return `M${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`;
    };
    return (
      <g fill="none" strokeWidth={t} strokeLinecap="round">
        {[225, 315, 135, 45].map((deg, i) => <path key={deg} d={arc(deg)} stroke={CORNERS[i]} />)}
      </g>
    );
  }
  const a = Math.min(g.w, g.h) * 0.3;
  const wave = `M0 0H${a}C${a * 0.72} ${a * 0.12} ${a * 0.62} ${a * 0.38} ${a * 0.4} ${a * 0.42}C${a * 0.16} ${a * 0.46} ${a * 0.1} ${a * 0.7} 0 ${a}Z`;
  const place = [`translate(0 0)`, `translate(${g.w} 0) scale(-1 1)`, `translate(0 ${g.h}) scale(1 -1)`, `translate(${g.w} ${g.h}) scale(-1 -1)`];
  return <g>{place.map((tf, i) => <path key={tf} d={wave} fill={CORNERS[i]} transform={tf} />)}</g>;
}

// The REUNIVO name, with the brand mark above it on brand faces (no QR on the face).
function Brand({ e, withMark }) {
  const word = (
    <text x={e.x} y={withMark ? e.y + e.s * 1.25 : e.y} fontSize={e.s} textAnchor="middle" dominantBaseline="central" fill={INK}
      fontFamily="'Bricolage Grotesque', system-ui, sans-serif" fontWeight="800" letterSpacing={-e.s * 0.03}>reunivo</text>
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
