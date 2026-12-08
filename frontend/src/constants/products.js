// The only physical print products, their sizes and faces. Every measurement is in millimetres.
// A tag's `size` is a key like sticker-square-2.5, sticker-circle-1, bagtag-card or keychain-3
// (the backend checks the same keys in TagService.SIZE).

export const CM_SIZES = [1, 1.5, 2, 2.5, 3, 3.5, 4];

export const PRODUCTS = {
  sticker: {
    label: 'QR Code Sticker',
    hint: 'Front only. Square with rounded corners, or circular.',
    shapes: { square: 'Square', circle: 'Circular' },
    sizes: CM_SIZES,
    faces: ['front'],
  },
  bagtag: {
    label: 'PVC Bag Tag',
    hint: 'Regular PVC ATM card size, opening at the top. Branding on the front, QR on the back.',
    sizes: ['card'],
    faces: ['front', 'back'],
  },
  keychain: {
    label: 'Circular Keychain',
    hint: 'Printable disc. Branding on the front, QR on the back.',
    sizes: CM_SIZES,
    faces: ['front', 'back'],
  },
};

export const FACE_LABELS = { front: 'Front', back: 'Back' };

// ISO/IEC 7810 ID-1 card (85.60 x 53.98 mm), used upright, with a standard 12.7 x 3.2 mm slot punch near the top.
export const CARD = { w: 53.98, h: 85.6, radius: 3.18, slot: { w: 12.7, h: 3.2, top: 4 } };

// Below this a phone camera struggles to read the code, and a printed URL below 1.6 mm (about 6 pt) is hard to read.
export const MIN_QR_MM = 12;
export const MIN_TEXT_MM = 1.6;

export const sizeKey = (product, size, shape) =>
  product === 'sticker' ? `sticker-${shape}-${size}` : product === 'bagtag' ? 'bagtag-card' : `keychain-${size}`;

// "sticker-square-2.5" -> { product, shape, size }. Old tags only have "small" / "large".
export function parseSize(key = '') {
  if (key === 'small') return parseSize('sticker-square-2');
  if (key === 'large') return parseSize('sticker-square-3');
  const [product, a, b] = key.split('-');
  if (product === 'sticker') return { product, shape: a, size: Number(b) };
  if (product === 'bagtag') return { product, shape: 'card', size: 'card' };
  if (product === 'keychain') return { product, shape: 'disc', size: Number(a) };
  return parseSize('sticker-square-2');
}

export function sizeLabel(key) {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return 'PVC Bag Tag · ATM card size';
  if (product === 'keychain') return `Keychain · ${size} cm disc`;
  return `${PRODUCTS.sticker.shapes[shape]} sticker · ${size} x ${size} cm QR`;
}

export const shortSizeLabel = (key) => {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return 'Bag tag';
  if (product === 'keychain') return `Keychain ${size} cm`;
  return `${shape === 'circle' ? 'Round' : 'Square'} ${size} cm`;
};

// The printable face of a product: its cut outline and where the QR naturally sits.
// Sticker sizes are QR grid sizes, so the cut outline adds the quiet zone, the URL line and a small margin.
export function faceGeometry(key) {
  const { product, shape, size } = parseSize(key);
  if (product === 'bagtag') return { product, shape: 'card', w: CARD.w, h: CARD.h, radius: CARD.radius, slot: CARD.slot };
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

// Which artwork elements each face may carry. Required ones can't be hidden.
export const FACE_RULES = {
  sticker: { front: { required: ['qr', 'url'], optional: ['brand', 'scan', 'deco'] } },
  bagtag: {
    front: { required: ['brand'], optional: ['alert', 'graphic', 'deco'] },
    back: { required: ['qr', 'url'], optional: ['brand', 'scan', 'alert', 'graphic', 'deco'] },
  },
  keychain: { front: { required: ['brand'], optional: ['graphic', 'deco'] }, back: { required: ['qr', 'url'], optional: ['brand', 'scan', 'deco'] } },
};

export const ELEMENT_LABELS = {
  qr: 'QR code', url: 'Short URL', brand: 'REUNIVO logo', scan: 'Scan instruction', alert: 'Alert message', graphic: 'Graphic', deco: 'Decorative shapes',
};
export const SCAN_TEXT = 'SCAN ME IF FOUND';

// Phase 1 item categories. "Other" is #20, the brief left that slot blank.
export const ITEM_CATEGORIES = {
  'Mobile phones': '📱', Earbuds: '🎧', Laptops: '💻', 'Chargers and adapters': '🔌', 'Power banks': '🔋',
  'Water bottles': '🧴', Backpacks: '🎒', Wallets: '👛', Keys: '🔑', Suitcases: '🧳', 'Lunch boxes': '🍱',
  Headphones: '🎧', Tablets: '📲', 'Travel pouches': '👝', Cameras: '📷', Diary: '📔', 'Side Bag': '👜',
  Purse: '👛', 'Stationery Pouch': '✏️', Other: '📦',
};

// Items saved before the new list still show an icon.
export const OLD_CATEGORY_ICONS = { Wallet: '👛', Bag: '🎒', Phone: '📱', Laptop: '💻', Luggage: '🧳', Pet: '🐶' };
export const categoryIcon = (name) => ITEM_CATEGORIES[name] ?? OLD_CATEGORY_ICONS[name] ?? '📦';

export const ASSIGN_CONTEXTS = { admin_test: 'Admin Test', end_user: 'End User' };

export const STATUS_LABELS = { inactive: 'Inactive', unassigned: 'Ready', active: 'In use' };

// Saved artwork layouts are per product (and per sticker shape), shared by every size of it.
export const designKey = (key) => {
  const { product, shape } = parseSize(key);
  return product === 'sticker' ? `sticker-${shape}` : product;
};
