import i18n from '../i18n';
import { CARD, MIN_QR_MM, MIN_TEXT_MM, ELEMENT_LABELS, REQUIRED_ELEMENTS, faceGeometry, parseSize, scanText } from '../constants/products';

// Artwork maths shared by Design Studio, previews and Print Setup. Everything is in millimetres.
// An element is { x, y, s, on }: its centre (x, y), its size s (QR side or font size) and whether it shows.

const SAFE = 0.8; // keep artwork this far inside the cut line

// The QR face layout from the brand reference: logo on top, "SCAN ME IF FOUND" down both sides, QR in the middle
// and the short code directly below it.
function qrFace(w, h, qr, circle) {
  const cx = w / 2;
  const cy = h / 2;
  const room = circle ? (w - qr) / 2 : (h - qr) / 2;
  const sideRoom = (w - qr) / 2;
  const brandS = Math.max(MIN_TEXT_MM, Math.min(qr * 0.15, room * 0.5));
  const urlS = Math.max(MIN_TEXT_MM, Math.min(qr * 0.12, room * 0.42));
  const scanS = Math.max(1.1, Math.min(qr * 0.075, sideRoom * 0.42));
  return {
    deco: { x: cx, y: cy, s: 0, on: true },
    brand: { x: cx, y: circle ? cy - qr / 2 - room * 0.42 : room * 0.5, s: brandS, on: true },
    scan: { x: circle ? cx - qr / 2 - room * 0.36 : sideRoom / 2, y: cy, s: scanS, on: true },
    qr: { x: cx, y: cy, s: qr, on: true },
    url: { x: cx, y: circle ? cy + qr / 2 + room * 0.42 : h - room * 0.5, s: urlS, on: true },
  };
}

// Where each element sits by default on a face of this exact size.
export function defaultElements(key, face) {
  const g = faceGeometry(key);
  const { product } = parseSize(key);
  const { w, h } = g;
  if (product === 'sticker') return qrFace(w, h, g.qr, g.shape === 'circle');
  if (product === 'bagtag') {
    const slotBottom = CARD.slot.top + CARD.slot.h;
    if (face === 'front') {
      return {
        deco: { x: w / 2, y: h / 2, s: 0, on: true },
        brand: { x: w / 2, y: h * 0.42, s: 7, on: true },
        alert: { x: w / 2, y: h * 0.74, s: 2.8, on: true },
      };
    }
    const qr = 36;
    const qrY = slotBottom + 14 + qr / 2;
    return {
      deco: { x: w / 2, y: h / 2, s: 0, on: true },
      brand: { x: w / 2, y: slotBottom + 7, s: 4.5, on: true },
      scan: { x: (w - qr) / 4, y: qrY, s: 2.2, on: false },
      qr: { x: w / 2, y: qrY, s: qr, on: true },
      url: { x: w / 2, y: qrY + qr / 2 + 4.2, s: 3.4, on: true },
      alert: { x: w / 2, y: qrY + qr / 2 + 11, s: 2.4, on: false },
    };
  }
  // Keychain disc: the QR, short code and text all stay inside the circle.
  const r = w / 2;
  if (face === 'front') {
    return {
      deco: { x: r, y: r, s: 0, on: true },
      brand: { x: r, y: r, s: w * 0.13, on: true },
    };
  }
  return qrFace(w, h, w / 1.75, true);
}

// Defaults for this size, with the admin's saved layout (fractions of the face) on top.
// Only elements in the defaults exist: anything else in an old saved layout (e.g. the removed graphic) is ignored.
export function resolveElements(key, face, saved = {}) {
  const { w, h } = faceGeometry(key);
  const base = defaultElements(key, face);
  const required = REQUIRED_ELEMENTS[parseSize(key).product][face];
  const out = {};
  for (const [id, el] of Object.entries(base)) {
    const o = saved[id];
    out[id] = o ? { x: o.x * w, y: o.y * h, s: o.s * w, on: o.on ?? el.on } : { ...el };
    if (required.includes(id)) out[id].on = true;
  }
  return out;
}

// The opposite of resolveElements: mm -> fractions, so one saved layout fits every size of the product.
export function toSaved(key, elements) {
  const { w, h } = faceGeometry(key);
  return Object.fromEntries(Object.entries(elements).map(([id, e]) => [id, { x: e.x / w, y: e.y / h, s: e.s / w, on: e.on }]));
}

// Splits a message into lines that fit `width` at font size `size`.
export function wrapText(text = '', size, width) {
  const perLine = Math.max(6, Math.floor(width / (size * 0.52)));
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if ((line + ' ' + word).trim().length > perLine && line) { lines.push(line); line = word; } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

// The rectangle an element covers, for selection outlines and fit checks. Decorative shapes have none.
// For "scan" this is the left-hand text; the right-hand one mirrors it.
export function elementBox(id, el, ctx) {
  if (id === 'deco') return null;
  let bw = el.s;
  let bh = el.s;
  if (id === 'url') { bw = el.s * 0.62 * 10; bh = el.s * 1.1; }
  if (id === 'scan') { bw = el.s * 1.15; bh = el.s * 0.64 * scanText().length; }
  if (id === 'brand') {
    bw = el.s * 4.2;
    bh = ctx.withMark ? el.s * 3.8 : el.s * 1.2;
  }
  if (id === 'alert') {
    const width = ctx.w * 0.84;
    bw = width;
    bh = wrapText(ctx.alertMessage, el.s, width).length * el.s * 1.25;
  }
  return { x0: el.x - bw / 2, y0: el.y - bh / 2, x1: el.x + bw / 2, y1: el.y + bh / 2 };
}

// The face shows the big logo (mark and name) when it has no QR on it.
export const isBrandFace = (elements) => !('qr' in elements);

// Whether two boxes overlap.
const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// Problems with a face: content outside the cut, over the tag opening, overlapping, or too small to scan or read.
// Each is { code, text }: the code (a key of studio.artwork, e.g. "qrSmall") lets callers pick problems in any
// language; the text is the translated message. Repeated messages are listed once.
export function faceProblems(key, face, elements, alertMessage = '') {
  const g = faceGeometry(key);
  const ctx = { w: g.w, h: g.h, alertMessage, withMark: isBrandFace(elements) };
  const problems = [];
  const add = (code, values) => problems.push({ code, text: i18n.t(`studio.artwork.${code}`, values) });
  const shown = Object.entries(elements).filter(([id, e]) => e.on && id !== 'deco');
  const boxes = shown.flatMap(([id, e]) => {
    const b = elementBox(id, e, ctx);
    return id === 'scan' ? [[id, b], [id, { ...b, x0: g.w - b.x1, x1: g.w - b.x0 }]] : [[id, b]];
  });

  for (const [id, b] of boxes) {
    const label = ELEMENT_LABELS[id];
    if (g.shape === 'circle') {
      const r = g.w / 2 - SAFE;
      const far = Math.max(...[[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([x, y]) => Math.hypot(x - g.w / 2, y - g.h / 2)));
      if (far > r + 0.01) add('outsideDisc', { label });
    } else if (b.x0 < SAFE - 0.01 || b.y0 < SAFE - 0.01 || b.x1 > g.w - SAFE + 0.01 || b.y1 > g.h - SAFE + 0.01) {
      add('pastCut', { label });
    }
    if (g.slot) {
      const slot = { x0: (g.w - g.slot.w) / 2 - 1, x1: (g.w + g.slot.w) / 2 + 1, y0: g.slot.top - 1, y1: g.slot.top + g.slot.h + 1 };
      if (overlaps(b, slot)) add('coversOpening', { label });
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i][0] !== boxes[j][0] && overlaps(boxes[i][1], boxes[j][1])) add('overlap', { a: ELEMENT_LABELS[boxes[i][0]], b: ELEMENT_LABELS[boxes[j][0]] });
    }
  }
  if (elements.qr?.on && elements.qr.s < MIN_QR_MM) add('qrSmall', { size: elements.qr.s.toFixed(1), min: MIN_QR_MM });
  if (elements.url?.on && elements.url.s < MIN_TEXT_MM) add('urlSmall', { size: elements.url.s.toFixed(1), min: MIN_TEXT_MM });
  return problems.filter((p, i) => problems.findIndex((q) => q.text === p.text) === i);
}

// The same problems as plain messages, for showing them all.
export const checkFace = (...args) => faceProblems(...args).map((p) => p.text);

// Places items on sheets, row by row, tallest first. Each item is { id, w, h }.
// Returns { pages: [[{ id, x, y, w, h }]], tooBig: [ids] }. Positions are the cut outline; bleed is extra room around it.
export function autoArrange(items, { w: sheetW, h: sheetH }, { margin, gap, bleed = 0 }) {
  const areaW = sheetW - margin * 2;
  const areaH = sheetH - margin * 2;
  const pages = [];
  const tooBig = [];
  let page = null;
  let x = 0;
  let y = 0;
  let rowH = 0;
  const sorted = items.map((it, i) => ({ ...it, i })).sort((a, b) => b.h - a.h || a.i - b.i);
  for (const it of sorted) {
    const iw = it.w + bleed * 2;
    const ih = it.h + bleed * 2;
    if (iw > areaW || ih > areaH) { tooBig.push(it.id); continue; }
    if (!page) { page = []; pages.push(page); x = 0; y = 0; rowH = 0; }
    if (x > 0 && x + iw > areaW) { x = 0; y += rowH + gap; rowH = 0; }
    if (y + ih > areaH) { page = []; pages.push(page); x = 0; y = 0; rowH = 0; }
    page.push({ id: it.id, x: margin + x + bleed, y: margin + y + bleed, w: it.w, h: it.h });
    x += iw + gap;
    rowH = Math.max(rowH, ih);
  }
  return { pages, tooBig };
}

// The back of a duplex sheet, flipped on the long edge so each back lands behind its front.
export const mirrorForBack = (page, sheetW) => page.map((p) => ({ ...p, x: sheetW - p.x - p.w }));
