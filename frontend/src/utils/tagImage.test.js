import { describe, expect, it, vi } from 'vitest';
import '../i18n';
import { imageFaces, tagArtSvg, tagImageSize } from './tagImage';

const tag = (size) => ({ code: 'RV-000000008', shortCode: 'W55Q55G', shortUrl: 'x.gd/8tzffw', size, status: 'inactive' });

describe('PNG / JPEG with the tag design', () => {
  it('is the tag at its real size at 300 DPI, one image per face', () => {
    const card = tagImageSize('bagtag-card'); // 53.98 × 85.6 mm
    expect(card.w).toBe(Math.round((53.98 / 25.4) * 300));
    expect(card.h).toBe(Math.round((85.6 / 25.4) * 300));
    expect(imageFaces(tag('sticker-square-2'))).toEqual(['front']);
    expect(imageFaces(tag('bagtag-card'))).toEqual(['front', 'back']);
  });

  it('draws the whole design, not just the QR: logo, "scan me", QR and the short URL, without the cut line', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); // logo font unavailable: system font
    const svg = await tagArtSvg(tag('sticker-square-2.5'), 'front', { design: {}, lostFound: {} });
    const { w, h } = tagImageSize('sticker-square-2.5');
    expect(svg).toMatch(new RegExp(`^<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`));
    expect(svg).toContain('x.gd/8tzffw');
    expect(svg).toMatch(/SCAN ME IF FOUND/i);
    expect(svg).toContain('reunivo');
    expect(svg).toMatch(/<path|<rect/); // the QR modules and the design shapes
    expect(svg).not.toContain('stroke-dasharray="1 0.8"'); // no dashed cut line in the image
    vi.unstubAllGlobals();
  });
});
