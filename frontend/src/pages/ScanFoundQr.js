import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { categories } from '../data/mock';
import { useApp } from '../context/AppContext';
import { Button, Card, ChatPanel, CodeField, EmptyState, Field, QrScanner, useError } from '../components/common';
import { ROUTES, foundPath } from '../constants/routes';
import { CODE_DIGITS, isValidCode, normalize } from '../utils/qr';
import { getFinderId } from '../chat/chatClient';
import { getFoundTagApi } from '../services/apiCalls';
import useSendLocation from '../hooks/useSendLocation';

const threadKey = (code) => `rv-found-${code}`;
const savedThread = (code) => { try { return JSON.parse(localStorage.getItem(threadKey(code))); } catch { return null; } };

// Public page a QR leads to. No login. Location is shared only if the finder allows it.
export default function ScanFoundQr() {
  const { code } = useParams();
  return code ? <FoundTag code={code} /> : <EnterCode />;
}

function EnterCode() {
  useSendLocation(); // location goes to the backend as soon as this page opens (no tag chosen yet)
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const lookUp = (e) => {
    e.preventDefault();
    if (!isValidCode(value)) return setError(`Enter the ${CODE_DIGITS} digits printed under the QR.`);
    navigate(foundPath(normalize(value)));
  };
  return (
    <section className="narrow">
      <p className="eyebrow">Found something?</p>
      <h1>Let's get it home.</h1>
      <p className="lede">Point your phone camera at the tag. If the QR is damaged, type the code printed under it.</p>
      <Card as="form" className="stack" onSubmit={lookUp} noValidate>
        <QrScanner onCode={(code) => navigate(foundPath(code))} />
        <p className="center muted small">or type the code printed under the QR</p>
        <CodeField value={value} error={error} onChange={(v) => { setValue(v); setError(''); }} />
        <Button type="submit" block>Look up this tag</Button>
      </Card>
    </section>
  );
}

function FoundTag({ code }) {
  const { addEvent, user } = useApp();
  const showError = useError();
  // The tag comes from the API. undefined = still loading, null = not found (wrong code format).
  const [tag, setTag] = useState(undefined);
  useEffect(() => {
    let live = true;
    setTag(undefined);
    getFoundTagApi(code).then(({ tag: t }) => live && setTag(t)).catch((err) => {
      if (!live) return;
      setTag(null);
      if (err.code !== 'TAG_NOT_FOUND') showError(err); // a wrong code just shows the "not linked" page; real failures get the popup
    });
    return () => { live = false; };
  }, [code]);
  const [location, setLocation] = useState('');
  // A finder who already wrote to this owner goes straight back to the chat.
  const [thread, setThread] = useState(() => savedThread(code));
  const [first, setFirst] = useState('');
  const [form, setForm] = useState({ name: '', text: '', share: true });
  const finderId = getFinderId();

  // As soon as a real tag opens, ask for the finder's location and send it to the backend (see useSendLocation).
  // undefined = still asking, null = refused or unavailable.
  const geo = useSendLocation({ code: tag?.code, enabled: tag?.status === 'active' });
  const place = geo ? `Near ${geo.lat}, ${geo.lng} (approx.)` : '';

  // Record the scan once per visit, after the location answer (allowed or refused) is in.
  // Owners previewing their own tag don't count.
  const scanned = useRef(false);
  useEffect(() => {
    if (scanned.current || geo === undefined || tag?.status !== 'active' || tag.ownerId === user?.id) return;
    scanned.current = true;
    addEvent(tag.code, { type: 'scan', place: place || 'Location not shared' });
  }, [geo, tag?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tag === undefined) return <p className="center muted">Looking up your tag…</p>;

  if (!tag || tag.status !== 'active') {
    return (
      <EmptyState icon="🤔" title="This tag isn't linked to anyone yet" action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">Try another code</Button>}>
        Please hand the item in at the nearest reception or help desk.
      </EmptyState>
    );
  }

  const send = (e) => {
    e.preventDefault();
    if (form.share && geo) setLocation('Location shared');
    addEvent(tag.code, { type: 'message', finder: form.name || 'A finder', text: form.text, place: form.share && place ? place : '' });
    try { localStorage.setItem(threadKey(tag.code), JSON.stringify({ name: form.name })); } catch { /* chat still works this visit */ }
    setFirst(form.text);
    setThread({ name: form.name });
  };

  return (
    <section className="narrow">
      <Card className="found-head">
        <span className="item-icon item-icon--lg" aria-hidden="true">{categories[tag.item.category] ?? '📦'}</span>
        <div>
          <p className="eyebrow">You found</p>
          <h1>{tag.item.name}</h1>
          <p className="muted">Registered with Reunivo · {tag.code}</p>
        </div>
      </Card>
      {tag.item.note && <p className="note">“{tag.item.note}” <span>— the owner</span></p>}

      {thread ? (
        <Card className="stack">
          {first && (
            <div className="center stack">
              <span className="big-check" aria-hidden="true">✓</span>
              <h2>Thank you! The owner has been told.</h2>
              <p className="muted">Chat with them right here. You never need to share your number. {location}</p>
            </div>
          )}
          {!first && <h2>Your chat with the owner</h2>}
          <ChatPanel code={tag.code} role="finder" finderId={finderId} finderName={thread.name} initialMessage={first} />
          <Button to={ROUTES.HOME} variant="ghost">Back to Reunivo</Button>
        </Card>
      ) : (
        <Card as="form" className="stack" onSubmit={send}>
          <h2>Message the owner</h2>
          <Field label="Your first name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Field as="textarea" rows={4} label="Where can they collect it?" placeholder="e.g. I've left it at the café counter." required
            value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          <label className="check">
            <input type="checkbox" checked={form.share} onChange={(e) => setForm({ ...form, share: e.target.checked })} />
            Share my approximate location to help them {geo === undefined ? '(waiting for your permission…)' : geo ? '' : '(not available)'}
          </label>
          <Button type="submit" variant="gold" block>Send privately</Button>
          <p className="muted small">🔒 The owner won't see your number, and you won't see theirs.</p>
        </Card>
      )}
    </section>
  );
}
