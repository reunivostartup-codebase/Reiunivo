import { describe, expect, it } from 'vitest';
import reunivo from '../i18n/reunivo.json';

const { errors } = reunivo;
import { ApiError, codeForStatus, getError, toError } from './errors';

describe('error catalogue ("errors" in the translations)', () => {
  it('maps each code straight to its message', () => {
    for (const code of ['GENERIC_ERROR', 'NETWORK_ERROR', 'UNAUTHORIZED', 'INVALID_PASSWORD', 'INVALID_USERNAME']) expect(errors[code]).toBeDefined();
    for (const [code, message] of Object.entries(errors)) expect(typeof message === 'string' && message.length > 0, code).toBe(true);
  });

  it('turns anything into a known error, falling back to GENERIC_ERROR', () => {
    expect(getError('INVALID_PASSWORD')).toEqual({ code: 'INVALID_PASSWORD', message: errors.INVALID_PASSWORD });
    expect(toError('NOPE').code).toBe('GENERIC_ERROR');
    expect(toError(new Error('boom')).code).toBe('GENERIC_ERROR');
    expect(toError(undefined).code).toBe('GENERIC_ERROR');
    expect(toError(new ApiError('UNAUTHORIZED', 401))).toEqual({ code: 'UNAUTHORIZED', message: errors.UNAUTHORIZED });
  });

  it('picks a code from the HTTP status when the server sends none', () => {
    expect(codeForStatus(401)).toBe('UNAUTHORIZED');
    expect(codeForStatus(403)).toBe('FORBIDDEN');
    expect(codeForStatus(404)).toBe('NOT_FOUND');
    expect(codeForStatus(500)).toBe('GENERIC_ERROR');
  });
});
