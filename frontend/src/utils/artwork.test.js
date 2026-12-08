import { describe, expect, it } from 'vitest';
import { autoArrange, checkFace, mirrorForBack, resolveElements, toSaved } from './artwork';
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
  it('default layouts fit, with the short code directly under the QR', () => {
    for (const key of ['sticker-square-3', 'sticker-circle-2', 'bagtag-card', 'keychain-3']) {
      const face = key.startsWith('sticker') ? 'front' : 'back';
      const els = resolveElements(key, face);
      expect(checkFace(key, face, els)).toEqual([]);
      expect(els.url.y).toBeGreaterThan(els.qr.y + els.qr.s / 2);
      expect(els.url.x).toBeCloseTo(els.qr.x);
    }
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
