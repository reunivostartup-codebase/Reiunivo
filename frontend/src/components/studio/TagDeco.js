import { decoCorners, defaultDecoSize } from '../../utils/artwork';

// The four brand colours, clockwise from top-left. turn rotates them round the corners.
const COLOURS = ['#FF6F61', '#B8A1D9', '#D72638', '#40C4C4'];

// Wavy corners on cards and stickers, or arcs around the rim of a disc. e = the deco element:
// s = corner size (arc thickness on a disc), style = 'corners' | 'diagonal', turn = 0-3, colors = per-corner overrides.
// `selected` is the set of selected corner indices (0-3); `onSelect(i, additive)` is called on a corner click.
export default function TagDeco({ g, e = {}, selected, onSelect }) {
  const corners = decoCorners(e.style);
  const turn = e.turn ?? 0;
  const colour = (i) => e.colors?.[i] ?? COLOURS[(i + turn) % 4];
  const s = e.s || defaultDecoSize(g);
  const isSel = (i) => selected?.includes(i);
  const pick = (i) => (onSelect ? { onClick: (ev) => { ev.stopPropagation(); onSelect(i, ev.shiftKey); }, style: { cursor: 'pointer' } } : {});
  if (g.shape === 'circle') {
    const c = g.w / 2;
    const r = c - s / 2;
    const arc = (deg) => {
      const a0 = ((deg - 32) * Math.PI) / 180;
      const a1 = ((deg + 32) * Math.PI) / 180;
      return `M${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`;
    };
    const angles = [225, 315, 45, 135]; // TL, TR, BR, BL
    return (
      <g fill="none" strokeWidth={s} strokeLinecap="round">
        {corners.map((i) => (
          <path key={i} d={arc(angles[i])} stroke={colour(i)} data-element={`deco:${i}`} {...pick(i)}
            strokeDasharray={isSel(i) ? `${s * 0.3} ${s * 0.2}` : undefined} />
        ))}
      </g>
    );
  }
  const a = s;
  const wave = `M0 0H${a}C${a * 0.72} ${a * 0.12} ${a * 0.62} ${a * 0.38} ${a * 0.4} ${a * 0.42}C${a * 0.16} ${a * 0.46} ${a * 0.1} ${a * 0.7} 0 ${a}Z`;
  const place = [`translate(0 0)`, `translate(${g.w} 0) scale(-1 1)`, `translate(${g.w} ${g.h}) scale(-1 -1)`, `translate(0 ${g.h}) scale(1 -1)`];
  return (
    <g>
      {corners.map((i) => (
        <g key={i} transform={place[i]} data-element={`deco:${i}`} {...pick(i)}>
          <path d={wave} fill={colour(i)} />
          {isSel(i) && <path d={wave} fill="none" stroke="#FFFFFF" strokeWidth={a * 0.04} strokeDasharray={`${a * 0.1} ${a * 0.06}`} />}
        </g>
      ))}
    </g>
  );
}
