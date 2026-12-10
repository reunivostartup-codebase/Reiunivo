import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useError } from '../components/common/ErrorDialog';
import { Button, Card, Field, PasswordField } from '../components/common';
import { ROUTES, homeFor } from '../constants/routes';
import { isEmail, isMobile, normalizeMobile, onlyDigits } from '../utils/validators';

const demo = [['Priya (user)', 'priya@demo.com', 'demo123'], ['Admin', 'admin@reunivo.app', 'admin123']];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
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
      return setIdError(isMail ? 'Enter a valid email, like name@example.com' : 'Enter a valid 10-digit mobile number');
    }
    if (!form.password) return setError('Enter your password');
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
      {sessionEnded && <p className="notice" role="status">Your session has ended. Log in again and you'll go straight back to where you were.</p>}
      <p className="eyebrow">Welcome back</p>
      <h1>Log in to Reunivo</h1>
      <p className="lede">Activate new tags and see who's found your things.</p>
      <Card as="form" className="stack" onSubmit={submit} noValidate>
        <div className="demo" role="group" aria-label="Log in with">
          <button type="button" className="chip" aria-pressed={isMail} onClick={() => switchMethod('email')}>Email</button>
          <button type="button" className="chip" aria-pressed={!isMail} onClick={() => switchMethod('mobile')}>Mobile number</button>
        </div>
        <Field label={isMail ? 'Email' : 'Mobile number'} type={isMail ? 'email' : 'tel'} inputMode={isMail ? 'email' : 'numeric'} autoComplete={isMail ? 'email' : 'tel'}
          placeholder={isMail ? 'name@example.com' : '10-digit mobile number'} value={form.id} error={idError}
          onChange={(e) => { setForm({ ...form, id: isMail ? e.target.value : onlyDigits(e.target.value) }); setIdError(''); }} required />
        <PasswordField label="Password" autoComplete="current-password" value={form.password} error={error}
          onChange={(e) => { setForm({ ...form, password: e.target.value }); setError(''); }} required />
        <Button type="submit" block>Log in</Button>
      </Card>
      <p className="center muted">New to Reunivo? <Link className="link" to={ROUTES.SIGNUP}>Create an account</Link></p>
      {import.meta.env.DEV && (
        <div className="demo">
          <span className="muted small">Demo accounts:</span>
          {demo.map(([label, email, password]) => (
            <button key={email} type="button" className="chip" onClick={() => { setMethod('email'); setForm({ id: email, password }); setIdError(''); setError(''); }}>{label}</button>
          ))}
        </div>
      )}
    </section>
  );
}
