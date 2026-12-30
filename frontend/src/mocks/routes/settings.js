import { store } from '../db';
import { api, fail, ok, userIdOf } from '../http';

const NAMES = ['lostfound', 'design', 'print', 'printJobs'];

// Studio settings an admin saves: { value } (null until saved). 404 unknown name | 401 | 400 not an object.
export const settingsRoutes = [
  api.get('/api/settings/:name', ({ params }) =>
    (NAMES.includes(params.name) ? ok({ value: store.settings[params.name] ?? null }) : fail('NOT_FOUND', 404))),
  api.put('/api/settings/:name', async ({ params, request }) => {
    if (!NAMES.includes(params.name)) return fail('NOT_FOUND', 404);
    if (!userIdOf(request)) return fail('UNAUTHORIZED', 401);
    const { value } = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('INVALID_REQUEST', 400);
    store.settings[params.name] = value;
    return ok({ value });
  }),
];
