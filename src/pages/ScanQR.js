import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { categories } from '../data/mock';
import { useApp } from '../context/AppContext';
import { Button, Card, Field, QrTag, StepIndicator, useToast } from '../components/common';
import { ROUTES } from '../constants/routes';

const STEPS = ['Scan tag', 'Describe item', 'Done'];

// Diagram: /scanQR → scan a new tag → registration successful (closes this view).
export default function ScanQR() {
  const { find, activate } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [item, setItem] = useState({ name: '', category: 'Keys', note: '' });

  const check = (e) => {
    e.preventDefault();
    const tag = find(code);
    if (!tag) return setError('We couldn’t find that code. Check the letters under the QR.');
    if (tag.status !== 'unassigned') return setError('This tag is already linked to an item.');
    setCode(tag.code);
    setStep(1);
  };

  const save = (e) => {
    e.preventDefault();
    activate(code, item);
    setStep(2);
  };

  return (
    <section className="narrow">
      <p className="eyebrow">New tag</p>
      <h1>Activate a tag</h1>
      <StepIndicator steps={STEPS} current={step} />

      {step === 0 && (
        <Card as="form" className="stack" onSubmit={check} noValidate>
          <div className="scanner" aria-hidden="true"><span /></div>
          <Field label="Tag code" placeholder="e.g. RV-DEMO01" value={code} error={error} autoCapitalize="characters"
            hint="Scan the QR with your camera, or type the code printed under it."
            onChange={(e) => { setCode(e.target.value); setError(''); }} />
          <Button type="submit" block>Continue</Button>
          <p className="muted small">Demo: <button type="button" className="link" onClick={() => setCode('RV-DEMO01')}>use RV-DEMO01</button></p>
        </Card>
      )}

      {step === 1 && (
        <Card as="form" className="stack" onSubmit={save}>
          <div className="split">
            <QrTag code={code} size={find(code).size} compact />
            <p className="muted">Tag <b>{code}</b> found. Tell finders what it's on.</p>
          </div>
          <Field label="What is it?" placeholder="e.g. House keys" value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} required />
          <Field as="select" label="Category" value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })}>
            {Object.entries(categories).map(([k, icon]) => <option key={k} value={k}>{icon} {k}</option>)}
          </Field>
          <Field as="textarea" rows={3} maxLength={120} label="Note for the finder (optional)" placeholder="e.g. Reward for its return!"
            value={item.note} onChange={(e) => setItem({ ...item, note: e.target.value })} hint="Shown to anyone who scans it. Don't add your number." />
          <div className="row-btns">
            <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
            <Button type="submit">Activate tag</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="stack center">
          <span className="big-check" aria-hidden="true">✓</span>
          <h2>Registration successful</h2>
          <p className="muted"><b>{item.name}</b> is now protected by {code}.</p>
          <div className="row-btns">
            <Button variant="ghost" onClick={() => { setStep(0); setCode(''); setItem({ name: '', category: 'Keys', note: '' }); }}>Activate another</Button>
            <Button onClick={() => { toast('Tag activated'); navigate(ROUTES.MY_TAGS); }}>Go to my tags</Button>
          </div>
        </Card>
      )}
    </section>
  );
}
