import { api, fail, ok, userIdOf } from '../http';

// Scan alerts: the mock has no push server, so it only hands out a key and accepts subscriptions.
export const pushRoutes = [
  api.get('/api/push/key', () => ok({ key: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4' })),
  api.post('/api/push/subscribe', ({ request }) => (userIdOf(request) ? ok({ ok: true }, 201) : fail('UNAUTHORIZED', 401))),
];
