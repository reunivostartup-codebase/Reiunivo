import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import useAuth from '../hooks/useAuth';
import { Button, Card, Field, PasswordField, useError, useToast } from '../components/common';
import { isEmail, isMobile, normalizeMobile, onlyDigits } from '../utils/validators';

const MIN_PASSWORD = 6;
const details = (u) => ({ name: u.name ?? '', email: u.email ?? '', mobile: u.mobile ?? '' });

// Same rules as sign-up. Returns { field: message } for each wrong field.
const checkDetails = (f) => ({
  ...(!f.name.trim() && { name: i18n.t('app.signUp.enterName') }),
  ...(!isEmail(f.email) && { email: i18n.t('app.form.invalidEmail') }),
  ...(!isMobile(f.mobile) && { mobile: i18n.t('app.form.invalidMobile') }),
});
const checkPassword = (f) => ({
  ...(!f.current && { current: i18n.t('app.profile.enterCurrent') }),
  ...(f.next.length < MIN_PASSWORD && { next: i18n.t('app.signUp.shortPassword', { min: MIN_PASSWORD }) }),
  ...(f.confirm !== f.next && { confirm: i18n.t('app.signUp.mismatch') }),
});

// A form's values and per-field errors; set(key, clean) makes an onChange that clears that field's error.
function useForm(initial) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const set = (key, clean = (v) => v) => (e) => { setForm((f) => ({ ...f, [key]: clean(e.target.value) })); setErrors((x) => ({ ...x, [key]: '' })); };
  // Runs check; returns true when every field is fine.
  const valid = (check) => { const found = check(form); setErrors(found); return !Object.keys(found).length; };
  return { form, setForm, errors, set, valid };
}

// The logged-in person's own details: see and edit name, email and mobile, and change the password.
export default function Profile() {
  const { user, isSuperAdmin, saveProfile, changePassword } = useAuth();
  const { t } = useTranslation();
  const showError = useError();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const info = useForm(details(user));
  const pw = useForm({ current: '', next: '', confirm: '' });

  const save = async (e) => {
    e.preventDefault();
    if (!info.valid(checkDetails)) return;
    try {
      const { name, email, mobile } = info.form;
      await saveProfile({ name: name.trim(), email: email.trim().toLowerCase(), mobile: normalizeMobile(mobile) });
      setEditing(false);
      toast(t('app.profile.saved'));
    } catch (err) {
      showError(err); // EMAIL_EXISTS, MOBILE_EXISTS, …
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (!pw.valid(checkPassword)) return;
    try {
      await changePassword(pw.form.current, pw.form.next);
      pw.setForm({ current: '', next: '', confirm: '' });
      toast(t('app.profile.passwordChanged'));
    } catch (err) {
      showError(err); // WRONG_PASSWORD, TOO_MANY_ATTEMPTS, …
    }
  };

  const cancel = () => { info.setForm(details(user)); setEditing(false); };
  const role = t(`studio.team.roles.${isSuperAdmin ? 'superAdmin' : user.role === 'admin' ? 'admin' : 'user'}`);

  return (
    <section className="narrow stack">
      <div>
        <p className="eyebrow">{t('app.profile.eyebrow')}</p>
        <h1>{t('app.profile.title')}</h1>
      </div>

      <Card as="form" className="stack" onSubmit={save} noValidate aria-label={t('app.profile.details')}>
        <h2>{t('app.profile.details')} <span className="badge">{role}</span></h2>
        {editing ? (
          <>
            <Field label={t('app.signUp.name')} autoComplete="name" value={info.form.name} error={info.errors.name} onChange={info.set('name')} required />
            <Field label={t('app.form.email')} type="email" autoComplete="email" value={info.form.email} error={info.errors.email} onChange={info.set('email')}
              readOnly={isSuperAdmin} hint={isSuperAdmin ? t('app.profile.superEmail') : undefined} required />
            <Field label={t('app.form.mobile')} type="tel" inputMode="numeric" autoComplete="tel" value={info.form.mobile} error={info.errors.mobile} onChange={info.set('mobile', onlyDigits)} required />
            <div className="row-btns">
              <Button variant="ghost" onClick={cancel}>{t('app.profile.cancel')}</Button>
              <Button type="submit">{t('app.profile.save')}</Button>
            </div>
          </>
        ) : (
          <>
            <dl className="details">
              <dt>{t('app.signUp.name')}</dt><dd>{user.name}</dd>
              <dt>{t('app.form.email')}</dt><dd>{user.email}</dd>
              <dt>{t('app.form.mobile')}</dt><dd>{user.mobile}</dd>
            </dl>
            <Button variant="ghost" onClick={() => { info.setForm(details(user)); setEditing(true); }}>{t('app.profile.edit')}</Button>
          </>
        )}
      </Card>

      <Card as="form" className="stack" onSubmit={savePassword} noValidate aria-label={t('app.profile.password')}>
        <h2>{t('app.profile.password')}</h2>
        <PasswordField label={t('app.profile.current')} autoComplete="current-password" value={pw.form.current} error={pw.errors.current} onChange={pw.set('current')} required />
        <PasswordField label={t('app.profile.newPassword')} autoComplete="new-password" value={pw.form.next} error={pw.errors.next} onChange={pw.set('next')} required />
        <PasswordField label={t('app.signUp.confirm')} autoComplete="new-password" value={pw.form.confirm} error={pw.errors.confirm} onChange={pw.set('confirm')} required />
        <Button type="submit">{t('app.profile.changePassword')}</Button>
      </Card>
    </section>
  );
}
