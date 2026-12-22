// Small inline illustrations for the scanned item, one per approved visual key. No downloads, so the
// thank-you intro shows instantly on a slow connection. The key comes from the API (GET /api/found → visual);
// visualFor() mirrors the backend's ItemVisuals for older responses without one. Unknown keys get the neutral tag.

export const VISUAL_KEYS = ['keys', 'pouch', 'helmet', 'charger', 'power_bank', 'bottle', 'tag'];

const BY_CATEGORY = {
  keys: 'keys', 'home keys': 'keys', 'travel pouches': 'pouch', 'stationery pouch': 'pouch', pouch: 'pouch',
  helmets: 'helmet', helmet: 'helmet', 'chargers and adapters': 'charger', charger: 'charger',
  'power banks': 'power_bank', 'power bank': 'power_bank', 'water bottles': 'bottle', bottle: 'bottle',
};
const BY_WORD = [['power bank', 'power_bank'], ['powerbank', 'power_bank'], ['charger', 'charger'], ['adapter', 'charger'],
  ['helmet', 'helmet'], ['bottle', 'bottle'], ['pouch', 'pouch'], ['key', 'keys']];

// The visual key for an item category (same rules as the backend).
export function visualFor(category) {
  const name = String(category ?? '').trim().toLowerCase();
  if (!name) return 'tag';
  return BY_CATEGORY[name] ?? BY_WORD.find(([word]) => name.includes(word))?.[1] ?? 'tag';
}

// The API's key when it is one we draw, else worked out from the category.
export const visualOf = (visual, category) => (VISUAL_KEYS.includes(visual) ? visual : visualFor(category));

const INK = '#3B2366';
const Sparkles = () => (
  <g className="art-sparkle" fill="none" stroke="#F5A524" strokeWidth="4" strokeLinecap="round">
    <path d="M18 30l-8-6M22 18l-3-9M32 14l2-9" />
    <path d="M100 92l9 4M96 104l6 7" />
  </g>
);

const ART = {
  keys: (
    <>
      <circle cx="58" cy="30" r="15" fill="none" stroke="#B9BFC9" strokeWidth="5" />
      <g transform="rotate(-28 50 62)">
        <circle cx="50" cy="46" r="12" fill="#F2B544" stroke={INK} strokeWidth="2.5" />
        <circle cx="50" cy="46" r="4" fill="#fff" stroke={INK} strokeWidth="2" />
        <path d="M45 56h10v44l-5 5-5-5v-6h6v-5h-6v-5h6z" fill="#F2B544" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <g transform="rotate(18 70 62)">
        <circle cx="70" cy="48" r="11" fill="#E9A23B" stroke={INK} strokeWidth="2.5" />
        <path d="M66 57h8v38l-4 4-4-4v-5h5v-4h-5v-4h5z" fill="#E9A23B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <g transform="rotate(14 92 70)">
        <rect x="78" y="52" width="30" height="40" rx="11" fill="#7C4DDB" stroke={INK} strokeWidth="2.5" />
        <circle cx="93" cy="60" r="3.5" fill="#fff" />
        <circle cx="93" cy="76" r="7" fill="#FF6F61" /><circle cx="93" cy="76" r="3" fill="#fff" />
      </g>
    </>
  ),
  pouch: (
    <>
      <path d="M18 46c0-8 6-12 14-12h56c8 0 14 4 14 12v34c0 12-8 20-20 20H38c-12 0-20-8-20-20z" fill="#B8A1D9" stroke={INK} strokeWidth="2.5" />
      <path d="M18 52h84" stroke={INK} strokeWidth="2.5" />
      <path d="M24 52h72" stroke="#fff" strokeWidth="2" strokeDasharray="3 4" />
      <rect x="88" y="44" width="8" height="18" rx="3" fill="#F2B544" stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="78" r="9" fill="#FF6F61" /><circle cx="60" cy="78" r="3.5" fill="#fff" />
    </>
  ),
  helmet: (
    <>
      <path d="M16 78c0-30 20-50 46-50 24 0 42 18 42 42v8z" fill="#40C4C4" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M58 44c12 0 24 8 28 20H58z" fill="#2C3E50" opacity=".85" />
      <path d="M12 78h96v8c0 4-3 6-7 6H19c-4 0-7-2-7-6z" fill="#7C4DDB" stroke={INK} strokeWidth="2.5" />
      <path d="M30 44c6-6 12-9 20-10" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".7" />
    </>
  ),
  charger: (
    <>
      <path d="M50 24v14M70 24v14" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="34" y="36" width="52" height="44" rx="10" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <path d="M62 46l-10 14h9l-4 12 12-16h-9z" fill="#F2B544" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 80v8c0 10 8 14 18 14h18" fill="none" stroke="#7C4DDB" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  power_bank: (
    <>
      <rect x="28" y="18" width="64" height="88" rx="14" fill="#2F3A4A" stroke={INK} strokeWidth="2.5" />
      <rect x="38" y="30" width="44" height="12" rx="4" fill="#40C4C4" />
      <rect x="38" y="46" width="44" height="12" rx="4" fill="#40C4C4" />
      <rect x="38" y="62" width="44" height="12" rx="4" fill="#40C4C4" opacity=".45" />
      <rect x="50" y="90" width="20" height="6" rx="3" fill="#B9BFC9" />
    </>
  ),
  bottle: (
    <>
      <rect x="48" y="10" width="24" height="14" rx="4" fill="#7C4DDB" stroke={INK} strokeWidth="2.5" />
      <path d="M50 24h20v8c10 4 14 12 14 22v44c0 7-5 12-12 12H48c-7 0-12-5-12-12V54c0-10 4-18 14-22z" fill="#DDF5F5" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M38 66h44v26H38z" fill="#40C4C4" opacity=".55" />
      <path d="M46 46v40" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </>
  ),
  tag: (
    <>
      <path d="M30 14h60c6 0 10 4 10 10v72c0 6-4 10-10 10H30c-6 0-10-4-10-10V24c0-6 4-10 10-10z" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <circle cx="60" cy="24" r="4" fill={INK} />
      <g fill={INK}>
        <rect x="34" y="36" width="18" height="18" rx="2" /><rect x="68" y="36" width="18" height="18" rx="2" /><rect x="34" y="70" width="18" height="18" rx="2" />
        <rect x="58" y="62" width="6" height="6" /><rect x="70" y="70" width="6" height="6" /><rect x="80" y="62" width="6" height="6" />
        <rect x="58" y="80" width="6" height="6" /><rect x="76" y="82" width="10" height="6" />
      </g>
      <g fill="#fff"><rect x="39" y="41" width="8" height="8" /><rect x="73" y="41" width="8" height="8" /><rect x="39" y="75" width="8" height="8" /></g>
    </>
  ),
};

// The illustration for a visual key. Decorative: the item name is always written next to it.
export default function ItemArt({ visual, className = '', sparkle = false }) {
  const key = VISUAL_KEYS.includes(visual) ? visual : 'tag';
  return (
    <svg className={`item-art item-art--${key} ${className}`.trim()} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      {ART[key]}
      {sparkle && <Sparkles />}
    </svg>
  );
}
