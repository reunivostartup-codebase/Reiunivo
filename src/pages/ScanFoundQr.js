import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { categories } from '../data/mock';
import { useApp } from '../context/AppContext';
import { Button, Card, ChatPanel, EmptyState, Field } from '../components/common';
import { ROUTES, foundPath } from '../constants/routes';
import { normalize } from '../utils/qr';
import { getFinderId } from '../chat/chatClient';

const threadKey = (code) => `rv-found-${code}`;
const savedThread = (code) => { try { return JSON.parse(localStorage.getItem(threadKey(code))); } catch { return null; } };

// Public page a QR leads to. No login. Location is shared only if the finder allows it.
export default function ScanFoundQr() {
  const { code } = useParams();
  return code ? <FoundTag code={code} /> : <EnterCode />;
}

function EnterCode() {
  const [value, setValue] = useState('');
  const navigate = useNavigate();
  return (
    <section className="narrow">
      <p className="eyebrow">Found something?</p>
      <h1>Let's get it home.</h1>
      <p className="lede">Point your phone camera at the tag. If the QR is damaged, type the code printed under it.</p>
      <Card as="form" className="stack" onSubmit={(e) => { e.preventDefault(); navigate(foundPath(normalize(value))); }}>
        <div className="scanner" aria-hidden="true"><span /></div>
        <Field label="Tag code" placeholder="e.g. RV-7K2M9Q" value={value} onChange={(e) => setValue(e.target.value)} autoCapitalize="characters" required />
        <Button type="submit" block>Look up this tag</Button>
        <p className="muted small">Try a demo code: <button type="button" className="link" onClick={() => navigate(foundPath('RV-7K2M9Q'))}>RV-7K2M9Q</button></p>
      </Card>
    </section>
  );
}

function FoundTag({ code }) {
  const { find, addEvent, user } = useApp();
  const tag = find(code);
  const [location, setLocation] = useState('');
  // A finder who already wrote to this owner goes straight back to the chat.
  const [thread, setThread] = useState(() => savedThread(code));
  const [first, setFirst] = useState('');
  const [form, setForm] = useState({ name: '', text: '', share: true });
  const finderId = getFinderId();

  // Record the scan once per visit, like the real backend will. Owners previewing their own tag don't count.
  useEffect(() => {
    if (tag?.status === 'active' && tag.ownerId !== user?.id) addEvent(tag.code, { type: 'scan', place: 'Near you (approximate)' });
  }, [tag?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tag || tag.status !== 'active') {
    return (
      <EmptyState icon="🤔" title="This tag isn't linked to anyone yet" action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">Try another code</Button>}>
        Please hand the item in at the nearest reception or help desk.
      </EmptyState>
    );
  }

  const send = (e) => {
    e.preventDefault();
    if (form.share && 'geolocation' in navigator) navigator.geolocation.getCurrentPosition(() => setLocation('Location shared'), () => setLocation(''));
    addEvent(tag.code, { type: 'message', finder: form.name || 'A finder', text: form.text, place: form.share ? 'Shared by finder' : '' });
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
            Share my approximate location to help them
          </label>
          <Button type="submit" variant="gold" block>Send privately</Button>
          <p className="muted small">🔒 The owner won't see your number, and you won't see theirs.</p>
        </Card>
      )}
    </section>
  );
}
