import { describe, expect, it } from 'vitest';
import { isEmail, isMobile, onlyDigits } from './validators';

describe('isEmail', () => {
  it.each(['priya@demo.com', 'a.b+c@mail.co.in', ' x@y.io '])('accepts %s', (v) => expect(isEmail(v)).toBe(true));
  it.each(['', 'wedfewdf', 'a@b', 'a@b.', '@demo.com', 'a b@demo.com', 'a@@demo.com', 'a@demo.c'])('rejects "%s"', (v) => expect(isEmail(v)).toBe(false));
});

describe('isMobile', () => {
  it.each(['9876543210', '0123456789'])('accepts %s', (v) => expect(isMobile(v)).toBe(true));
  it.each(['', '12345', '98765432101', '+919876543210', '98765 43210', '98765-43210', 'abcdefghij', '98765abcde'])('rejects "%s"', (v) => expect(isMobile(v)).toBe(false));
});

describe('onlyDigits', () => {
  it('drops non-digits and stops at 10', () => expect(onlyDigits('+91 98a76-5432109999')).toBe('9198765432'));
});
