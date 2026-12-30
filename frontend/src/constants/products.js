// The only physical print products, their sizes and faces. Every measurement is in millimetres.
// A tag's `size` is a key like sticker-square-2.5, sticker-circle-1, bagtag-card or keychain-3
// (the backend checks the same keys in TagService.SIZE).
// Names and labels come from the "studio" texts (src/i18n/reunivo.json) and are read each time they're used.
import i18n from '../i18n';

// An object whose values are texts looked up when read: { a: t('prefix.a'), ... }. Object.entries etc. still work.
const textsFor = (prefix, keys) => Object.defineProperties({}, Object.fromEntries(keys.map((k) => [k, {
  enumerable: true, get: () => i18n.t(`${prefix}.${k}`),
}])));

// The sizes (in cm) offered for stickers and keychains.
export const CM_SIZES = [1, 1.5, 2, 2.5, 3, 3.5, 4];

// Each product: its display name and hint, the sizes it comes in and the faces that get printed.
export const PRODUCTS = {
  sticker: {
    get label() { return i18n.t('studio.products.names.sticker'); },
    get hint() { return i18n.t('studio.products.hints.sticker'); },
    shapes: textsFor('studio.products.shapes', ['square', 'circle']),
    sizes: CM_SIZES,
    faces: ['front'],
  },
  bagtag: {
    get label() { return i18n.t('studio.products.names.bagtag'); },
    get hint() { return i18n.t('studio.products.hints.bagtag'); },
    sizes: ['card'],
    faces: ['front', 'back'],
  },
  keychain: {
    get label() { return i18n.t('studio.products.names.keychain'); },
    get hint() { return i18n.t('studio.products.hints.keychain'); },
    sizes: CM_SIZES,
    faces: ['front', 'back'],
  },
};

// "Front" / "Back", for the face pickers.
export const FACE_LABELS = textsFor('studio.faces', ['front', 'back']);

// ISO/IEC 7810 ID-1 card (85.60 x 53.98 mm), used upright, with a standard 12.7 x 3.2 mm slot punch near the top.
export const CARD = { w: 53.98, h: 85.6, radius: 3.18, slot: { w: 12.7, h: 3.2, top: 4 } };

// Below this a phone camera struggles to read the code, and a printed URL below 1.6 mm (about 6 pt) is hard to read.
export const MIN_QR_MM = 12;
export const MIN_TEXT_MM = 1.6;

// Bounds for a custom product size (mm): below this a QR won't scan, above this it won't fit supported print sheets.
export const MIN_CUSTOM_MM = 20;
export const MAX_CUSTOM_MM = 400;

// A custom size is { w, h } in whole millimetres, entered by the admin with an optional aspect-ratio lock.
// It's encoded in the size key as e.g. "sticker-square-custom-40x40" so it flows through the same
// sizeKey/parseSize/faceGeometry pipeline as the fixed cm sizes (the backend checks the same pattern in TagService.SIZE).
export const isCustomSize = (size) => typeof size === 'object' && size !== null;

// The size key for a product choice, e.g. ('sticker', 2.5, 'square') -> "sticker-square-2.5",
// or ('sticker', { w: 40, h: 40 }, 'square') -> "sticker-square-custom-40x40".
export const sizeKey = (product, size, shape) => {
  if (product === 'bagtag') return 'bagtag-card';
  const tail = isCustomSize(size) ? `custom-${Math.round(size.w)}x${Math.round(size.h)}` : `${size}`;
  return product === 'sticker' ? `sticker-${shape}-${tail}` : `keychain-${tail}`;
};

// "sticker-square-2.5" -> { product, shape, size }. "sticker-square-custom-40x40" -> { ..., size: { w, h } }.
// Old tags only have "small" / "large".
export function parseSize(key = '') {
  if (key === 'small') return parseSize('sticker-square-2');
  if (key === 'large') return parseSize('sticker-square-3');
  const [product, a, b, c] = key.split('-');
  const custom = (tok, dims) => {
    const m = /^(\d+)x(\d+)$/.exec(dims);
    return m ? { w: Number(m[1]), h: Number(m[2]) } : tok;
  };
  if (product === 'sticker') return { product, shape: a, size: b === 'custom' ? custom(b, c) : Number(b) };
  if (product === 'bagtag') return { product, shape: 'card', size: 'card' };
  if (product === 'keychain') return { product, shape: 'disc', size: a === 'custom' ? custom(a, b) : Number(a) };
  return parseSize('sticker-square-2');
}

// The faces printed for a size key: ['front'] or ['front', 'back'].
export const facesOf = (key) => PRODUCTS[parseSize(key).product].faces;

// The face that carries the QR: the back on two-sided products, otherwise the front.
export const qrFaceOf = (key) => (facesOf(key).includes('back') ? 'back' : 'front');

// The full name of a size, e.g. "Square sticker, 2.5 cm".
export function sizeLabel(key) {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return i18n.t('studio.sizes.bagtag');
  if (isCustomSize(size)) return i18n.t('studio.sizes.custom', { w: size.w, h: size.h });
  if (product === 'keychain') return i18n.t('studio.sizes.keychain', { size });
  return i18n.t('studio.sizes.sticker', { shape: PRODUCTS.sticker.shapes[shape], size });
}

// A compact name of a size, for tables and chips.
export const shortSizeLabel = (key) => {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return i18n.t('studio.sizes.shortBagtag');
  if (isCustomSize(size)) return i18n.t('studio.sizes.shortCustom', { w: size.w, h: size.h });
  if (product === 'keychain') return i18n.t('studio.sizes.shortKeychain', { size });
  return i18n.t(shape === 'circle' ? 'studio.sizes.shortRound' : 'studio.sizes.shortSquare', { size });
};

// The printable face of a product: its cut outline and where the QR naturally sits.
// Sticker sizes are QR grid sizes, so the cut outline adds the quiet zone, the URL line and a small margin.
export function faceGeometry(key) {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return { product, shape: 'card', w: CARD.w, h: CARD.h, radius: CARD.radius, slot: CARD.slot };
  // A custom size is the admin's own width/height (mm) for the cut outline; the QR grid scales to fit it.
  if (isCustomSize(size)) {
    const shapeOut = product === 'keychain' ? 'circle' : shape === 'circle' ? 'circle' : 'rounded';
    const qr = Math.min(size.w, size.h) / (shapeOut === 'circle' ? 1.75 : 1.6);
    return { product, shape: shapeOut, w: size.w, h: size.h, radius: shapeOut === 'rounded' ? size.w * 0.14 : undefined, qr };
  }
  if (product === 'keychain') {
    const d = size * 10;
    return { product, shape: 'circle', w: d, h: d };
  }
  // The sticker's QR grid is the size you pick. The cut outline adds room for the brand, the scan instruction
  // and the short code around it (final cut sizes are a production-template decision).
  const qr = size * 10;
  if (shape === 'circle') return { product, shape: 'circle', w: qr * 1.75, h: qr * 1.75, qr };
  const w = qr * 1.56;
  return { product, shape: 'rounded', w, h: qr * 1.62, radius: w * 0.14, qr };
}

// The artwork elements each face must show; the admin can't hide these. (Which elements a face has at all
// comes from its default layout in utils/artwork.js.)
// The decorative shapes are part of the brand, so every face prints them.
export const REQUIRED_ELEMENTS = {
  sticker: { front: ['qr', 'url', 'deco'] },
  bagtag: { front: ['brand', 'deco'], back: ['qr', 'url', 'deco'] },
  keychain: { front: ['brand', 'deco'], back: ['qr', 'url', 'deco'] },
};

// Display names of the artwork elements.
export const ELEMENT_LABELS = textsFor('studio.elements', ['qr', 'url', 'brand', 'scan', 'alert', 'graphic', 'deco']);
// The instruction printed down both sides of the QR face ("SCAN ME IF FOUND"), unless the admin overrides it
// (saved on the "scan" element's `text`).
export const scanText = () => i18n.t('studio.scanText');

// Font choices for the "If Found Please Scan" text (label -> CSS font-family).
export const SCAN_FONTS = {
  system: 'system-ui, sans-serif',
  rounded: "'Bricolage Grotesque', system-ui, sans-serif",
  mono: "'Courier New', ui-monospace, monospace",
  serif: 'Georgia, serif',
};

// Phase 1 item categories. The names are data (saved on items), not display texts, so they stay here. "Other" is #20, the brief left that slot blank. Helmets comes from the QR landing-page spec (v1.2).
export const ITEM_CATEGORIES = {
  'Mobile phones': '📱', Earbuds: '🎧', Laptops: '💻', 'Chargers and adapters': '🔌', 'Power banks': '🔋',
  'Water bottles': '🧴', Backpacks: '🎒', Wallets: '👛', Keys: '🔑', Suitcases: '🧳', 'Lunch boxes': '🍱',
  Headphones: '🎧', Tablets: '📲', 'Travel pouches': '👝', Cameras: '📷', Diary: '📔', 'Side Bag': '👜',
  Purse: '👛', 'Stationery Pouch': '✏️', Helmets: '⛑️', Other: '📦',
};

// Items saved before the new list still show an icon.
export const OLD_CATEGORY_ICONS = { Wallet: '👛', Bag: '🎒', Phone: '📱', Laptop: '💻', Luggage: '🧳', Pet: '🐶' };
// The emoji for an item category, old names included.
export const categoryIcon = (name) => ITEM_CATEGORIES[name] ?? OLD_CATEGORY_ICONS[name] ?? '📦';

// Who an assigned code is for (the brief's "Admin Test or End User"). Saved on the tag; labels in studio.assignContext.
export const ASSIGN_CONTEXTS = ['admin_test', 'end_user'];
export const ASSIGN_CONTEXT_LABELS = textsFor('studio.assignContext', ASSIGN_CONTEXTS);

// Display names of a tag's status.
export const STATUS_LABELS = textsFor('studio.status', ['inactive', 'unassigned', 'active']);

// Saved artwork layouts are per product (and per sticker shape), shared by every size of it.
export const designKey = (key) => {
  const { product, shape } = parseSize(key);
  return product === 'sticker' ? `sticker-${shape}` : product;
};
