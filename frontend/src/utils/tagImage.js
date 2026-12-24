import { createElement } from 'react';
import TagArt from '../components/studio/TagArt';
import { designKey, faceGeometry, facesOf } from '../constants/products';
import i18n from '../i18n';
import { IMAGE_DPI, loadImage, withDpi } from './qrImage';

// The tag's full artwork (design, logo, "scan me", Lost & Found graphic and message, QR and short URL) as an image
// file, exactly as on the PDF sheets but one file per face: at the tag's real size, 300 DPI.
// PNG keeps everything outside the tag's shape transparent (round stickers stay round); JPEG fills it white.

const MM_PER_INCH = 25.4;

// Pixel size of one face at IMAGE_DPI, e.g. a 2.5 cm square sticker (25 mm + bleed) -> about 300 px.
export function tagImageSize(sizeKey) {
  const g = faceGeometry(sizeKey);
  return { w: Math.round((g.w / MM_PER_INCH) * IMAGE_DPI), h: Math.round((g.h / MM_PER_INCH) * IMAGE_DPI), mmW: g.w, mmH: g.h };
}

// The faces a tag has (stickers: front; bag tags and keychains: front and back).
export const imageFaces = (tag) => facesOf(tag.size);

// An image drawn from SVG can't use the page's web fonts, so the logo's font (Bricolage Grotesque) is put inside
// the SVG. Only the letters of the logo are fetched (Google Fonts "text=" subset, a few kB), once per session.
// If that fails (offline), the logo falls back to the system font; everything else uses system fonts anyway.
let brandFontCss;
async function brandFontStyle() {
  if (brandFontCss !== undefined) return brandFontCss;
  try {
    const text = encodeURIComponent(i18n.t('studio.brand'));
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&text=${text}`)).text();
    const url = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) throw new Error('no font');
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    brandFontCss = `@font-face{font-family:'Bricolage Grotesque';font-weight:800;src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');}`;
  } catch {
    brandFontCss = '';
  }
  return brandFontCss;
}

let renderToStaticMarkup;
// The face's SVG markup, standalone (with its pixel size and the logo font), ready to draw on a canvas.
export async function tagArtSvg(tag, face, { design = {}, lostFound = {} } = {}) {
  renderToStaticMarkup ??= (await import('react-dom/server')).renderToStaticMarkup;
  const { w, h } = tagImageSize(tag.size);
  const markup = renderToStaticMarkup(createElement(TagArt, {
    tag, sizeKey: tag.size, face, saved: design[designKey(tag.size)]?.[face], lostFound, showCut: false,
  }));
  const font = await brandFontStyle();
  return markup
    .replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`)
    .replace(/(<svg[^>]*>)/, font ? `$1<style>${font}</style>` : '$1');
}

// One face of a tag as PNG or JPEG bytes. type: 'image/png' or 'image/jpeg'.
export async function tagImageBytes(tag, face, { design, lostFound, type }) {
  const { w, h } = tagImageSize(tag.size);
  const svg = await tagArtSvg(tag, face, { design, lostFound });
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.95));
  if (!blob) throw new Error('Your browser could not create the image.');
  return withDpi(new Uint8Array(await blob.arrayBuffer()), type, IMAGE_DPI);
}
