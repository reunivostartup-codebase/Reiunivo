import { HttpResponse } from 'msw';

// Small helpers shared by every mock route.

// Every error answer is { code }. The code's wording lives in the translations ("errors" in src/i18n/reunivo.json).
export const fail = (code, status) => HttpResponse.json({ code }, { status });

// A JSON answer (200 unless a status is given).
export const ok = (body, status = 200) => HttpResponse.json(body, { status });

// A route written once: { method, path, resolver }. handlers.js turns the list into strict and dev handlers.
const route = (method) => (path, resolver) => ({ method, path, resolver });
export const api = { get: route('get'), post: route('post'), put: route('put') };

// The logged-in person's id. The mock trusts this header; the real backend uses the session cookie.
export const userIdOf = (request) => request.headers.get('x-user-id');

// Like the backend's Validators.clean: control characters become spaces, then trim and cut to max.
// eslint-disable-next-line no-control-regex
export const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// The request's JSON body, or {} when there is none or it can't be read.
export const bodyOf = async (request) => { try { return (await request.json()) ?? {}; } catch { return {}; } };
