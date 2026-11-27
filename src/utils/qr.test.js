import { describe, expect, it } from 'vitest';
import { newCode, normalize } from './qr';

describe('normalize', () => {
  it.each([
    ['rv-7k2m9q', 'RV-7K2M9Q'],
    [' RV 7K2M9Q ', 'RV-7K2M9Q'],
    ['7K2M9Q', 'RV-7K2M9Q'],
    ['rvdemo01', 'RV-DEMO01'],
    ['', ''],
  ])('%s → %s', (input, out) => expect(normalize(input)).toBe(out));
});

describe('newCode', () => {
  it('makes readable RV- codes without 0/O/1/I', () => {
    for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^RV-[A-HJ-NP-Z2-9]{6}$/);
  });
});
