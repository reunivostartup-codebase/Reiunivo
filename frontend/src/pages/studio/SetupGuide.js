import { useState } from 'react';
import { Button, Card } from '../../components/common';
import StudioHeader from '../../components/studio/StudioHeader';

export const GUIDE_SEEN_KEY = 'rv-studio-guide-seen';

// The production journey, one slide per step. Each slide is readable text first; the motion only decorates it.
const STEPS = [
  { icon: '👋', title: 'Welcome to the QR Print Studio', tab: null,
    text: 'This short guide shows how a Reunivo tag goes from an idea to a printed sheet. Use Next and Back, Skip when you know the way, and Replay any time.' },
  { icon: '🏷️', title: '1. Choose products', tab: 'products',
    text: 'Pick QR stickers, PVC bag tags or circular keychains. Choose a size for each and how many you need. One batch can mix them all.' },
  { icon: '✨', title: '2. Generate QR codes', tab: 'products',
    text: 'Each code gets its own 10-character short code, printed under the QR. New codes start Inactive until you activate them.' },
  { icon: '💌', title: '3. Set up Lost & Found', tab: 'lostfound',
    text: 'Write the thank-you a finder sees after scanning, the alert message, the four starter chat messages and the ready-made reply.' },
  { icon: '🎨', title: '4. Design the faces', tab: 'design',
    text: 'Place the QR, short code, branding, message and graphic on each face. Stickers are front only; bag tags and keychains have branding on the front and the QR on the back.' },
  { icon: '🖨️', title: '5. Arrange and print', tab: 'print',
    text: 'Set page margins and gaps, press Auto Arrange, and check the cut lines and front/back alignment before printing.' },
  { icon: '📋', title: '6. Manage codes', tab: 'inventory',
    text: 'In QR Inventory, select one or many codes to preview, activate, print or assign them to an item. It is the source of truth for every code.' },
];

export default function SetupGuide({ go }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const finish = (tab) => {
    try { localStorage.setItem(GUIDE_SEEN_KEY, '1'); } catch { /* the guide just shows again next time */ }
    go(tab);
  };

  return (
    <div className="stack">
      <StudioHeader icon="guide" tone="turquoise" title="From blank tag" accent="to printed sheet"
        sub="A step-by-step guide to creating, designing and printing Reunivo tags." />

      <ol className="guide-map" aria-label="Production journey">
        {STEPS.slice(1).map((st, i) => (
          <li key={st.title} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>
            <button type="button" onClick={() => setStep(i + 1)} aria-current={step === i + 1 ? 'step' : undefined}>
              <span className="guide-map-icon" aria-hidden="true">{st.icon}</span>
              <span>{st.title.replace(/^\d\. /, '')}</span>
            </button>
          </li>
        ))}
      </ol>

      <Card className="guide-card">
        <div className="guide-slide" key={step} aria-live="polite">
          <span className="guide-icon" aria-hidden="true">{s.icon}</span>
          <h2>{s.title}</h2>
          <p className="lede">{s.text}</p>
          {s.tab && <Button variant="ghost" onClick={() => finish(s.tab)}>Open this section</Button>}
        </div>
        <p className="muted small center">Step {step + 1} of {STEPS.length}</p>
        <div className="guide-dots" aria-hidden="true">
          {STEPS.map((st, i) => <span key={st.title} className={i === step ? 'on' : ''} />)}
        </div>
        <div className="row-btns guide-controls">
          <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 0}>Back</Button>
          {step > 0 && <Button variant="ghost" onClick={() => setStep(0)}>Replay</Button>}
          <Button variant="ghost" onClick={() => finish('products')}>Skip guide</Button>
          {last
            ? <Button onClick={() => finish('products')}>Start with Products</Button>
            : <Button onClick={() => setStep(step + 1)}>Next</Button>}
        </div>
      </Card>
    </div>
  );
}
