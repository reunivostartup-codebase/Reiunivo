import login from '../../__mock__/login.json';
import signup from '../../__mock__/signup.json';
import logout from '../../__mock__/logout.json';
import { users } from '../../data/mock';
import { findPerson, viewOf } from '../team';
import { isEmail, isMobile, normalizeMobile } from '../../utils/validators';
import { api, fail, ok, userIdOf } from '../http';

// Log in, sign up, log out and "who am I".
export const authRoutes = [
  api.post('/api/login', async ({ request }) => {
    const { email, mobile, password } = await request.json();
    if (email !== undefined ? !isEmail(email) : !isMobile(mobile)) return fail('INVALID_USERNAME', 400);
    if (!password) return fail('INVALID_PASSWORD', 401);
    // A known demo account logs in as itself (with its role and access); anything else is the demo user.
    const person = findPerson((u) => (email !== undefined ? u.email === email.trim().toLowerCase() : u.mobile === normalizeMobile(mobile)));
    return ok(person ? { user: viewOf(person) } : login);
  }),
  // Who is logged in, with their current role and access (the super admin may have changed them). 401 without a login.
  api.get('/api/me', ({ request }) => {
    const person = findPerson((u) => u.id === userIdOf(request));
    return person ? ok({ user: viewOf(person) }) : fail('UNAUTHORIZED', 401);
  }),
  // 201 created | 400 invalid field | 409 email already used | 409 mobile already used.
  api.post('/api/signup', async ({ request }) => {
    const { name = '', email = '', mobile = '', password = '' } = await request.json();
    if (!name.trim()) return fail('INVALID_NAME', 400);
    if (!isEmail(email)) return fail('INVALID_EMAIL', 400);
    if (!isMobile(mobile)) return fail('INVALID_MOBILE', 400);
    if (password.length < 6) return fail('WEAK_PASSWORD', 400);
    if (users.some((u) => u.email === email.trim().toLowerCase())) return fail('EMAIL_EXISTS', 409);
    if (users.some((u) => u.mobile === normalizeMobile(mobile))) return fail('MOBILE_EXISTS', 409);
    return ok({ user: { ...signup.user, name: name.trim(), email: email.trim().toLowerCase(), mobile: normalizeMobile(mobile) } }, 201);
  }),
  api.post('/api/logout', () => ok(logout)),
];
