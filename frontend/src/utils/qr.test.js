import { describe, expect, it } from 'vitest';
import { cleanCodeInput, codeFromScan, finderUrl, isShortCode, isValidCode, nextCodes, normalize, normalizeAny, onlyCodeDigits, printedCode, printedLink, qrValue, scanPath } from './qr';

describe('normalize', () => {
  it.each([
    ['000000001', 'RV-000000001'],
    ['rv-000000001', 'RV-000000001'],
    [' RV 000000001 ', 'RV-000000001'],
    ['RV-12', 'RV-12'],
    ['', ''],
    ['abc', ''],
  ])('%s → %s', (input, out) => expect(normalize(input)).toBe(out));
});

describe('isValidCode', () => {
  it.each(['RV-000000001', '000000001', 'rv 123456789'])('accepts %s', (v) => expect(isValidCode(v)).toBe(true));
  it.each(['', 'RV-12', 'RV-1234567890', 'RV-ABCDEFGHI', 'RV-7K2M9Q'])('rejects "%s"', (v) => expect(isValidCode(v)).toBe(false));
});

describe('onlyCodeDigits', () => {
  it('keeps digits only, accepts a pasted full code, and stops at 9', () => {
    expect(onlyCodeDigits('RV-000000001')).toBe('000000001');
    expect(onlyCodeDigits('12a-34')).toBe('1234');
    expect(onlyCodeDigits('12345678901234')).toBe('123456789');
  });
});

describe('nextCodes', () => {
  it('continues the sequence after the highest existing id', () => {
    expect(nextCodes([{ code: 'RV-000000001' }, { code: 'RV-000000010' }], 2)).toEqual(['RV-000000011', 'RV-000000012']);
    expect(nextCodes([], 1)).toEqual(['RV-000000001']);
  });
});

describe('finderUrl', () => {
  it('is the link printed in the QR: <site>/?qrId=<code>', () => {
    expect(finderUrl('RV-000000001')).toBe(`${window.location.origin}/?qrId=RV-000000001`);
  });
});

describe('codeFromScan', () => {
  it.each([
    ['http://localhost:3000/?qrId=RV-000000002', 'RV-000000002'],
    ['https://reunivo.app/scanFoundQr/RV-000000002', 'RV-000000002'],
    ['https://reunivo.app/qrId=RV-000000002', 'RV-000000002'],
    ['RV-000000002', 'RV-000000002'],
    ['000000002', 'RV-000000002'],
    ['https://example.com/?qrId=RV-12', ''],
    ['https://reunivo.app/s/K7M2QXP', 'RV-K7M2QXP'],
    ['RV-K7M2QXP', 'RV-K7M2QXP'],
    ['https://reunivo.app/s/K7M2QX0', ''],
    ['https://example.com/hello', ''],
    ['hello', ''],
    ['', ''],
  ])('%s → "%s"', (text, out) => expect(codeFromScan(text)).toBe(out));
});

describe('short codes', () => {
  it('are RV- plus 7 characters with no 0, 1, I, L or O: 10 characters printed', () => {
    expect(printedCode({ code: 'RV-000000001', shortCode: 'K7M2QXP' })).toHaveLength(10);
    expect(isShortCode('K7M2QXP')).toBe(true);
    expect(isShortCode('rv-k7m2qxp')).toBe(true);
    expect(isShortCode('RV3ABCD')).toBe(true); // a code may itself start with R and V
    expect(isShortCode('K7M2QX0')).toBe(false);
    expect(isShortCode('K7M2QX')).toBe(false);
  });

  it('normalises either kind of code a person types', () => {
    expect(normalizeAny('k7m2qxp')).toBe('RV-K7M2QXP');
    expect(normalizeAny('000000001')).toBe('RV-000000001');
    expect(normalizeAny('12')).toBe('');
    expect(cleanCodeInput('RV-K7M2QXP')).toBe('K7M2QXP');
  });

  it('a new QR holds the short link; a tag without one keeps the old link', () => {
    expect(qrValue({ code: 'RV-000000001', shortCode: 'K7M2QXP' })).toBe(`${window.location.origin}/s/K7M2QXP`);
    expect(qrValue({ code: 'RV-000000001' })).toBe(finderUrl('RV-000000001'));
  });
});

describe('printed short URL', () => {
  it('is the short link without https://, printed under the QR', () => {
    // Always a short URL a finder can type, never the code: a placeholder only until the link is made (printing waits).
    expect(printedLink({ code: 'RV-000000001', shortCode: 'K7M2QXP', shortUrl: 'is.gd/k7m2q' })).toBe('is.gd/k7m2q');
    expect(printedLink({ code: 'RV-000000001', shortCode: 'K7M2QXP', shortUrl: null })).toBe('is.gd/·····');
    expect(printedLink({ code: 'RV-000000001', shortCode: 'K7M2QXP', shortUrl: 'tinyurl.com/abc' })).toBe('is.gd/·····');
    expect(printedLink({ code: 'RV-000000001' })).not.toMatch(/RV-/);
    // The QR itself keeps our own link, whatever is printed.
    expect(qrValue({ code: 'RV-000000001', shortCode: 'K7M2QXP', shortUrl: 'is.gd/k7m2q' })).toBe(`${window.location.origin}/s/K7M2QXP`);
  });

  it('can be typed or pasted into the code box', () => {
    expect(cleanCodeInput('reunivo.app/s/K7M2QXP')).toBe('K7M2QXP');
    expect(normalizeAny('https://reunivo.app/s/k7m2qxp')).toBe('RV-K7M2QXP');
  });
});

describe('scanPath', () => {
  it('follows the scanned link: short links to /s/, old codes through ?qrId=', () => {
    expect(scanPath('RV-K7M2QXP')).toBe('/s/K7M2QXP');
    expect(scanPath('RV-000000001')).toBe('/?qrId=RV-000000001');
    expect(scanPath('')).toBe('');
  });
});
