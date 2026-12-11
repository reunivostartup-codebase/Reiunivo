import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../hooks/useAuth';
import { useError } from '../components/common/ErrorDialog';
import { Button, Card, Field, PasswordField } from '../components/common';
import { ROUTES, homeFor } from '../constants/routes';
import { isEmail, isMobile, normalizeMobile, onlyDigits } from '../utils/validators';

// texts: app.login.* and app.form.*
const demo = [['demoUser', 'priya@demo.com', 'demo123'], ['demoAdmin', 'admin@reunivo.app', 'admin123']]; // label key, email, password

// Log in with email or mobile. Sends a logged-in person on to where they were going (or their home page).
export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const showError = useError();
  const { from, sessionEnded } = useLocation().state ?? {};
  const [method, setMethod] = useState('email'); // 'email' | 'mobile'
  const [form, setForm] = useState({ id: '', password: '' });
  const [idError, setIdError] = useState('');
  const [error, setError] = useState('');
  const isMail = method === 'email';

  const switchMethod = (m) => { setMethod(m); setForm({ id: '', password: '' }); setIdError(''); setError(''); };

  // Go back to the page that asked for login, else the user's home page.
  const target = (u) => (from && from !== ROUTES.LOGIN ? from : homeFor(u));

  if (user) return <Navigate to={target(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!(isMail ? isEmail(form.id) : isMobile(form.id))) {
      return setIdError(isMail ? t('app.form.invalidEmail') : t('app.form.invalidMobile'));
    }
    if (!form.password) return setError(t('app.login.enterPassword'));
    const credentials = isMail ? { email: form.id.trim().toLowerCase() } : { mobile: normalizeMobile(form.id) };
    try {
      const u = await login({ ...credentials, password: form.password });
      navigate(target(u), { replace: true });
    } catch (err) {
      showError(err); // INVALID_PASSWORD, INVALID_USERNAME, NETWORK_ERROR, GENERIC_ERROR, …
    }
  };

  return (
    <section className="narrow">
      {sessionEnded && <p className="notice" role="status">{t('app.login.sessionEnded')}</p>}
      <p className="eyebrow">{t('app.login.eyebrow')}</p>
      <h1>{t('app.login.title')}</h1>
      <p className="lede">{t('app.login.lede')}</p>
      <Card as="form" className="stack" onSubmit={submit} noValidate>
        <div className="demo" role="group" aria-label={t('app.login.method')}>
          <button type="button" className="chip" aria-pressed={isMail} onClick={() => switchMethod('email')}>{t('app.form.email')}</button>
          <button type="button" className="chip" aria-pressed={!isMail} onClick={() => switchMethod('mobile')}>{t('app.form.mobile')}</button>
        </div>
        <Field label={isMail ? t('app.form.email') : t('app.form.mobile')} type={isMail ? 'email' : 'tel'} inputMode={isMail ? 'email' : 'numeric'} autoComplete={isMail ? 'email' : 'tel'}
          placeholder={isMail ? t('app.form.emailPlaceholder') : t('app.form.mobilePlaceholder')} value={form.id} error={idError}
          onChange={(e) => { setForm({ ...form, id: isMail ? e.target.value : onlyDigits(e.target.value) }); setIdError(''); }} required />
        <PasswordField label={t('app.form.password')} autoComplete="current-password" value={form.password} error={error}
          onChange={(e) => { setForm({ ...form, password: e.target.value }); setError(''); }} required />
        <Button type="submit" block>{t('app.login.submit')}</Button>
      </Card>
      <p className="center muted">{t('app.login.newHere')}{' '}<Link className="link" to={ROUTES.SIGNUP}>{t('app.login.signUp')}</Link></p>
      <p className="center muted small">{t('app.login.foundSomething')}{' '}<Link className="link" to={ROUTES.SCAN_FOUND}>{t('app.login.enterCode')}</Link>{' '}{t('app.login.noAccount')}</p>
      {import.meta.env.DEV && (
        <div className="demo">
          <span className="muted small">{t('app.login.demo')}</span>
          {demo.map(([label, email, password]) => (
            <button key={email} type="button" className="chip" onClick={() => { setMethod('email'); setForm({ id: email, password }); setIdError(''); setError(''); }}>{t(`app.login.${label}`)}</button>
          ))}
        </div>
      )}
    </section>
  );
}
