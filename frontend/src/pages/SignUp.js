import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useError } from '../components/common/ErrorDialog';
import { Button, Card, Field, PasswordField } from '../components/common';
import { ROUTES, homeFor } from '../constants/routes';
import { isEmail, isMobile, normalizeMobile, onlyDigits } from '../utils/validators';

const MIN_PASSWORD = 6;

// Checks every field and returns { field: message } for the ones that are wrong.
const validate = (f) => ({
  ...(!f.name.trim() && { name: 'Enter your name' }),
  ...(!isEmail(f.email) && { email: 'Enter a valid email, like name@example.com' }),
  ...(!isMobile(f.mobile) && { mobile: 'Enter a valid 10-digit mobile number' }),
  ...(f.password.length < MIN_PASSWORD && { password: `Use at least ${MIN_PASSWORD} characters` }),
  ...(f.confirm !== f.password && { confirm: 'Passwords do not match' }),
});

export default function SignUp() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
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
      <p className="eyebrow">Get started</p>
      <h1>Create your account</h1>
      <p className="lede">We need both your email and mobile number to keep your tags safe.</p>
      <Card as="form" className="stack" onSubmit={submit} noValidate>
        <Field label="Full name" autoComplete="name" value={form.name} error={errors.name} onChange={set('name')} required />
        <Field label="Email" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} error={errors.email} onChange={set('email')} required />
        <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel" placeholder="10-digit mobile number" value={form.mobile} error={errors.mobile} onChange={set('mobile', onlyDigits)} required />
        <PasswordField label="Password" autoComplete="new-password" value={form.password} error={errors.password} onChange={set('password')} required />
        <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={set('confirm')} required />
        <Button type="submit" block>Create account</Button>
      </Card>
      <p className="center muted">Already have an account? <Link className="link" to={ROUTES.LOGIN}>Log in</Link></p>
    </section>
  );
}
