import { describe, expect, it } from 'vitest';
import { arrangeAroundQr, autoArrange, checkFace, defaultDecoSize, elementBox, faceProblems, mirrorForBack, resolveElements, toSaved, urlFontSize } from './artwork';
import { faceGeometry, parseSize, sizeKey } from '../constants/products';

describe('product sizes', () => {
  it('reads size keys, including tags made before sizes existed', () => {
    expect(parseSize('sticker-circle-2.5')).toEqual({ product: 'sticker', shape: 'circle', size: 2.5 });
    expect(parseSize('keychain-4')).toMatchObject({ product: 'keychain', size: 4 });
    expect(parseSize('small')).toMatchObject({ product: 'sticker', size: 2 });
    expect(sizeKey('bagtag', 'card')).toBe('bagtag-card');
  });

  it('uses the ID-1 card size for bag tags and the disc diameter for keychains', () => {
    expect(faceGeometry('bagtag-card')).toMatchObject({ w: 53.98, h: 85.6 });
    expect(faceGeometry('keychain-3')).toMatchObject({ shape: 'circle', w: 30, h: 30 });
    const sticker = faceGeometry('sticker-square-2');
    expect(sticker.w).toBeGreaterThan(20); // QR grid plus quiet zone and margin
    expect(sticker.h).toBeGreaterThan(sticker.w); // room for the short code under the QR
  });
});

describe('face checks', () => {
  it('default layouts fit, with the short URL directly under the QR', () => {
    for (const key of ['sticker-square-3', 'sticker-circle-2', 'bagtag-card', 'keychain-3']) {
      const face = key.startsWith('sticker') ? 'front' : 'back';
      const els = resolveElements(key, face);
      // On small round tags the URL is smaller than ideal (the admin sets its size); everything else must be clean.
      expect(faceProblems(key, face, els).filter((p) => p.code !== 'urlSmall')).toEqual([]);
      expect(els.url.y).toBeGreaterThan(els.qr.y + els.qr.s / 2);
      expect(els.url.x).toBeCloseTo(els.qr.x);
    }
  });

  it('always prints the whole short URL inside the face, at the admin\'s size or smaller only when it must be', () => {
    for (const key of ['sticker-square-1', 'sticker-square-3', 'sticker-circle-1', 'sticker-circle-3', 'bagtag-card', 'keychain-2', 'keychain-4']) {
      const g = faceGeometry(key);
      const face = key.startsWith('sticker') ? 'front' : 'back';
      const { url } = resolveElements(key, face);
      const ctx = { w: g.w, h: g.h, shape: g.shape };
      const size = urlFontSize(url, ctx);
      expect(size).toBeGreaterThan(0);
      expect(size).toBeLessThanOrEqual(url.s);
      // (The tiniest tags have other elements past the cut by default; the URL itself never is.)
      expect(checkFace(key, face, resolveElements(key, face)).join(' ')).not.toMatch(/Short URL goes/);
      const b = elementBox('url', url, ctx);
      expect(b.x0).toBeGreaterThanOrEqual(0);
      expect(b.x1).toBeLessThanOrEqual(g.w);
    }
    // Plenty of room: the admin's size is used as is. A size too big for the face is reduced so the URL still fits.
    const card = faceGeometry('bagtag-card');
    const ctx = { w: card.w, h: card.h, shape: card.shape };
    expect(urlFontSize({ x: card.w / 2, y: 40, s: 2 }, ctx)).toBe(2);
    expect(urlFontSize({ x: card.w / 2, y: 40, s: 20 }, ctx)).toBeLessThan(20);
    // The readability warning reports the size actually printed (the tiny round sticker must shrink the text).
    const tiny = faceGeometry('sticker-circle-1');
    const small = resolveElements('sticker-circle-1', 'front');
    const printed = urlFontSize(small.url, { w: tiny.w, h: tiny.h, shape: tiny.shape });
    expect(printed).toBeLessThan(small.url.s);
    expect(checkFace('sticker-circle-1', 'front', small).join(' ')).toMatch(new RegExp(`${printed.toFixed(1)} mm`));
    // At most 11 characters: on a 3 cm keychain the short URL stays readable, with no warning.
    const keychain = resolveElements('keychain-3', 'back');
    expect(urlFontSize(keychain.url, { w: 30, h: 30, shape: 'circle' })).toBeGreaterThanOrEqual(1.6);
    expect(checkFace('keychain-3', 'back', keychain).join(' ')).not.toMatch(/Short URL/);
  });

  it('flags a QR too small to scan, and content outside the disc or over the tag opening', () => {
    expect(checkFace('keychain-1', 'back', resolveElements('keychain-1', 'back')).join(' ')).toMatch(/may not scan reliably/);
    const moved = resolveElements('keychain-3', 'back');
    moved.qr.x = 2;
    expect(checkFace('keychain-3', 'back', moved).join(' ')).toMatch(/outside the printable disc/);
    const tag = resolveElements('bagtag-card', 'back');
    tag.qr.y = 10;
    expect(checkFace('bagtag-card', 'back', tag).join(' ')).toMatch(/covers the tag opening/);
  });

  it('saves layouts as fractions, so one layout fits every size', () => {
    const small = resolveElements('keychain-2', 'back');
    const saved = toSaved('keychain-2', small);
    const big = resolveElements('keychain-4', 'back', saved);
    expect(big.qr.s).toBeCloseTo(small.qr.s * 2);
  });
});

describe('arranging around the QR, and the decorative shapes', () => {
  const qrFaces = [['sticker-square-4', 'front'], ['sticker-circle-2.5', 'front'], ['keychain-3', 'back']];

  it('leaves an untouched default layout as it is', () => {
    for (const [key, face] of qrFaces) {
      const els = resolveElements(key, face);
      const arranged = arrangeAroundQr(key, face, els);
      for (const id of Object.keys(els)) {
        for (const k of ['x', 'y', 's']) expect(arranged[id][k]).toBeCloseTo(els[id][k], 5);
      }
    }
  });

  it('a bigger QR moved up (the 4 cm square in the report) overlaps the logo until it is arranged', () => {
    const key = 'sticker-square-4';
    const els = resolveElements(key, 'front');
    els.qr = { ...els.qr, s: 44, y: 30 };
    expect(faceProblems(key, 'front', els).map((p) => p.code)).toContain('overlap');

    const fixed = arrangeAroundQr(key, 'front', els);
    expect(checkFace(key, 'front', fixed)).toEqual([]);
    expect(fixed.brand.y).toBeLessThan(fixed.qr.y - fixed.qr.s / 2); // logo above the QR
    expect(fixed.url.y).toBeGreaterThan(fixed.qr.y + fixed.qr.s / 2); // code below it
    expect(fixed.deco.s).toBeLessThan(defaultDecoSize({ w: 62.4, h: 64.8, shape: 'rounded' })); // shapes made smaller
    expect(fixed.qr).toEqual(els.qr); // the QR itself is never changed
  });

  it('warns when the shapes are made big enough to run into the QR', () => {
    const els = resolveElements('sticker-square-3', 'front');
    els.deco = { ...els.deco, s: 25 };
    expect(faceProblems('sticker-square-3', 'front', els).map((p) => p.code)).toContain('decoOverQr');
    expect(checkFace('sticker-square-3', 'front', arrangeAroundQr('sticker-square-3', 'front', els))).toEqual([]);
  });

  it('keeps the shapes required, and saves their layout and colour order', () => {
    const els = resolveElements('sticker-square-3', 'front', { deco: { x: 0.5, y: 0.5, s: 0, on: false, style: 'diagonal', turn: 6 } });
    expect(els.deco.on).toBe(true); // can't be hidden
    expect(els.deco.s).toBeCloseTo(defaultDecoSize({ w: 46.8, h: 48.6, shape: 'rounded' })); // an old layout's s = 0 gets the default
    expect(els.deco).toMatchObject({ style: 'diagonal', turn: 2 });
    const again = resolveElements('sticker-square-4', 'front', toSaved('sticker-square-3', els));
    expect(again.deco).toMatchObject({ style: 'diagonal', turn: 2 });
  });
});

describe('autoArrange', () => {
  const sheet = { w: 100, h: 70 }; // printable area 80 x 50 with 10 mm margins
  it('keeps margins and gaps, and starts a new row or sheet when needed', () => {
    const items = Array.from({ length: 7 }, (_, i) => ({ id: `t${i}`, w: 20, h: 20 }));
    const { pages, tooBig } = autoArrange(items, sheet, { margin: 10, gap: 5 });
    expect(tooBig).toEqual([]);
    expect(pages[0][0]).toMatchObject({ x: 10, y: 10 });
    expect(pages[0][1]).toMatchObject({ x: 35, y: 10 }); // 10 margin + 20 item + 5 gap
    expect(pages[0][3]).toMatchObject({ x: 10, y: 35 }); // fourth item wraps to the next row
    expect(pages[0]).toHaveLength(6); // two rows of three
    expect(pages).toHaveLength(2); // a third row would cross the bottom margin, so it starts sheet 2
  });

  it('reports items larger than the printable area', () => {
    const { pages, tooBig } = autoArrange([{ id: 'big', w: 90, h: 20 }], sheet, { margin: 10, gap: 5 });
    expect(tooBig).toEqual(['big']);
    expect(pages).toEqual([]);
  });

  it('mirrors the back of a duplex sheet on the long edge', () => {
    expect(mirrorForBack([{ id: 'a', x: 10, y: 5, w: 20, h: 20 }], 100)).toEqual([{ id: 'a', x: 70, y: 5, w: 20, h: 20 }]);
  });
});
