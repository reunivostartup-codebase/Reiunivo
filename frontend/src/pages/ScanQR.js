import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Button, Card, CodeField, Field, QrScanner, QrTag, StepIndicator, useError, useToast } from '../components/common';
import { ITEM_CATEGORIES } from '../constants/products';
import { ROUTES } from '../constants/routes';
import { NOTE_MAX, cleanCodeInput, isShortCode, isValidCode, normalize, normalizeAny, printedCode } from '../utils/qr';
import { getTagApi, resolveShortApi } from '../services/apiCalls';

const STEPS = ['Scan tag', 'Describe item', 'Done'];

// Diagram: /scanQR → scan a new tag → registration successful (closes this view).
export default function ScanQR() {
  const { activate } = useApp();
  const toast = useToast();
  const showError = useError();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [tag, setTag] = useState(null); // the tag returned by the API
  const [item, setItem] = useState({ name: '', category: 'Keys', note: '' });

  // Look the code up through the API. A missing or already-used tag, or a failed call, opens the error popup.
  const check = async (e) => {
    e.preventDefault();
    if (!isShortCode(code) && !isValidCode(code)) return setError('Enter the 7 characters printed under the QR, after RV-.');
    try {
      const recordCode = isShortCode(code) ? (await resolveShortApi(normalizeAny(code))).code : normalize(code);
      const { tag: found } = await getTagApi(recordCode);
      if (found.status === 'inactive') return showError('TAG_INACTIVE');
      if (found.status !== 'unassigned') return showError('TAG_ALREADY_LINKED');
      // An admin may have set the item already: start from it, the owner can rename it.
      if (found.assignment && ITEM_CATEGORIES[found.assignment.item]) setItem((it) => ({ ...it, category: found.assignment.item }));
      setTag(found);
      setStep(1);
    } catch (err) {
      showError(err);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      await activate(tag.code, item);
      setStep(2);
    } catch (err) {
      showError(err);
    }
  };

  return (
    <section className="narrow">
      <p className="eyebrow">New tag</p>
      <h1>Activate a tag</h1>
      <StepIndicator steps={STEPS} current={step} />

      {step === 0 && (
        <Card as="form" className="stack" onSubmit={check} noValidate>
          <QrScanner onCode={(c) => { setCode(cleanCodeInput(c)); setError(''); }} />
          <CodeField value={code} error={error} hint="Scan the QR with your camera, or type the 7 characters printed under it."
            onChange={(v) => { setCode(v); setError(''); }} />
          <Button type="submit" block>Continue</Button>
        </Card>
      )}

      {step === 1 && (
        <Card as="form" className="stack" onSubmit={save}>
          <div className="split">
            <QrTag tag={tag} width={110} />
            <p className="muted">Tag <b>{printedCode(tag)}</b> found. Tell finders what it's on. You can rename it later.</p>
          </div>
          <Field label="What is it?" placeholder="e.g. House keys" value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} required />
          <Field as="select" label="Category" value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })}>
            {Object.entries(ITEM_CATEGORIES).map(([k, icon]) => <option key={k} value={k}>{icon} {k}</option>)}
          </Field>
          <Field as="textarea" rows={6} maxLength={NOTE_MAX} label="Note for the finder (optional)" placeholder="e.g. Reward for its return!"
            value={item.note} onChange={(e) => setItem({ ...item, note: e.target.value })} hint={`Shown to anyone who scans it. Don't add your number. (${item.note.length}/${NOTE_MAX})`} />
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
          <p className="muted"><b>{item.name}</b> is now protected by {printedCode(tag)}.</p>
          <div className="row-btns">
            <Button variant="ghost" onClick={() => { setStep(0); setCode(''); setItem({ name: '', category: 'Keys', note: '' }); }}>Activate another</Button>
            <Button onClick={() => { toast('Tag activated'); navigate(ROUTES.MY_TAGS); }}>Go to my tags</Button>
          </div>
        </Card>
      )}
    </section>
  );
}
