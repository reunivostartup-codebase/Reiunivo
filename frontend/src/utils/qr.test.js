import { describe, expect, it } from 'vitest';
import { codeFromScan, finderUrl, isValidCode, nextCodes, normalize, onlyCodeDigits } from './qr';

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
    ['https://example.com/hello', ''],
    ['hello', ''],
    ['', ''],
  ])('%s → "%s"', (text, out) => expect(codeFromScan(text)).toBe(out));
});
