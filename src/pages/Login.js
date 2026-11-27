import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { Button, Card, Field } from '../components/common';
import { ROUTES, homeFor } from '../constants/routes';

const demo = [['Priya (user)', 'priya@demo.com', 'demo123'], ['Admin', 'admin@reunivo.app', 'admin123']];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  // Go back to the page that asked for login, else the user's home page.
  const target = (u) => (from && from !== ROUTES.LOGIN ? from : homeFor(u));

  if (user) return <Navigate to={target(user)} replace />;

  const submit = (e) => {
    e.preventDefault();
    const u = login(form.email, form.password);
    if (!u) return setError('That email and password don’t match. Try a demo account below.');
    navigate(target(u), { replace: true });
  };

  return (
    <section className="narrow">
      <p className="eyebrow">Welcome back</p>
      <h1>Log in to Reunivo</h1>
      <p className="lede">Activate new tags and see who's found your things.</p>
      <Card as="form" className="stack" onSubmit={submit} noValidate>
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <Field label="Password" type="password" autoComplete="current-password" value={form.password} error={error}
          onChange={(e) => { setForm({ ...form, password: e.target.value }); setError(''); }} required />
        <Button type="submit" block>Log in</Button>
      </Card>
      <div className="demo">
        <span className="muted small">Demo accounts:</span>
        {demo.map(([label, email, password]) => (
          <button key={email} type="button" className="chip" onClick={() => { setForm({ email, password }); setError(''); }}>{label}</button>
        ))}
      </div>
    </section>
  );
}
