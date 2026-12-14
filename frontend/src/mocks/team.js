import { users } from '../data/mock';

// Mock accounts for local runs and tests, mirroring the backend's super-admin rules (backend/.../admin/TeamService.java).
// isAdmin and superAdmin come from each person's record (src/data/mock.js); the demo admin has both, like
// application-local.yml. Resets with the rest of the mock data.

let people = [];
export const resetPeople = () => { people = users.map((u) => ({ ...u, canGenerate: true })); };
resetPeople();

export const findPerson = (match) => people.find(match);
const isSuper = (p) => Boolean(p.isAdmin && p.superAdmin);

/** What /api/login and /api/me return for a person (never the password). isAdmin turns on the Admin view. */
export const viewOf = (p) => ({
  id: p.id, name: p.name, email: p.email, mobile: p.mobile, role: p.role,
  isAdmin: Boolean(p.isAdmin), superAdmin: isSuper(p), canGenerate: Boolean(p.isAdmin) && (p.canGenerate || isSuper(p)),
});

/** May this person generate QR codes? (admins the super admin allows, and the super admin) */
export const mayGenerate = (id) => { const p = findPerson((x) => x.id === id); return Boolean(p && viewOf(p).canGenerate); };

/** One team member with the batches they generated (tags carry createdBy). */
const memberOf = (p, tags) => {
  const mine = tags.filter((t) => t.createdBy === p.id);
  const batches = [...new Set(mine.map((t) => t.batch))].map((batch) => {
    const inBatch = mine.filter((t) => t.batch === batch);
    return { batch, codes: inBatch.length, inUse: inBatch.filter((t) => t.status === 'active').length };
  });
  return { ...viewOf(p), generated: mine.length, inUse: batches.reduce((n, b) => n + b.inUse, 0), batches };
};

/** GET /api/admin/team: admins first, then by name. */
export const teamOf = (tags) => ({
  members: [...people].sort((a, b) => (Boolean(a.isAdmin) === Boolean(b.isAdmin) ? a.name.localeCompare(b.name) : a.isAdmin ? -1 : 1)).map((p) => memberOf(p, tags)),
  untracked: tags.filter((t) => !t.createdBy).length,
});

/** POST /api/me: same rules as sign-up. Returns an error code, or { user }. */
export function saveDetails(id, { name = '', email = '', mobile = '' } = {}, rules) {
  const p = findPerson((x) => x.id === id);
  if (!p) return { error: ['UNAUTHORIZED', 401] };
  const error = rules({ name, email, mobile });
  if (error) return { error };
  const mail = email.trim().toLowerCase();
  if (isSuper(p) && mail !== p.email) return { error: ['CANT_CHANGE_SUPER_ADMIN', 400] };
  if (people.some((x) => x.id !== id && x.email === mail)) return { error: ['EMAIL_EXISTS', 409] };
  if (people.some((x) => x.id !== id && x.mobile === mobile)) return { error: ['MOBILE_EXISTS', 409] };
  Object.assign(p, { name: name.trim(), email: mail, mobile });
  return { user: viewOf(p) };
}

/** POST /api/me/password. Returns an error code, or {}. */
export function setPassword(id, { currentPassword = '', newPassword = '' } = {}) {
  const p = findPerson((x) => x.id === id);
  if (!p) return { error: ['UNAUTHORIZED', 401] };
  if (currentPassword !== p.password) return { error: ['WRONG_PASSWORD', 400] };
  if (newPassword.length < 6) return { error: ['WEAK_PASSWORD', 400] };
  p.password = newPassword;
  return {};
}

/** POST /api/admin/team/:id/delete. Returns an error code, or { deleted }. The caller frees their tags. */
export function deletePerson(id) {
  const p = findPerson((x) => x.id === id);
  if (!p) return { error: ['NOT_FOUND', 404] };
  if (isSuper(p)) return { error: ['CANT_CHANGE_SUPER_ADMIN', 400] };
  people = people.filter((x) => x.id !== id);
  return { deleted: id };
}

/** POST /api/admin/team/:id. Returns an error code, or { member }. */
export function changePerson(id, { role, canGenerate } = {}, tags) {
  const p = findPerson((x) => x.id === id);
  if (!p) return { error: ['NOT_FOUND', 404] };
  if (isSuper(p)) return { error: ['CANT_CHANGE_SUPER_ADMIN', 400] };
  if ((role === undefined && canGenerate === undefined) || (role !== undefined && !['admin', 'user'].includes(role))) return { error: ['INVALID_REQUEST', 400] };
  if (role !== undefined) Object.assign(p, { role, isAdmin: role === 'admin' });
  if (canGenerate !== undefined) p.canGenerate = Boolean(canGenerate);
  return { member: memberOf(p, tags) };
}
