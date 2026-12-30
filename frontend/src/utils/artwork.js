import i18n from '../i18n';
import { printedLinkLength } from './qr';
import { CARD, MIN_QR_MM, MIN_TEXT_MM, ELEMENT_LABELS, REQUIRED_ELEMENTS, faceGeometry, parseSize, scanText } from '../constants/products';

// Artwork maths shared by Design Studio, previews and Print Setup. Everything is in millimetres.
// An element is { x, y, s, on }: its centre (x, y), its size s (QR side or font size) and whether it shows.

const SAFE = 0.8; // keep artwork this far inside the cut line

// ---- Decorative shapes (the brand-colour corner waves, or arcs on a disc) --------------------------------------
// Always printed. The admin can resize them, show all four corners or two opposite ones, and rotate the colours.
// deco = { x, y, s, on, style: 'corners' | 'diagonal', turn: 0-3 }; s is the corner size (or the arc thickness on a disc).
export const DECO_STYLES = ['corners', 'diagonal'];
// mm kept between the shapes and the QR (on a disc the rim arcs sit close to the QR corners by design).
const decoClearance = (g) => (g.shape === 'circle' ? 0.25 : 1);
/** The default size: a corner wave 30% of the face's short side, or a rim arc 7.5% of the disc. */
export const defaultDecoSize = (g) => (g.shape === 'circle' ? g.w * 0.075 : Math.min(g.w, g.h) * 0.3);
const deco = (g) => ({ x: g.w / 2, y: g.h / 2, s: defaultDecoSize(g), on: true, style: 'corners', turn: 0 });
/** Which corners have a shape, clockwise from top-left (0 TL, 1 TR, 2 BR, 3 BL). */
export const decoCorners = (style) => (style === 'diagonal' ? [0, 2] : [0, 1, 2, 3]);

// A corner wave of size a covers the dented shape (0,0) (a,0) (0.4a,0.42a) (0,a), measured from its corner.
const inTriangle = ([px, py], [ax, ay], [bx, by], [cx, cy]) => {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const inWave = (pt, a) => inTriangle(pt, [0, 0], [a, 0], [0.4 * a, 0.42 * a]) || inTriangle(pt, [0, 0], [0.4 * a, 0.42 * a], [0, a]);

/** True when the decorative shapes (size s) reach into box b (a QR box grown by the clearance). */
function decoHits(g, d, s, b) {
  if (g.shape === 'circle') {
    const c = g.w / 2;
    const far = Math.max(...[[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([x, y]) => Math.hypot(x - c, y - c)));
    return far > c - s;
  }
  // The QR corner nearest each face corner, in that corner's own coordinates.
  const nearest = [[b.x0, b.y0], [g.w - b.x1, b.y0], [g.w - b.x1, g.h - b.y1], [b.x0, g.h - b.y1]];
  return decoCorners(d.style).some((i) => nearest[i][0] < s && nearest[i][1] < s && inWave(nearest[i], s));
}

/** The largest decorative size (up to the default) that keeps clear of the QR. */
function fitDecoSize(g, d, qrBox) {
  const most = defaultDecoSize(g);
  if (!qrBox || !decoHits(g, d, most, qrBox)) return most;
  let lo = 0;
  let hi = most;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (decoHits(g, d, mid, qrBox)) hi = mid; else lo = mid; }
  return lo;
}
const grown = (b, by) => ({ x0: b.x0 - by, y0: b.y0 - by, x1: b.x1 + by, y1: b.y1 + by });
const qrBoxOf = (qr) => ({ x0: qr.x - qr.s / 2, y0: qr.y - qr.s / 2, x1: qr.x + qr.s / 2, y1: qr.y + qr.s / 2 });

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
    deco: deco({ w, h, shape: circle ? 'circle' : 'rounded' }),
    brand: { x: cx, y: circle ? cy - qr / 2 - room * 0.42 : room * 0.5, s: brandS, on: true },
    scan: { x: circle ? cx - qr / 2 - room * 0.36 : sideRoom / 2, y: cy, s: scanS, on: true },
    qr: { x: cx, y: cy, s: qr, on: true },
    url: { x: cx, y: circle ? cy + qr / 2 + room * 0.42 : h - room * 0.5, s: urlS, on: true },
  };
}

// Where each element sits by default on a face of this exact size.
function defaultElements(key, face) {
  const g = faceGeometry(key);
  const { product } = parseSize(key);
  const { w, h } = g;
  if (product === 'sticker') return qrFace(w, h, g.qr, g.shape === 'circle');
  if (product === 'bagtag') {
    const slotBottom = CARD.slot.top + CARD.slot.h;
    if (face === 'front') {
      return {
        deco: deco(g),
        brand: { x: w / 2, y: h * 0.42, s: 7, on: true },
        alert: { x: w / 2, y: h * 0.74, s: 2.8, on: true },
        graphic: { x: w / 2, y: h * 0.88, s: 7, on: false },
      };
    }
    const qr = 36;
    const qrY = slotBottom + 14 + qr / 2;
    return {
      deco: deco(g),
      brand: { x: w / 2, y: slotBottom + 7, s: 4.5, on: true },
      scan: { x: (w - qr) / 4, y: qrY, s: 2.2, on: false },
      qr: { x: w / 2, y: qrY, s: qr, on: true },
      url: { x: w / 2, y: qrY + qr / 2 + 4.2, s: 3.4, on: true },
      alert: { x: w / 2, y: qrY + qr / 2 + 11, s: 2.4, on: false },
      graphic: { x: w / 2, y: qrY + qr / 2 + 20, s: 8, on: false },
    };
  }
  // Keychain disc: the QR, short code and text all stay inside the circle.
  const r = w / 2;
  if (face === 'front') {
    return {
      deco: deco(g),
      brand: { x: r, y: r, s: w * 0.13, on: true },
    };
  }
  return qrFace(w, h, w / 1.75, true);
}

// Defaults for this size, with the admin's saved layout (fractions of the face) on top.
// Only elements in the defaults exist: anything else in an old saved layout is ignored. The Lost & Found graphic is
// only offered on the bag tag (stickers and keychain discs are too small for it).
export function resolveElements(key, face, saved = {}) {
  const { w, h } = faceGeometry(key);
  const base = defaultElements(key, face);
  const required = REQUIRED_ELEMENTS[parseSize(key).product][face];
  const out = {};
  for (const [id, el] of Object.entries(base)) {
    const o = saved[id];
    // Layouts saved before the shapes had a size kept s = 0: they get the default size.
    out[id] = o ? { ...el, x: o.x * w, y: o.y * h, s: o.s ? o.s * w : el.s, on: o.on ?? el.on } : { ...el };
    if (o?.style && DECO_STYLES.includes(o.style)) out[id].style = o.style;
    if (Number.isInteger(o?.turn)) out[id].turn = ((o.turn % 4) + 4) % 4;
    if (Array.isArray(o?.colors)) out[id].colors = o.colors;
    if (o?.text) out[id].text = o.text;
    if (o?.color) out[id].color = o.color;
    if (o?.fontFamily) out[id].fontFamily = o.fontFamily;
    if (required.includes(id)) out[id].on = true;
  }
  return out;
}

// The opposite of resolveElements: mm -> fractions, so one saved layout fits every size of the product.
export function toSaved(key, elements) {
  const { w, h } = faceGeometry(key);
  return Object.fromEntries(Object.entries(elements).map(([id, e]) => [id, {
    x: e.x / w, y: e.y / h, s: e.s / w, on: e.on, ...(e.style && { style: e.style }), ...(e.turn != null && { turn: e.turn }),
    ...(e.colors && { colors: e.colors }), ...(e.text && { text: e.text }), ...(e.color && { color: e.color }),
    ...(e.fontFamily && { fontFamily: e.fontFamily }),
  }]));
}

/**
 * Lays the face out around its QR, wherever the admin put it and however big it is: the logo centred in the room
 * above, the short code in the room below, "SCAN ME IF FOUND" in the side rooms, and the decorative shapes as large
 * as they can be without touching the QR. Sizes follow the same rules as the default layout, so an untouched face
 * stays as it is. Faces without a QR, and the bag tag (whose QR side has its own layout), only get the shapes fitted.
 */
export function arrangeAroundQr(key, face, elements) {
  const g = faceGeometry(key);
  const out = { ...elements };
  const qr = elements.qr;
  if (qr && (g.product === 'sticker' || g.product === 'keychain')) {
    const circle = g.shape === 'circle';
    const b = qrBoxOf(qr);
    const top = b.y0;
    const bottom = g.h - b.y1;
    const side = Math.min(b.x0, g.w - b.x1);
    const k = circle ? 0.42 : 0.5; // on a disc the text sits closer to the QR, where the disc is wide enough
    if (out.brand) out.brand = { ...out.brand, x: qr.x, y: b.y0 - top * k, s: Math.max(MIN_TEXT_MM, Math.min(qr.s * 0.15, top * 0.5)) };
    if (out.url) out.url = { ...out.url, x: qr.x, y: b.y1 + bottom * k, s: Math.max(MIN_TEXT_MM, Math.min(qr.s * 0.12, bottom * 0.42)) };
    if (out.scan) out.scan = { ...out.scan, x: circle ? side * 0.64 : side / 2, y: qr.y, s: Math.max(1.1, Math.min(qr.s * 0.075, side * 0.42)) };
  }
  if (out.deco) out.deco = { ...out.deco, s: fitDecoSize(g, out.deco, qr?.on ? grown(qrBoxOf(qr), decoClearance(g)) : null) };
  return out;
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

// The text under the QR (x.gd/k7m2qx, or RV-K7M2QXP until the short link exists) is at most 11 characters. Its font is
// the element's size, made smaller only as far as needed for the whole text (its width and its height) to stay inside
// the cut line, or inside the printable disc on round tags. ctx: { w, h, shape }.
const URL_CHAR_W = 0.62; // width of one Courier New character, with its letter spacing, per mm of font size
const URL_SIDE_GAP = 0.4; // a little more room at the ends of the line than SAFE alone
export function urlFontSize(el, ctx) {
  const wide = URL_CHAR_W * printedLinkLength();
  const fits = (fs) => {
    const hw = (fs * wide) / 2 + URL_SIDE_GAP;
    const hh = fs * 0.55; // half of elementBox's height
    if (ctx.shape === 'circle') {
      return Math.hypot(Math.abs(el.x - ctx.w / 2) + hw, Math.abs(el.y - ctx.h / 2) + hh) <= ctx.w / 2 - SAFE;
    }
    return el.x - hw >= SAFE && el.x + hw <= ctx.w - SAFE && el.y - hh >= SAFE && el.y + hh <= ctx.h - SAFE;
  };
  if (fits(el.s)) return el.s;
  let lo = 0;
  let hi = el.s;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid; else hi = mid;
  }
  return lo;
}

// The rectangle an element covers, for selection outlines and fit checks. Decorative shapes have none.
// For "scan" this is the left-hand text; the right-hand one mirrors it.
export function elementBox(id, el, ctx) {
  if (id === 'deco') return null;
  let bw = el.s;
  let bh = el.s;
  if (id === 'url') { const fs = urlFontSize(el, ctx); bw = fs * URL_CHAR_W * printedLinkLength(); bh = fs * 1.1; }
  if (id === 'scan') { bw = el.s * 1.15; bh = el.s * 0.64 * scanText().length; }
  if (id === 'brand') {
    bw = el.s * 4.2;
    bh = ctx.withMark ? el.s * 3.8 : el.s * 1.2;
  }
  // The Lost & Found graphic (emoji or uploaded image) fills a square of side s.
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
  const ctx = { w: g.w, h: g.h, shape: g.shape, alertMessage, withMark: isBrandFace(elements) };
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
  if (elements.deco?.on && elements.qr?.on && decoHits(g, elements.deco, elements.deco.s, qrBoxOf(elements.qr))) add('decoOverQr');
  if (elements.qr?.on && elements.qr.s < MIN_QR_MM) add('qrSmall', { size: elements.qr.s.toFixed(1), min: MIN_QR_MM });
  const urlSize = elements.url?.on ? urlFontSize(elements.url, ctx) : Infinity; // smaller than set when the URL needs it
  if (urlSize < MIN_TEXT_MM) add('urlSmall', { size: urlSize.toFixed(1), min: MIN_TEXT_MM });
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
