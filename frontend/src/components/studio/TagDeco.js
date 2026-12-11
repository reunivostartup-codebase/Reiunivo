const CORNERS = ['#FF6F61', '#B8A1D9', '#40C4C4', '#D72638']; // top-left, top-right, bottom-left, bottom-right

// Wavy corners on cards and stickers; four arcs around the rim of a disc.
export default function TagDeco({ g }) {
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
