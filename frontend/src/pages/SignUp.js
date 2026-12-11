import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import useAuth from '../hooks/useAuth';
import { useError } from '../components/common/ErrorDialog';
import { Button, Card, Field, PasswordField } from '../components/common';
import { ROUTES, homeFor } from '../constants/routes';
import { isEmail, isMobile, normalizeMobile, onlyDigits } from '../utils/validators';

const MIN_PASSWORD = 6;

// Checks every field and returns { field: message } for the ones that are wrong. Texts: app.signUp.* and app.form.*
const validate = (f) => ({
  ...(!f.name.trim() && { name: i18n.t('app.signUp.enterName') }),
  ...(!isEmail(f.email) && { email: i18n.t('app.form.invalidEmail') }),
  ...(!isMobile(f.mobile) && { mobile: i18n.t('app.form.invalidMobile') }),
  ...(f.password.length < MIN_PASSWORD && { password: i18n.t('app.signUp.shortPassword', { min: MIN_PASSWORD }) }),
  ...(f.confirm !== f.password && { confirm: i18n.t('app.signUp.mismatch') }),
});

// Create an account; the new person is logged straight in.
export default function SignUp() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const showError = useError();
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});

  if (user) return <Navigate to={homeFor(user)} replace />;

  const set = (key, clean = (v) => v) => (e) => { setForm({ ...form, [key]: clean(e.target.value) }); setErrors({ ...errors, [key]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const created = await register({ name: form.name.trim(), email: form.email.trim().toLowerCase(), mobile: normalizeMobile(form.mobile), password: form.password });
      navigate(homeFor(created), { replace: true });
    } catch (err) {
      showError(err); // EMAIL_EXISTS, MOBILE_EXISTS, NETWORK_ERROR, …
    }
  };

  return (
    <section className="narrow">
      <p className="eyebrow">{t('app.signUp.eyebrow')}</p>
      <h1>{t('app.signUp.title')}</h1>
      <p className="lede">{t('app.signUp.lede')}</p>
      <Card as="form" className="stack" onSubmit={submit} noValidate>
        <Field label={t('app.signUp.name')} autoComplete="name" value={form.name} error={errors.name} onChange={set('name')} required />
        <Field label={t('app.form.email')} type="email" autoComplete="email" placeholder={t('app.form.emailPlaceholder')} value={form.email} error={errors.email} onChange={set('email')} required />
        <Field label={t('app.form.mobile')} type="tel" inputMode="numeric" autoComplete="tel" placeholder={t('app.form.mobilePlaceholder')} value={form.mobile} error={errors.mobile} onChange={set('mobile', onlyDigits)} required />
        <PasswordField label={t('app.form.password')} autoComplete="new-password" value={form.password} error={errors.password} onChange={set('password')} required />
        <PasswordField label={t('app.signUp.confirm')} autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={set('confirm')} required />
        <Button type="submit" block>{t('app.signUp.submit')}</Button>
      </Card>
      <p className="center muted">{t('app.signUp.haveAccount')}{' '}<Link className="link" to={ROUTES.LOGIN}>{t('app.signUp.logIn')}</Link></p>
    </section>
  );
}
