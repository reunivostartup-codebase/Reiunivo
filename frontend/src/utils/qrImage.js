import { createElement } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { crc32 } from './zip';
import { printedLink, qrValue } from './qr';

export const IMAGE_DPI = 300; // print quality: 300 pixels per inch
export const SIZE_PRESETS = [1, 2, 3, 4]; // square sizes offered, in inches
export const MIN_INCHES = 0.5;
export const MAX_INCHES = 10;

// "2" -> "2x2in", "1.5" -> "1.5x1.5in"
export const sizeTag = (inches) => `${inches}x${inches}in`;

let renderToStaticMarkup;
const svgMarkup = async (value) => {
  renderToStaticMarkup ??= (await import('react-dom/server')).renderToStaticMarkup;
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value, size: 1024, marginSize: 0, level: 'M', bgColor: '#FFFFFF', fgColor: '#000000' }));
  return svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
};

export const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('Could not draw the QR code.'));
  img.src = src;
});

// Writes the DPI into the file, so it prints at the chosen size in inches (PNG: pHYs chunk; JPEG: JFIF density).
export function withDpi(bytes, type, dpi) {
  if (type === 'image/png') {
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21);
    const v = new DataView(chunk.buffer);
    v.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
    v.setUint32(8, ppm);
    v.setUint32(12, ppm);
    chunk[16] = 1; // unit: metre
    v.setUint32(17, crc32(chunk.subarray(4, 17)));
    const at = 33; // right after the 8-byte signature and the IHDR chunk
    const out = new Uint8Array(bytes.length + chunk.length);
    out.set(bytes.subarray(0, at));
    out.set(chunk, at);
    out.set(bytes.subarray(at), at + chunk.length);
    return out;
  }
  // JPEG: patch the JFIF header when the browser wrote one (FFD8 FFE0 .. "JFIF").
  if (bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.subarray(6, 10)) === 'JFIF') {
    const out = bytes.slice();
    const v = new DataView(out.buffer);
    out[13] = 1; // unit: dots per inch
    v.setUint16(14, dpi);
    v.setUint16(16, dpi);
    return out;
  }
  return bytes;
}

// One QR as a square image file of `inches` x `inches` at IMAGE_DPI, white background, black QR,
// with the tag's short URL (e.g. reunivo.app/s/K7M2QXP) under it when `withCode` is on.
// type: 'image/png' or 'image/jpeg'. Returns the file's bytes.
export async function qrImageBytes(tag, { inches, type, withCode = true }) {
  const px = Math.round(inches * IMAGE_DPI);
  const pad = Math.round(px * 0.06);
  const textH = withCode ? Math.round(px * 0.1) : 0;
  const qr = px - pad * 2 - textH;

  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, px, px);

  const svg = await svgMarkup(qrValue(tag));
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, (px - qr) / 2, pad, qr, qr);

  if (withCode) {
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = printedLink(tag);
    const font = (size) => `700 ${size}px "Courier New", ui-monospace, monospace`;
    // As big as the strip allows, then smaller only as far as needed for the whole URL to fit across the image.
    let size = Math.round(textH * 0.7);
    ctx.font = font(size);
    const width = ctx.measureText(text).width;
    if (width > px - pad * 2) size = Math.max(1, Math.floor((size * (px - pad * 2)) / width));
    ctx.font = font(size);
    ctx.fillText(text, px / 2, pad + qr + textH / 2, px - pad * 2);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.95));
  if (!blob) throw new Error('Your browser could not create the image.');
  return withDpi(new Uint8Array(await blob.arrayBuffer()), type, IMAGE_DPI);
}
