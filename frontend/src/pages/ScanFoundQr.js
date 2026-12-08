import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Button, Card, ChatPanel, CodeField, EmptyState, Field, QrScanner, useError, useToast } from '../components/common';
import { ROUTES, foundPath } from '../constants/routes';
import { categoryIcon } from '../constants/products';
import { isShortCode, isValidCode, normalize, normalizeAny } from '../utils/qr';
import { getFinderId } from '../chat/chatClient';
import { getFoundTagApi } from '../services/apiCalls';
import useSendLocation from '../hooks/useSendLocation';
import useSettings from '../hooks/useSettings';
import { fillTemplate } from '../constants/studioDefaults';

const threadKey = (code) => `rv-found-${code}`;
const savedThread = (code) => { try { return JSON.parse(localStorage.getItem(threadKey(code))); } catch { return null; } };

// Where a typed or scanned code leads: short codes go through /s/ so the backend can resolve them.
const pathFor = (code) => (isShortCode(code) ? `${ROUTES.SHORT}/${normalizeAny(code).slice(3)}` : foundPath(normalize(code)));

// Public page a QR leads to. No login. Location is asked for only if the finder chooses to share it.
export default function ScanFoundQr() {
  const { code } = useParams();
  return code ? <FoundTag code={code} /> : <EnterCode />;
}

function EnterCode() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const lookUp = (e) => {
    e.preventDefault();
    if (!isShortCode(value) && !isValidCode(value)) return setError('Enter the 7 characters printed under the QR, after RV-.');
    navigate(pathFor(value));
  };
  return (
    <section className="narrow">
      <p className="eyebrow">Found something?</p>
      <h1>Let's get it home.</h1>
      <p className="lede">Point your phone camera at the tag. If the QR is damaged, type the code printed under it.</p>
      <Card as="form" className="stack" onSubmit={lookUp} noValidate>
        <QrScanner onCode={(code) => navigate(pathFor(code))} />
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
  const { value: lf } = useSettings('lostfound');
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
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  // A finder who already wrote to this owner goes straight back to the chat.
  const [thread, setThread] = useState(() => savedThread(code));
  const [first, setFirst] = useState('');

  // Record the scan once per visit. Owners previewing their own tag don't count.
  const scanned = useRef(false);
  useEffect(() => {
    if (scanned.current || tag?.status !== 'active' || tag.ownerId === user?.id) return;
    scanned.current = true;
    addEvent(tag.code, { type: 'scan', place: 'Location not shared' });
  }, [tag?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tag === undefined) return <p className="center muted">Looking up your tag…</p>;

  if (tag?.status === 'inactive') {
    return (
      <EmptyState icon="⏳" title="This tag isn't active yet" action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">Try another code</Button>}>
        It hasn't been switched on by Reunivo. Please hand the item in at the nearest reception or help desk.
      </EmptyState>
    );
  }
  if (!tag || tag.status !== 'active') {
    return (
      <EmptyState icon="🤔" title="This tag isn't linked to anyone yet" action={<Button to={ROUTES.SCAN_FOUND} variant="ghost">Try another code</Button>}>
        Please hand the item in at the nearest reception or help desk.
      </EmptyState>
    );
  }

  return (
    <section className="narrow">
      {!thread && <ThankYou lf={lf} />}
      <Card className="found-head">
        <span className="item-icon item-icon--lg" aria-hidden="true">{categoryIcon(tag.item.category)}</span>
        <div>
          <p className="eyebrow">You found</p>
          <h1>{tag.item.name}</h1>
          <p className="muted">Registered with Reunivo</p>
        </div>
      </Card>
      {tag.item.note && <p className="note">“{tag.item.note}” <span>— the owner</span></p>}

      {thread ? (
        <Card className="stack">
          {first ? (
            <div className="center stack">
              <span className="big-check" aria-hidden="true">✓</span>
              <h2>Thank you! The owner has been told.</h2>
              <p className="muted">Chat with them right here. You never need to share your number.</p>
            </div>
          ) : <h2>Your chat with the owner</h2>}
          <ChatPanel code={tag.code} role="finder" finderId={getFinderId()} finderName={thread.name} initialMessage={first} />
          <Button to={ROUTES.HOME} variant="ghost">Back to Reunivo</Button>
        </Card>
      ) : (
        <Report tag={tag} lf={lf} onSent={(text, name) => {
          try { localStorage.setItem(threadKey(tag.code), JSON.stringify({ name })); } catch { /* chat still works this visit */ }
          setFirst(text);
          setThread({ name });
        }} />
      )}
    </section>
  );
}

// The warm welcome right after a scan. The animation is decoration only (and off with reduced motion).
function ThankYou({ lf }) {
  return (
    <div className="thanks" role="status">
      <span className="thanks-graphic" aria-hidden="true">{lf.graphicImage ? <img src={lf.graphicImage} alt="" /> : lf.graphic}</span>
      <h2>{lf.thankTitle}</h2>
      <p>{lf.thankText}</p>
      {lf.alertMessage && <p className="alert-msg">{lf.alertMessage}</p>}
    </div>
  );
}

// Scripted owner messages, then the finder's ready-made report: send it with one tap, edit it, copy or share it.
function Report({ tag, lf, onSent }) {
  const { addEvent } = useApp();
  const toast = useToast();
  const location = useSendLocation(tag.code);
  const [shown, setShown] = useState(0);
  const [form, setForm] = useState(() => ({ name: '', text: fillTemplate(lf.finderTemplate, tag.item.name), where: '' }));
  const starters = lf.starters.filter((s) => s.trim());

  // Settings can arrive after the page opens: refresh the ready-made text until the finder edits it.
  const edited = useRef(false);
  useEffect(() => { if (!edited.current) setForm((f) => ({ ...f, text: fillTemplate(lf.finderTemplate, tag.item.name) })); }, [lf.finderTemplate, tag.item.name]);

  // One starter message at a time. Leaving the page (or sending) stops the sequence.
  useEffect(() => {
    if (shown >= starters.length) return undefined;
    const t = setTimeout(() => setShown((n) => n + 1), (shown === 0 ? 0.6 : lf.starterDelaySec) * 1000);
    return () => clearTimeout(t);
  }, [shown, starters.length, lf.starterDelaySec]);

  const send = (e) => {
    e.preventDefault();
    const text = form.text.trim();
    if (!text) return;
    const place = location.status === 'shared' ? location.place : form.where.trim();
    const full = place && !text.includes(place) ? `${text}\n📍 ${place}` : text;
    addEvent(tag.code, { type: 'message', finder: form.name.trim() || 'A finder', text: full, place });
    onSent(full, form.name.trim());
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(form.text); toast('Message copied'); } catch { toast('Select the message and copy it'); }
  };
  const share = async () => {
    try { await navigator.share({ title: `Found: ${tag.item.name}`, text: form.text }); } catch { /* the finder closed the share sheet */ }
  };

  return (
    <Card as="form" className="stack" onSubmit={send}>
      <h2>Message the owner</h2>
      <ul className="chat-log chat-log--starters" aria-live="polite" aria-label="Messages from the owner">
        {starters.slice(0, shown).map((s, i) => (
          <li key={i} className="chat-msg chat-msg--them"><span className="chat-who">Owner · automatic message</span><p>{s}</p></li>
        ))}
        {shown < starters.length && <li className="chat-typing muted small" aria-hidden="true">Owner is typing…</li>}
      </ul>

      <Field as="textarea" rows={4} label="Your message" required maxLength={900} value={form.text}
        onChange={(e) => { edited.current = true; setForm({ ...form, text: e.target.value }); }} hint="Ready to send. Edit it if you like." />
      <Field label="Your first name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />

      <fieldset className="stack where">
        <legend>Where is the item? (optional)</legend>
        {location.status === 'shared' ? (
          <p className="ok">📍 Location added: {location.place}</p>
        ) : (
          <>
            <p className="muted small">Sharing your location helps the owner find it. We only ask when you press the button, and only this report uses it.</p>
            <Button variant="ghost" onClick={location.request} disabled={location.status === 'asking'}>
              {location.status === 'asking' ? 'Waiting for your permission…' : 'Share my location'}
            </Button>
            {(location.status === 'denied' || location.status === 'unavailable') && (
              <p className="muted small" role="status">Location isn't available. You can type the place instead.</p>
            )}
            <Field label="Or type the place" placeholder="e.g. Café counter, Gate 3 of the metro" maxLength={120} value={form.where}
              onChange={(e) => setForm({ ...form, where: e.target.value })} />
          </>
        )}
      </fieldset>

      <Button type="submit" variant="gold" block disabled={!form.text.trim()}>Send to owner</Button>
      <div className="row-btns">
        <Button variant="ghost" onClick={copy}>Copy message</Button>
        {typeof navigator.share === 'function' && <Button variant="ghost" onClick={share}>Share…</Button>}
      </div>
      <p className="muted small">🔒 The owner won't see your number, and you won't see theirs.</p>
    </Card>
  );
}
